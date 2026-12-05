// Plays the storyline in memory: the same plan file and placeholder rules as the
// server, with made-up DIDs and content-derived CIDs. No network is needed.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { CAST_ROLES } from '#lib/shared/actions.ts';
import { atUri } from '#lib/shared/nsid.ts';
import { expand, parsePlan, type Actors, type Plan, type Resolved } from '#lib/shared/plan.ts';
import type { Account, RecordRow } from '#lib/shared/types.ts';

export const NOW = '2026-12-01T12:00:00.000Z';
export const plan: Plan = parsePlan(fs.readFileSync(new URL('../demo/demo-plan.txt', import.meta.url), 'utf8'));

const B32 = '234567abcdefghijklmnopqrstuvwxyz';
export function fakeTid(i: number): string {
	let s = '';
	for (let n = i + 1000; s.length < 11; n = Math.floor(n / 32)) s = B32[n % 32] + s;
	return '3m' + s;
}
export const fakeCid = (value: unknown) => 'bafyrei' + createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 52);

export const actors: Actors = Object.fromEntries(
	plan.cast.map((c, i) => [c.key, { did: `did:plc:${B32[i + 6].repeat(24)}`, handle: `${c.prefix}.test` }])
);
export const accounts: Account[] = plan.cast.map((c) => ({
	did: actors[c.key].did,
	handle: actors[c.key].handle,
	active: true,
	key: c.key,
	role: CAST_ROLES[c.key],
	about: c.about,
	session: true
}));
export const account = (key: string) => accounts.find((a) => a.key === key)!;

export interface Played {
	rows: RecordRow[];
	refs: Record<string, Resolved>;
}

/** Publish the first `count` statements (all of them by default). */
export function play(count = plan.steps.length): Played {
	const rows: RecordRow[] = [];
	const refs: Record<string, Resolved> = {};
	plan.steps.slice(0, count).forEach((step, i) => {
		const out = expand(step, refs, actors, NOW);
		const did = actors[step.actor].did;
		const rkey = out.rkey ?? fakeTid(i);
		const row: RecordRow = { uri: atUri(did, out.collection, rkey), did, collection: out.collection, rkey, cid: fakeCid(out.record), value: out.record, seenAt: 0 };
		rows.push(row);
		refs[step.key] = { uri: row.uri, cid: row.cid };
	});
	return { rows, refs };
}

/** Replace one record's body, as putRecord would: same URI, new CID. */
export function edit(rows: RecordRow[], uri: string, change: (v: Record<string, unknown>) => void): RecordRow[] {
	return rows.map((r) => {
		if (r.uri !== uri) return r;
		const value = structuredClone(r.value);
		change(value);
		return { ...r, value, cid: fakeCid(value) };
	});
}
