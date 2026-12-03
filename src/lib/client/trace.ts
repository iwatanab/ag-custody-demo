// Reading an event's journey: which services have it, how we know, and where
// it stopped. Pure functions, used by the map, the strips and the inspector.

import type { NetEvent, Sighting, StationId, StationState } from '#lib/shared/types.ts';
import { STUCK_AFTER_MS } from '#lib/shared/terms.ts';

export type Sightings = Partial<Record<StationId, Sighting>>;

/**
 * What must be true given what was observed. Hyperindex only hears from Tap,
 * and Tap and Jetstream only hear from the Relay, so a sighting further down
 * the line implies the hops before it.
 */
export function effective(e: NetEvent): Sightings {
	const s: Sightings = { ...e.sightings };
	if (s.hyperindex && !s.tap) s.tap = { at: s.hyperindex.at, how: 'implied', note: 'Hyperindex has it, and Hyperindex hears only from Tap.' };
	const later = s.tap ?? s.jetstream;
	if (later && !s.relay) s.relay = { at: later.at, how: 'implied', note: 'A service that hears only from the Relay has it.' };
	if (s.relay && !s.pds) s.pds = { at: s.relay.at, how: 'implied', note: 'The Relay has it, and it can only come from the PDS.' };
	return s;
}

export interface Stuck {
	station: StationId;
	text: string;
}

const usable = (st: StationState | undefined) => !!st && st.configured;

/** If a commit has not reached a service it should have reached by now, say where and why. */
export function stuckAt(e: NetEvent, stations: Record<StationId, StationState>, now: number): Stuck | null {
	if (e.kind !== 'commit' || now - e.at < STUCK_AFTER_MS) return null;
	const s = effective(e);
	const c = e.collection ?? 'this collection';
	if (usable(stations.relay) && !s.relay) {
		return {
			station: 'relay',
			text:
				stations.relay.reachable === false
					? 'The Relay is not reachable, so the event has not left the PDS.'
					: 'The Relay has not re-emitted this event. Check that the Relay follows this PDS (com.atproto.sync.listHosts) and that the PDS asked to be crawled.'
		};
	}
	if (usable(stations.tap) && !s.tap) {
		return {
			station: 'tap',
			text:
				stations.tap.reachable === false
					? 'Tap is not reachable, so nothing reaches the index.'
					: "Tap's firehose cursor has not passed this event. Tap may be behind, or not connected to the Relay."
		};
	}
	if (usable(stations.hyperindex) && !s.hyperindex) {
		return {
			station: 'hyperindex',
			text:
				stations.hyperindex.reachable === false
					? 'Hyperindex is not reachable.'
					: `${usable(stations.tap) ? 'Tap read this event, but the' : 'The'} index has not reported it. Tap forwards only the collections in its filters: check that they include ${c}. Then check that Hyperindex is consuming Tap.`
		};
	}
	return null;
}

export const HOP_ORDER: StationId[] = ['pds', 'relay', 'jetstream', 'tap', 'hyperindex'];

export interface Hop {
	station: StationId;
	state: 'seen' | 'deduced' | 'simulated' | 'waiting' | 'stuck' | 'off';
	sighting?: Sighting;
	/** Milliseconds after the PDS, as this app observed it. */
	after?: number;
	detail: string;
}

/** One line per service for an event, in the order the event travels. */
export function hops(e: NetEvent, stations: Record<StationId, StationState>, now: number): Hop[] {
	const s = effective(e);
	const stuck = stuckAt(e, stations, now);
	const base = s.pds?.at ?? e.at;
	const order: StationId[] = e.kind === 'plc' ? ['plc'] : HOP_ORDER;
	return order.map((station) => {
		const sighting = s[station];
		const st = stations[station];
		if (!sighting) {
			if (!st?.configured) return { station, state: 'off', detail: 'not configured' };
			if (e.kind !== 'commit' && station === 'hyperindex') return { station, state: 'off', detail: 'indexes records only' };
			if (stuck?.station === station) return { station, state: 'stuck', detail: stuck.text };
			return { station, state: 'waiting', detail: 'not seen yet' };
		}
		const after = station === order[0] ? undefined : Math.max(0, sighting.at - base);
		const bits: string[] = [];
		if (sighting.seq !== undefined && station !== 'tap') bits.push(`seq ${sighting.seq}`);
		if (station === 'tap' && sighting.how !== 'implied') bits.push('cursor passed');
		if (sighting.status) bits.push(sighting.status.replace('_', ' '));
		if (sighting.how === 'inferred') bits.push('inferred');
		if (sighting.how === 'implied') bits.push('implied');
		return {
			station,
			state: sighting.how === 'simulated' ? 'simulated' : sighting.how === 'observed' ? 'seen' : 'deduced',
			sighting,
			after,
			detail: bits.join(', ')
		};
	});
}

export function ms(n: number | undefined): string {
	if (n === undefined) return '';
	return n < 1000 ? `+${Math.round(n)} ms` : `+${(n / 1000).toFixed(1)} s`;
}

export function ago(at: number | undefined, now: number): string {
	if (!at) return 'never';
	const s = Math.max(0, Math.round((now - at) / 1000));
	if (s < 2) return 'just now';
	if (s < 60) return `${s} s ago`;
	if (s < 3600) return `${Math.floor(s / 60)} min ago`;
	return `${Math.floor(s / 3600)} h ago`;
}

export function clock(at: number): string {
	return new Date(at).toLocaleTimeString('en-GB', { hour12: false });
}
