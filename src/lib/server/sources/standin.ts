// Local development only. When SIMULATE_DOWNSTREAM is set there is no Relay,
// Jetstream, Tap or Hyperindex to observe, so this stands in for them: it
// derives their sightings from the PDS's own event stream, after short delays.
// Every sighting it makes is marked "simulated" and the interface says so.

import type { RecordRow } from '#lib/shared/types.ts';
import { hub, type CommitSeen } from '../hub.ts';
import { checkRecord } from '../lexicons.ts';

const filters = (process.env.SIMULATE_TAP_FILTERS ?? '')
	.split(',')
	.map((s) => s.trim())
	.filter(Boolean);

/** Tap's collection filters: an NSID, or a prefix ending in ".*". */
function passes(collection: string): boolean {
	if (!filters.length) return true;
	return filters.some((f) => (f.endsWith('.*') ? collection.startsWith(f.slice(0, -1)) : f === collection));
}

const jitter = (ms: number) => ms + Math.round(Math.random() * 60);

export function startStandin(): void {
	for (const id of ['relay', 'jetstream', 'tap', 'hyperindex'] as const) {
		hub.station(id, { configured: true, simulated: true, reachable: true });
	}
	if (filters.length) hub.fact('tap', 'filters', 'collection filters', filters.join(', '), 'SIMULATE_TAP_FILTERS');
}

/** Called for each record operation the PDS emits. */
export function standinCommit(c: CommitSeen, value: unknown): void {
	const seq = c.seq;
	setTimeout(() => hub.commit('relay', { ...c, how: 'simulated' }), jitter(90));
	setTimeout(() => hub.commit('jetstream', { ...c, seq: undefined, timeUs: Date.now() * 1000, how: 'simulated' }), jitter(170));
	if (seq !== undefined) setTimeout(() => hub.tapCursor(seq, 'simulated'), jitter(240));
	if (!passes(c.collection)) return;
	setTimeout(() => {
		const uri = `at://${c.did}/${c.collection}/${c.rkey}`;
		hub.indexSeen({ type: c.op, uri, cid: c.cid, how: 'simulated' });
		if (c.op !== 'delete' && c.cid) {
			const v = checkRecord(c.collection, value, c.rkey);
			hub.indexStatus(uri, c.cid, v.status, v.error, 'simulated');
		}
	}, jitter(400));
}

/** Records that were already on the PDS when the server started. */
export function standinExisting(row: RecordRow): void {
	if (!passes(row.collection)) return;
	const v = checkRecord(row.collection, row.value, row.rkey);
	hub.indexStatus(row.uri, row.cid, v.status, v.error, 'simulated');
}

export function standinIdentity(i: { kind: 'identity' | 'account'; did: string; time?: string; seq?: number }): void {
	const seq = i.seq;
	setTimeout(() => hub.identity('relay', { ...i, how: 'simulated' }), jitter(90));
	setTimeout(() => hub.identity('jetstream', { ...i, seq: undefined, how: 'simulated' }), jitter(170));
	if (seq !== undefined) setTimeout(() => hub.tapCursor(seq, 'simulated'), jitter(240));
}
