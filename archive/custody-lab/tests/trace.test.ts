import { describe, expect, it } from 'vitest';
import { effective, hops, stuckAt } from '#lib/client/trace.ts';
import type { NetEvent, StationId, StationState } from '#lib/shared/types.ts';
import { STUCK_AFTER_MS } from '#lib/shared/terms.ts';

const station = (id: StationId, over: Partial<StationState> = {}): StationState => ({ id, configured: true, simulated: false, reachable: true, facts: [], ...over });
const all = (over: Partial<Record<StationId, Partial<StationState>>> = {}) =>
	Object.fromEntries((['plc', 'pds', 'relay', 'jetstream', 'tap', 'hyperindex'] as StationId[]).map((id) => [id, station(id, over[id])])) as Record<StationId, StationState>;

const T0 = 1_000_000;
const commit = (sightings: NetEvent['sightings']): NetEvent => ({
	id: 'did:plc:a/rev/c/k',
	kind: 'commit',
	did: 'did:plc:a',
	at: T0,
	op: 'create',
	collection: 'com.marnalun.custody.transfer',
	rkey: 'k',
	sightings
});
const seen = (ms: number, extra = {}) => ({ at: T0 + ms, how: 'observed' as const, ...extra });

describe('reading a journey', () => {
	it('deduces the hops a later sighting implies', () => {
		const s = effective(commit({ pds: seen(0), hyperindex: seen(400) }));
		expect(s.tap?.how).toBe('implied');
		expect(s.relay?.how).toBe('implied');
	});

	it('keeps an observation in preference to a deduction', () => {
		const s = effective(commit({ pds: seen(0), relay: seen(50, { seq: 7 }), hyperindex: seen(400) }));
		expect(s.relay).toMatchObject({ how: 'observed', seq: 7 });
	});

	it('does not call anything stuck before the grace period ends', () => {
		expect(stuckAt(commit({ pds: seen(0) }), all(), T0 + STUCK_AFTER_MS - 1)).toBeNull();
	});

	it('names the Relay when the event never left the PDS', () => {
		const s = stuckAt(commit({ pds: seen(0) }), all(), T0 + STUCK_AFTER_MS + 1);
		expect(s?.station).toBe('relay');
		expect(s?.text).toContain('listHosts');
	});

	it('says so when the Relay is simply down', () => {
		const s = stuckAt(commit({ pds: seen(0) }), all({ relay: { reachable: false } }), T0 + STUCK_AFTER_MS + 1);
		expect(s?.text).toBe('The Relay is not reachable, so the event has not left the PDS.');
	});

	it('points at Tap\'s collection filters when Tap read the event and the index never got it', () => {
		const e = commit({ pds: seen(0), relay: seen(40, { seq: 9 }), tap: { at: T0 + 900, how: 'inferred', seq: 9 } });
		const s = stuckAt(e, all(), T0 + STUCK_AFTER_MS + 1);
		expect(s?.station).toBe('hyperindex');
		expect(s?.text).toContain('filters');
		expect(s?.text).toContain('com.marnalun.custody.transfer');
	});

	it('skips services that are not configured', () => {
		const stations = all({ relay: { configured: false }, tap: { configured: false }, hyperindex: { configured: false }, jetstream: { configured: false } });
		expect(stuckAt(commit({ pds: seen(0) }), stations, T0 + 60_000)).toBeNull();
		expect(hops(commit({ pds: seen(0) }), stations, T0 + 60_000).map((h) => h.state)).toEqual(['seen', 'off', 'off', 'off', 'off']);
	});

	it('never expects the index to report an identity event', () => {
		const e: NetEvent = { id: 'identity/x', kind: 'identity', did: 'did:plc:a', at: T0, sightings: { pds: seen(0), relay: seen(30), tap: seen(60) } };
		expect(stuckAt(e, all(), T0 + 60_000)).toBeNull();
		expect(hops(e, all(), T0 + 60_000).find((h) => h.station === 'hyperindex')?.state).toBe('off');
	});

	it('reports latency relative to the PDS', () => {
		const list = hops(commit({ pds: seen(0, { seq: 3 }), relay: seen(120, { seq: 5003 }), jetstream: seen(150), tap: { at: T0 + 800, how: 'inferred', seq: 5003 }, hyperindex: seen(300, { status: 'valid' }) }), all(), T0 + 2000);
		expect(list.map((h) => [h.station, h.state, h.after])).toEqual([
			['pds', 'seen', undefined],
			['relay', 'seen', 120],
			['jetstream', 'seen', 150],
			['tap', 'deduced', 800],
			['hyperindex', 'seen', 300]
		]);
		expect(list[4].detail).toBe('valid');
	});
});
