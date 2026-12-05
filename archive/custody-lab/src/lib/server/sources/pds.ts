// The PDS is the source of truth for records. This adapter reads every repo
// once, then follows the PDS's own event stream.

import { Firehose, type Event } from '@atproto/sync';
import { parseAtUri } from '#lib/shared/nsid.ts';
import { castFor } from '../cast.ts';
import { config, publicUrl, wsUrl } from '../config.ts';
import { hub } from '../hub.ts';
import { getJson, pool, xrpc } from '../xrpc.ts';
import { toJson } from './lex.ts';
import { resolver } from './resolver.ts';
import { plcSaw } from './plc.ts';
import { standinCommit, standinExisting, standinIdentity } from './standin.ts';

let lastSeq: number | undefined;
let queue: Event[] | null = [];
let reading = false;
const hooks: (() => void)[] = [];

/** Run once the handle domain is known and after each full read of the PDS. */
export function onPdsRead(fn: () => void): void {
	hooks.push(fn);
}

export async function describeAccount(did: string): Promise<string[]> {
	const d = await xrpc(config.pdsUrl, 'GET', 'com.atproto.repo.describeRepo', { params: { repo: did } });
	const c = castFor(d.handle);
	hub.account({ did, handle: d.handle, ...(c ? { key: c.key, role: c.role, about: c.about } : {}) });
	plcSaw(did);
	hub.fact('pds', 'repos', 'repos', hub.accounts.size, 'com.atproto.sync.listRepos');
	if (!hub.accounts.get(did)?.rev) {
		xrpc(config.pdsUrl, 'GET', 'com.atproto.sync.getLatestCommit', { params: { did } })
			.then((c) => c?.rev && !hub.accounts.get(did)?.rev && hub.account({ did, rev: c.rev }))
			.catch(() => {});
	}
	return (d.collections ?? []) as string[];
}

async function readRepo(did: string, seen: Set<string>): Promise<void> {
	let collections: string[] = [];
	try {
		collections = await describeAccount(did);
	} catch {
		return; // A repo that cannot be described (deactivated, say) is listed without records.
	}
	for (const collection of collections) {
		let cursor: string | undefined;
		do {
			const page = await xrpc(config.pdsUrl, 'GET', 'com.atproto.repo.listRecords', {
				params: { repo: did, collection, limit: 100, cursor }
			});
			for (const r of page.records ?? []) {
				const at = parseAtUri(r.uri);
				if (!at) continue;
				seen.add(r.uri);
				hub.putRecord({ uri: r.uri, did, collection, rkey: at.rkey, cid: r.cid, value: r.value });
				if (config.simulate) standinExisting(hub.records.get(r.uri)!);
			}
			cursor = page.records?.length ? page.cursor : undefined;
		} while (cursor);
	}
}

/** Read every repo on the PDS. Live events wait in a queue until it finishes. */
async function readAll(): Promise<void> {
	if (reading) return;
	reading = true;
	queue ??= [];
	try {
		const server = await xrpc(config.pdsUrl, 'GET', 'com.atproto.server.describeServer');
		const domain = String(server.availableUserDomains?.[0] ?? '');
		if (domain && domain !== hub.network.handleDomain) hub.setNetwork({ handleDomain: domain });

		const dids: string[] = [];
		let cursor: string | undefined;
		do {
			const page = await xrpc(config.pdsUrl, 'GET', 'com.atproto.sync.listRepos', { params: { limit: 1000, cursor } });
			for (const r of page.repos ?? []) {
				dids.push(r.did);
				hub.account({ did: r.did, active: r.active !== false, rev: r.rev });
			}
			cursor = page.repos?.length ? page.cursor : undefined;
		} while (cursor);

		const seen = new Set<string>();
		await pool(dids, 4, (did) => readRepo(did, seen));
		for (const uri of [...hub.records.keys()]) if (!seen.has(uri)) hub.dropRecord(uri);
		hub.fact('pds', 'repos', 'repos', hub.accounts.size, 'com.atproto.sync.listRepos');
		facts();

		const waiting = queue ?? [];
		queue = null;
		for (const evt of waiting) await handle(evt);
		if (!hub.network.loaded) hub.setNetwork({ loaded: true });
		for (const fn of hooks) fn();
	} finally {
		reading = false;
	}
}

