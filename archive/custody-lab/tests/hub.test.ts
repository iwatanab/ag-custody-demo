// The hub merges what each service reports into one event per change.
import { beforeEach, describe, expect, it } from 'vitest';
import { Hub } from '#lib/server/hub.ts';
import type { Wire } from '#lib/shared/types.ts';

const c = { did: 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa', rev: '3mrev', op: 'create' as const, collection: 'org.hypercerts.context.measurement', rkey: '3mkey', cid: 'bafyone' };
const uri = `at://${c.did}/${c.collection}/${c.rkey}`;

describe('the hub', () => {
	let hub: Hub;
	let wire: Wire[];
	beforeEach(() => {
		hub = new Hub();
		wire = [];
		hub.subscribe((m) => wire.push(m));
	});

	it('keeps one event per record operation, however many services report it', () => {
		hub.commit('pds', { ...c, seq: 4 });
		hub.commit('relay', { ...c, seq: 5004 });
		hub.commit('jetstream', { ...c, timeUs: 123 });
		expect(hub.events).toHaveLength(1);
		expect(hub.events[0].sightings).toMatchObject({ pds: { seq: 4 }, relay: { seq: 5004 }, jetstream: { timeUs: 123 } });
		expect(wire.filter((m) => m.t === 'event')).toHaveLength(1);
		expect(wire.filter((m) => m.t === 'sighting')).toHaveLength(2);
	});

	it('adds the firehose seq to an event the write path created first', () => {
		const e = hub.commit('pds', { ...c, note: 'accepted' });
		hub.origin(e.id, { actor: 'farmA', at: 1, via: 'app' });
		hub.commit('pds', { ...c, seq: 9 });
		expect(hub.events).toHaveLength(1);
		expect(hub.events[0].sightings.pds).toMatchObject({ seq: 9, note: 'accepted' });
		expect(hub.events[0].origin?.actor).toBe('farmA');
	});

	it('infers the Tap hop only from the Relay seq and Tap\'s cursor', () => {
		hub.commit('pds', { ...c, seq: 4 });
		hub.tapCursor(9000);
		expect(hub.events[0].sightings.tap).toBeUndefined(); // no Relay seq to compare with
		hub.commit('relay', { ...c, seq: 5004 });
		hub.tapCursor(5003);
		expect(hub.events[0].sightings.tap).toBeUndefined(); // the cursor has not reached it
		hub.tapCursor(5004);
		expect(hub.events[0].sightings.tap).toMatchObject({ how: 'inferred', seq: 5004 });
	});

	it('matches the index report to the commit by AT-URI and CID, and marks the record', () => {
		hub.commit('pds', { ...c, seq: 4 });
		hub.putRecord({ uri, did: c.did, collection: c.collection, rkey: c.rkey, cid: c.cid, value: {} });
		hub.indexSeen({ type: 'create', uri, cid: 'bafyother' });
		expect(hub.events[0].sightings.hyperindex).toBeUndefined();
		hub.indexSeen({ type: 'create', uri, cid: c.cid });
		hub.indexStatus(uri, c.cid, 'valid', undefined);
		expect(hub.events[0].sightings.hyperindex).toMatchObject({ how: 'observed', status: 'valid' });
		expect(hub.records.get(uri)?.indexed).toMatchObject({ status: 'valid' });
	});

	it('holds an index report that arrives before the commit is known', () => {
		hub.indexSeen({ type: 'create', uri, cid: c.cid });
		hub.commit('pds', { ...c, seq: 4 });
		expect(hub.events[0].sightings.hyperindex?.how).toBe('observed');
	});

	it('forgets the index verdict when a record is replaced, and remembers the earlier version', () => {
		hub.putRecord({ uri, did: c.did, collection: c.collection, rkey: c.rkey, cid: c.cid, value: { v: 1 } });
		hub.indexStatus(uri, c.cid, 'valid', undefined);
		hub.putRecord({ uri, did: c.did, collection: c.collection, rkey: c.rkey, cid: 'bafytwo', value: { v: 2 } });
		const r = hub.records.get(uri)!;
		expect(r.indexed).toBeNull();
		expect(r.versions?.map((v) => v.cid)).toEqual([c.cid]);
	});

	it('matches identity events across services by the time they carry', () => {
		hub.identity('pds', { kind: 'account', did: c.did, time: '2026-12-03T00:00:00.000Z', seq: 1, active: true });
		hub.identity('relay', { kind: 'account', did: c.did, time: '2026-12-03T00:00:00.000Z', seq: 5001 });
		hub.identity('jetstream', { kind: 'account', did: c.did });
		expect(hub.events).toHaveLength(1);
		expect(Object.keys(hub.events[0].sightings).sort()).toEqual(['jetstream', 'pds', 'relay']);
	});

	it('counts open apps per account', () => {
		const off = hub.subscribe(() => {}, 'farmA');
		hub.subscribe(() => {}, 'farmA');
		expect(hub.snapshot().presence).toEqual({ farmA: 2 });
		off();
		expect(hub.snapshot().presence).toEqual({ farmA: 1 });
	});
});
