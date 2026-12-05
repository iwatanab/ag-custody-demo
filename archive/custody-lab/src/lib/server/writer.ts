// The one place this app writes to the network. A write is always made as one
// demo account, into that account's own repo, and only for the record types
// its user type may sign. The record is checked against its Lexicon first.

import { collectionsFor } from '#lib/shared/actions.ts';
import type { Origin, WriteRequest, WriteResult } from '#lib/shared/types.ts';
import { atUri } from '#lib/shared/nsid.ts';
import { config } from './config.ts';
import { hub } from './hub.ts';
import { checkRecord } from './lexicons.ts';
import { asActor, hasSession } from './sessions.ts';
import { xrpc } from './xrpc.ts';

export class Refusal extends Error {
	constructor(
		public status: number,
		message: string,
		public hint?: string
	) {
		super(message);
	}
}

const MAX_BYTES = 30_000;
const PER_MINUTE = 90;
const recent: number[] = [];

export async function write(req: WriteRequest, via: Origin['via']): Promise<WriteResult> {
	if (config.readOnly) throw new Refusal(403, 'This showing is read-only.', 'The host set READ_ONLY, so nothing can be signed.');
	const account = hub.accountByKey(String(req.actor));
	if (!account || !hasSession(account.key!)) {
		throw new Refusal(409, 'No demo session is open for this account.', 'Create the demo accounts from the Storyline tab of the network window.');
	}
	const { op, collection } = req;
	if (op !== 'create' && op !== 'put' && op !== 'delete') throw new Refusal(400, 'Unknown operation.');
	if (typeof collection !== 'string' || !collectionsFor(account.role).includes(collection)) {
		throw new Refusal(403, `This user type does not sign ${collection} records.`, 'Each profile may sign only the record types its role uses.');
	}
	const rkey = req.rkey === undefined ? undefined : String(req.rkey);
	if (op !== 'create' && !rkey) throw new Refusal(400, 'A record key is needed to replace or delete a record.');

	if (op !== 'delete') {
		const record = req.record;
		if (!record || typeof record !== 'object' || Array.isArray(record)) throw new Refusal(400, 'The record must be a JSON object.');
		if (record.$type !== collection) throw new Refusal(422, `The record's $type must be ${collection}.`);
		if (JSON.stringify(record).length > MAX_BYTES) throw new Refusal(413, 'The record is too large for this demo.');
		const verdict = checkRecord(collection, record, rkey);
		if (verdict.status !== 'valid') {
			throw new Refusal(422, verdict.error ?? 'The record does not follow its Lexicon.', 'Nothing was signed. Correct the record and review it again.');
		}
	}

	const now = Date.now();
	while (recent.length && now - recent[0] > 60_000) recent.shift();
	if (recent.length >= PER_MINUTE) throw new Refusal(429, 'Too many writes in one minute.', 'Wait a moment and try again.');
	recent.push(now);

	const did = account.did;
	const existed = rkey ? hub.records.has(atUri(did, collection, rkey)) : false;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let out: any;
	try {
		out = await asActor(account.key!, (token) => {
			if (op === 'delete') {
				return xrpc(config.pdsUrl, 'POST', 'com.atproto.repo.deleteRecord', { token, body: { repo: did, collection, rkey } });
			}
			const body = { repo: did, collection, ...(rkey ? { rkey } : {}), record: req.record };
			return xrpc(config.pdsUrl, 'POST', op === 'put' ? 'com.atproto.repo.putRecord' : 'com.atproto.repo.createRecord', { token, body });
		});
	} catch (e) {
		throw new Refusal(502, `The PDS refused the write: ${(e as Error).message}`, 'Nothing was signed.');
	}

	const rev: string | undefined = out?.commit?.rev;
	const key = rkey ?? String(out.uri).split('/').pop()!;
	const uri = atUri(did, collection, key);
	let eventId: string | undefined;
	if (rev) {
		const e = hub.commit('pds', {
			did,
			rev,
			op: op === 'delete' ? 'delete' : op === 'put' && existed ? 'update' : 'create',
			collection,
			rkey: key,
			cid: out.cid,
			commitCid: out?.commit?.cid,
			note: 'The PDS accepted the write and returned the new rev.'
		});
		hub.origin(e.id, { actor: account.key!, at: now, via });
		eventId = e.id;
	}
	// The PDS has confirmed the record, so it can be shown as present on the PDS straight away.
	if (op === 'delete') hub.dropRecord(uri);
	else hub.putRecord({ uri, did, collection, rkey: key, cid: out.cid, value: req.record, rev });
	return { uri, cid: out.cid, rev, eventId };
}

/** Delete many records of one repo in a single commit. Used by reset only. */
export async function deleteAll(actorKey: string, items: { collection: string; rkey: string }[]): Promise<void> {
	if (config.readOnly) throw new Refusal(403, 'This showing is read-only.');
	const account = hub.accountByKey(actorKey);
	if (!account) return;
	for (let i = 0; i < items.length; i += 100) {
		const writes = items.slice(i, i + 100).map((x) => ({ $type: 'com.atproto.repo.applyWrites#delete', collection: x.collection, rkey: x.rkey }));
		await asActor(actorKey, (token, did) => xrpc(config.pdsUrl, 'POST', 'com.atproto.repo.applyWrites', { token, body: { repo: did, writes } }));
	}
}