function facts(): void {
	hub.fact('pds', 'records', 'records', hub.records.size, 'com.atproto.repo.listRecords');
	if (lastSeq !== undefined) hub.fact('pds', 'seq', 'last seq', lastSeq, 'com.atproto.sync.subscribeRepos');
}

async function handle(evt: Event): Promise<void> {
	if (evt.event === 'sync') return;
	lastSeq = evt.seq;
	if (evt.event === 'identity' || evt.event === 'account') {
		const seen = {
			kind: evt.event,
			did: evt.did,
			time: evt.time,
			seq: evt.seq,
			handle: evt.event === 'identity' ? evt.handle : undefined,
			active: evt.event === 'account' ? evt.active : undefined,
			status: evt.event === 'account' ? evt.status : undefined
		} as const;
		hub.identity('pds', seen);
		if (config.simulate) standinIdentity(seen);
		if (evt.event === 'account') hub.account({ did: evt.did, active: evt.active });
		describeAccount(evt.did).catch(() => {});
		return;
	}
	const did = evt.did;
	if (!hub.accounts.get(did)?.handle || hub.accounts.get(did)?.handle === did) await describeAccount(did).catch(() => {});
	const cid = evt.event === 'delete' ? undefined : String(evt.cid);
	const seen = { did, rev: evt.rev, op: evt.event, collection: evt.collection, rkey: evt.rkey, cid, seq: evt.seq, commitCid: String(evt.commit), time: evt.time };
	const value = evt.event === 'delete' ? undefined : toJson(evt.record);
	hub.commit('pds', seen);
	const uri = `at://${did}/${evt.collection}/${evt.rkey}`;
	if (evt.event === 'delete') hub.dropRecord(uri);
	else hub.putRecord({ uri, did, collection: evt.collection, rkey: evt.rkey, cid: cid!, value, rev: evt.rev });
	if (config.simulate) standinCommit(seen, value);
	facts();
}

async function health(): Promise<void> {
	try {
		const h = await getJson(`${config.pdsUrl}/xrpc/_health`);
		hub.station('pds', { reachable: true, note: undefined });
		if (h?.version) hub.fact('pds', 'version', 'version', String(h.version), '/xrpc/_health');
		if (!hub.network.loaded && !reading) readAll().catch(() => {});
	} catch (e) {
		hub.station('pds', {
			reachable: false,
			note: `The PDS did not answer its health check (${(e as Error).message}). Nothing can be read or signed until it does.`
		});
	}
}

export function startPds(): void {
	hub.station('pds', { configured: true, url: publicUrl(config.pdsUrl) });

	const firehose = new Firehose({
		idResolver: resolver,
		service: wsUrl(config.pdsUrl),
		unauthenticatedCommits: true,
		unauthenticatedHandles: true,
		excludeSync: true,
		getCursor: () => lastSeq,
		handleEvent: async (evt) => {
			if (queue) queue.push(evt);
			else await handle(evt);
		},
		onError: (err) => {
			// A PDS that was reset hands out lower sequence numbers than the one remembered.
			if (/FutureCursor|future cursor/i.test(err.message) || /FutureCursor/i.test(String((err as { cause?: unknown }).cause ?? ''))) {
				lastSeq = undefined;
				readAll().catch(() => {});
			}
		}
	});
	firehose.start().catch(() => {});

	health();
	setInterval(health, 5000);
	// A slow full read now and then catches anything missed while the stream was down.
	setInterval(() => readAll().catch(() => {}), 5 * 60 * 1000);
}
