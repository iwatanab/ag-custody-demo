// The browser's picture of the network: a snapshot from the server, kept
// current by the event stream. One instance per window.

import { SvelteMap } from 'svelte/reactivity';
import type { Account, NetEvent, Network, RecordRow, Sighting, StationId, StationState, StorylineState, Wire } from '#lib/shared/types.ts';
import { deriveWorld, type World } from '#lib/shared/world.ts';
import { tasksFor, type Task } from '#lib/shared/tasks.ts';

type Signal =
	| { kind: 'event'; event: NetEvent }
	| { kind: 'sighting'; event: NetEvent; station: StationId; sighting: Sighting }
	| { kind: 'origin'; event: NetEvent }
	| { kind: 'record'; record: RecordRow; fresh: boolean };

const MAX_EVENTS = 600;

export class Net {
	/** False until the first snapshot arrives. */
	ready = $state(false);
	/** False while the event stream is down. */
	online = $state(false);
	network = $state.raw<Network | null>(null);
	stations = $state.raw<Record<StationId, StationState>>({} as Record<StationId, StationState>);
	accounts = $state.raw<Account[]>([]);
	records = new SvelteMap<string, RecordRow>();
	events = $state.raw<NetEvent[]>([]);
	presence = $state.raw<Record<string, number>>({});
	storyline = $state.raw<StorylineState | null>(null);
	/** Ticks once a second, for ages and for noticing stuck hops. */
	now = $state(Date.now());

	private minute = $derived(new Date(Math.floor(this.now / 60000) * 60000).toISOString());
	private rows = $derived([...this.records.values()]);

	/** Everything on the PDS. */
	world: World = $derived(deriveWorld(this.rows, this.accounts, this.minute));

	/** True when the index can be read. Otherwise views fall back to the PDS, and say so. */
	indexUp = $derived(this.stations.hyperindex?.configured === true && this.stations.hyperindex?.reachable === true);

	/** What applications see: the records the index holds. */
	view: World = $derived(
		this.indexUp ? deriveWorld(this.rows.filter((r) => !!r.indexed), this.accounts, this.minute) : this.world
	);
	tasks: Task[] = $derived(tasksFor(this.view));

	private listeners = new Set<(s: Signal) => void>();
	private source: EventSource | null = null;
	private byId = new Map<string, NetEvent>();

	constructor(private as?: string) {}

	/** Subscribe to discrete arrivals. The map uses this to draw motion. */
	on(fn: (s: Signal) => void): () => void {
		this.listeners.add(fn);
		return () => this.listeners.delete(fn);
	}
	private signal(s: Signal) {
		for (const fn of this.listeners) fn(s);
	}

	event(id: string | undefined): NetEvent | undefined {
		return id ? this.events.find((e) => e.id === id) : undefined;
	}
	account(did: string | undefined): Account | undefined {
		return did ? this.accounts.find((a) => a.did === did) : undefined;
	}
	byKey(key: string | undefined): Account | undefined {
		return key ? this.accounts.find((a) => a.key === key) : undefined;
	}

	connect(): () => void {
		const tick = setInterval(() => (this.now = Date.now()), 1000);
		const open = () => {
			this.source = new EventSource(`/api/stream${this.as ? `?as=${encodeURIComponent(this.as)}` : ''}`);
			this.source.onopen = () => (this.online = true);
			this.source.onerror = () => {
				this.online = false;
				// A 401 closes the stream for good: the access code is needed again.
				if (this.source?.readyState === EventSource.CLOSED) {
					fetch('/api/lexicons').then((r) => {
						if (r.status === 401) location.href = `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
						else setTimeout(open, 3000);
					});
				}
			};
			this.source.onmessage = (m) => this.apply(JSON.parse(m.data) as Wire);
		};
		open();
		return () => {
			clearInterval(tick);
			this.source?.close();
		};
	}

	private apply(m: Wire) {
		switch (m.t) {
			case 'snapshot': {
				this.network = m.network;
				this.stations = m.stations;
				this.accounts = m.accounts;
				this.records.clear();
				for (const r of m.records) this.records.set(r.uri, r);
				this.events = m.events;
				this.byId = new Map(m.events.map((e) => [e.id, e]));
				this.presence = m.presence;
				this.storyline = m.storyline;
				this.ready = true;
				this.online = true;
				break;
			}
			case 'network':
				this.network = m.network;
				break;
			case 'station':
				this.stations = { ...this.stations, [m.station.id]: m.station };
				break;
			case 'account': {
				const i = this.accounts.findIndex((a) => a.did === m.account.did);
				if (i < 0) this.accounts = [...this.accounts, m.account];
				else this.accounts = this.accounts.map((a, k) => (k === i ? m.account : a));
				break;
			}
			case 'record': {
				const fresh = this.records.get(m.record.uri)?.cid !== m.record.cid;
				this.records.set(m.record.uri, m.record);
				this.signal({ kind: 'record', record: m.record, fresh });
				break;
			}
			case 'gone':
				this.records.delete(m.uri);
				break;
			case 'event': {
				if (this.byId.has(m.event.id)) break;
				this.byId.set(m.event.id, m.event);
				const next = [...this.events, m.event];
				while (next.length > MAX_EVENTS) this.byId.delete(next.shift()!.id);
				this.events = next;
				this.signal({ kind: 'event', event: m.event });
				break;
			}
			case 'sighting': {
				const cur = this.byId.get(m.id);
				if (!cur) break;
				const updated: NetEvent = { ...cur, sightings: { ...cur.sightings, [m.station]: m.sighting } };
				this.byId.set(m.id, updated);
				this.events = this.events.map((e) => (e.id === m.id ? updated : e));
				this.signal({ kind: 'sighting', event: updated, station: m.station, sighting: m.sighting });
				break;
			}
			case 'origin': {
				const cur = this.byId.get(m.id);
				if (!cur) break;
				const updated: NetEvent = { ...cur, origin: m.origin };
				this.byId.set(m.id, updated);
				this.events = this.events.map((e) => (e.id === m.id ? updated : e));
				this.signal({ kind: 'origin', event: updated });
				break;
			}
			case 'presence':
				this.presence = m.presence;
				break;
			case 'storyline':
				this.storyline = m.storyline;
				break;
		}
	}
}
