// The hub. Every service adapter reports what it sees here; the hub merges the
// reports into one picture and sends every change to every connected browser.
//
// Nothing is written to disk. Records come from the PDS and can be read again
// at any time; events are a short in-memory log of what was observed since the
// server started.

import type {
	Account,
	Fact,
	How,
	NetEvent,
	Network,
	Origin,
	RecordRow,
	Sighting,
	Snapshot,
	StationId,
	StationState,
	StorylineState,
	Wire
} from '#lib/shared/types.ts';
import { STATION_ORDER } from '#lib/shared/types.ts';
import { atUri } from '#lib/shared/nsid.ts';
import { config } from './config.ts';

type Listener = (msg: Wire) => void;

const MAX_EVENTS = 600;

export interface CommitSeen {
	did: string;
	rev: string;
	op: 'create' | 'update' | 'delete';
	collection: string;
	rkey: string;
	cid?: string;
	seq?: number;
	timeUs?: number;
	how?: How;
	note?: string;
	commitCid?: string;
	time?: string;
}

export interface IdentitySeen {
	kind: 'identity' | 'account';
	did: string;
	/** The time the event carries. The same on every service, so it identifies the event. */
	time?: string;
	handle?: string;
	active?: boolean;
	status?: string;
	seq?: number;
	timeUs?: number;
	how?: How;
}

const emptyStoryline: StorylineState = { cast: [], parts: [], steps: [], accountsReady: false, running: false, busy: null };

export class Hub {
	network: Network = {
		name: config.networkName,
		handleDomain: '',
		readOnly: config.readOnly,
		simulated: config.simulate,
		canSign: !!config.demoPassword && !config.readOnly,
		gated: !!config.accessCode,
		startedAt: Date.now(),
		loaded: false
	};
	stations = Object.fromEntries(
		STATION_ORDER.map((id): [StationId, StationState] => [id, { id, configured: false, simulated: false, reachable: null, facts: [] }])
	) as unknown as Record<StationId, StationState>;
	accounts = new Map<string, Account>();
	records = new Map<string, RecordRow>();
	events: NetEvent[] = [];
	storylineState: StorylineState = emptyStoryline;

	private byId = new Map<string, NetEvent>();
	private listeners = new Set<Listener>();
	private presence = new Map<string, number>();
	private recordHooks = new Set<() => void>();
	private closers = new Set<() => void>();
	private stationTimers = new Map<StationId, ReturnType<typeof setTimeout>>();
	/** Index reports that arrived before this app heard of the commit itself. */
	private early: { del: boolean; uri: string; cid?: string; at: number; how: How }[] = [];

	// ------------------------------------------------------------ browsers

	subscribe(fn: Listener, actor?: string): () => void {
		this.listeners.add(fn);
		if (actor) {
			this.presence.set(actor, (this.presence.get(actor) ?? 0) + 1);
			this.emit({ t: 'presence', presence: this.presenceMap() });
		}
		return () => {
			this.listeners.delete(fn);
			if (actor) {
				const n = (this.presence.get(actor) ?? 1) - 1;
				if (n > 0) this.presence.set(actor, n);
				else this.presence.delete(actor);
				this.emit({ t: 'presence', presence: this.presenceMap() });
			}
		};
	}

	/** Register something to close when the server is asked to stop. */
	onShutdown(fn: () => void): () => void {
		this.closers.add(fn);
		return () => this.closers.delete(fn);
	}

	/** End every open event stream, so the HTTP server can close at once. */
	shutdown(): void {
		for (const fn of [...this.closers]) {
			try {
				fn();
			} catch {
				// Already closed.
			}
		}
		this.closers.clear();
	}

	snapshot(): Snapshot {
		return {
			network: this.network,
			stations: this.stations,
			accounts: [...this.accounts.values()],
			records: [...this.records.values()],
			events: this.events,
			presence: this.presenceMap(),
			storyline: this.storylineState
		};
	}

	private presenceMap(): Record<string, number> {
		return Object.fromEntries(this.presence);
	}

	emit(msg: Wire): void {
		for (const fn of this.listeners) {
			try {
				fn(msg);
			} catch {
				// A browser that went away is removed when its stream closes.
			}
		}
	}

	/** Run a callback (debounced by the caller) whenever the set of records changes. */
	onRecords(fn: () => void): void {
		this.recordHooks.add(fn);
	}
	private recordsChanged(): void {
		for (const fn of this.recordHooks) fn();
	}

	setNetwork(patch: Partial<Network>): void {
		this.network = { ...this.network, ...patch };
		this.emit({ t: 'network', network: this.network });
	}

	setStoryline(s: StorylineState): void {
		this.storylineState = s;
		this.emit({ t: 'storyline', storyline: s });
	}

	// ------------------------------------------------------------ stations

	station(id: StationId, patch: Partial<StationState>): void {
		const cur = this.stations[id];
		const next = { ...cur, ...patch };
		if (patch.reachable !== undefined && patch.reachable !== cur.reachable) {
			next.since = Date.now();
			if (!next.simulated) console.log(`[${id}] ${patch.reachable ? 'reachable' : `not reachable: ${patch.note ?? 'no reason given'}`}`);
		}
		if (patch.reachable === true) next.note = patch.note;
		this.stations[id] = next;
		this.emitStation(id, true);
	}

	/** A number a service reported, with where it came from. */
	fact(id: StationId, key: string, label: string, value: string | number, source: string): void {
		const st = this.stations[id];
		const fact: Fact = { key, label, value, source, at: Date.now() };
		const i = st.facts.findIndex((f) => f.key === key);
		const changed = i < 0 || st.facts[i].value !== value;
		if (i < 0) st.facts.push(fact);
		else st.facts[i] = fact;
		this.emitStation(id, changed);
	}

	/** Note that a service was heard from just now. */
	heard(id: StationId): void {
		this.stations[id].heard = Date.now();
		this.emitStation(id, false);
	}

	private emitStation(id: StationId, now: boolean): void {
		if (now) {
			const t = this.stationTimers.get(id);
			if (t) clearTimeout(t);
			this.stationTimers.delete(id);
			this.emit({ t: 'station', station: this.stations[id] });
		} else if (!this.stationTimers.has(id)) {
			this.stationTimers.set(
				id,
				setTimeout(() => {
					this.stationTimers.delete(id);
					this.emit({ t: 'station', station: this.stations[id] });
				}, 1000)
			);
		}
	}

	// ------------------------------------------------------------ accounts and records

	account(patch: Partial<Account> & { did: string }): Account {
		const cur = this.accounts.get(patch.did);
		const next: Account = { handle: patch.did, active: true, session: false, ...cur, ...patch };
		this.accounts.set(patch.did, next);
		if (!cur || JSON.stringify(cur) !== JSON.stringify(next)) this.emit({ t: 'account', account: next });
		return next;
	}

	accountByKey(key: string): Account | undefined {
		for (const a of this.accounts.values()) if (a.key === key) return a;
		return undefined;
	}

	putRecord(row: Omit<RecordRow, 'seenAt'> & { seenAt?: number }): void {
		const cur = this.records.get(row.uri);
		if (cur && cur.cid === row.cid) {
			if (row.rev && !cur.rev) cur.rev = row.rev;
			return;
		}
		const next: RecordRow = {
			...row,
			seenAt: row.seenAt ?? Date.now(),
			indexed: row.indexed ?? null,
			versions: cur ? [...(cur.versions ?? []), { cid: cur.cid, rev: cur.rev, at: cur.seenAt }] : row.versions
		};
		this.records.set(row.uri, next);
		this.emit({ t: 'record', record: next });
		this.recordsChanged();
	}

	dropRecord(uri: string): void {
		if (!this.records.delete(uri)) return;
		this.emit({ t: 'gone', uri });
		this.recordsChanged();
	}

	/** Forget every record of one repo, before it is read again from the PDS. */
	dropRepo(did: string): void {
		for (const uri of [...this.records.keys()]) if (uri.startsWith(`at://${did}/`)) this.dropRecord(uri);
	}

	// ------------------------------------------------------------ events

	private addEvent(e: NetEvent): void {
		this.events.push(e);
		this.byId.set(e.id, e);
		while (this.events.length > MAX_EVENTS) {
			const old = this.events.shift()!;
			this.byId.delete(old.id);
		}
		this.emit({ t: 'event', event: e });
	}

	private sight(e: NetEvent, station: StationId, s: Sighting): void {
		const cur = e.sightings[station];
		if (cur) {
			// A later report may add detail (a seq, a status) or replace a guess with an observation.
			const better = (cur.how !== 'observed' && s.how === 'observed') || (cur.seq === undefined && s.seq !== undefined) || (!cur.status && !!s.status);
			if (!better) return;
			const given = Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined)) as Partial<Sighting>;
			e.sightings[station] = { ...cur, ...given, at: cur.how === 'observed' ? cur.at : s.at };
		} else {
			e.sightings[station] = s;
		}
		this.emit({ t: 'sighting', id: e.id, station, sighting: e.sightings[station]! });
	}

	static commitId(c: { did: string; rev: string; collection: string; rkey: string }): string {
		return `${c.did}/${c.rev}/${c.collection}/${c.rkey}`;
	}

	/** A service reported one record operation of one commit. */
	commit(station: StationId, c: CommitSeen): NetEvent {
		const id = Hub.commitId(c);
		const at = Date.now();
		const sighting: Sighting = { at, how: c.how ?? 'observed', seq: c.seq, timeUs: c.timeUs, note: c.note };
		let e = this.byId.get(id);
		if (!e) {
			e = {
				id,
				kind: 'commit',
				did: c.did,
				at,
				rev: c.rev,
				op: c.op,
				collection: c.collection,
				rkey: c.rkey,
				uri: atUri(c.did, c.collection, c.rkey),
				cid: c.cid,
				commit: c.commitCid,
				time: c.time,
				sightings: { [station]: sighting }
			};
			const k = this.early.findIndex((x) => x.uri === e!.uri && (x.del ? c.op === 'delete' : x.cid === c.cid));
			if (k >= 0) {
				const [x] = this.early.splice(k, 1);
				e.sightings.hyperindex = { at: x.at, how: x.how };
			}
			this.addEvent(e);
		} else {
			if (!e.commit && c.commitCid) e.commit = c.commitCid;
			if (!e.time && c.time) e.time = c.time;
			this.sight(e, station, sighting);
		}
		if (station === 'pds') {
			const acct = this.accounts.get(c.did);
			if (acct && acct.rev !== c.rev && (!acct.rev || c.rev > acct.rev)) this.account({ did: c.did, rev: c.rev });
		}
		this.heard(station);
		return e;
	}

	/** A service reported an #identity or #account event. */
	identity(station: StationId, i: IdentitySeen): NetEvent {
		const at = Date.now();
		const sighting: Sighting = { at, how: i.how ?? 'observed', seq: i.seq, timeUs: i.timeUs };
		let e = i.time ? this.byId.get(`${i.kind}/${i.did}/${i.time}`) : undefined;
		if (!e) {
			// Fall back to the most recent event of the same kind for this DID that this service has not reported yet.
			for (let k = this.events.length - 1; k >= 0 && k >= this.events.length - 60; k--) {
				const x = this.events[k];
				if (x.kind === i.kind && x.did === i.did && !x.sightings[station] && at - x.at < 15000) {
					e = x;
					break;
				}
			}
		}
		if (!e) {
			e = {
				id: `${i.kind}/${i.did}/${i.time ?? at}`,
				kind: i.kind,
				did: i.did,
				at,
				handle: i.handle,
				active: i.active,
				status: i.status,
				sightings: { [station]: sighting }
			};
			this.addEvent(e);
		} else {
			this.sight(e, station, sighting);
		}
		this.heard(station);
		return e;
	}

	/** The PLC directory logged an operation. */
	plcOperation(op: { did: string; type: string; cid: string; createdAt: string; handle?: string }, how: How = 'observed'): void {
		const id = `plc/${op.cid}`;
		if (this.byId.has(id)) return;
		this.addEvent({
			id,
			kind: 'plc',
			did: op.did,
			at: Date.now(),
			handle: op.handle,
			plc: { type: op.type, cid: op.cid, createdAt: op.createdAt },
			sightings: { plc: { at: Date.now(), how } }
		});
		this.heard('plc');
	}

	/** Who signed through this app, so the map can draw the write leg. */
	origin(id: string, origin: Origin): void {
		const e = this.byId.get(id);
		if (!e || e.origin) return;
		e.origin = origin;
		this.emit({ t: 'origin', id, origin });
	}

	/** The index reported a record event. Matched to the commit by AT-URI and CID. */
	indexSeen(x: { type: string; uri: string; cid?: string; how?: How }): void {
		const at = Date.now();
		const how = x.how ?? 'observed';
		const del = x.type === 'delete';
		let matched = false;
		for (let k = this.events.length - 1; k >= 0; k--) {
			const e = this.events[k];
			if (e.kind !== 'commit' || e.uri !== x.uri) continue;
			if (del ? e.op !== 'delete' : e.cid !== x.cid) continue;
			this.sight(e, 'hyperindex', { at, how });
			matched = true;
			break;
		}
		if (!matched) {
			this.early.push({ del, uri: x.uri, cid: x.cid, at, how });
			if (this.early.length > 100) this.early.shift();
		}
		const rec = this.records.get(x.uri);
		if (!del && rec && rec.cid === x.cid && !rec.indexed) {
			rec.indexed = { at, how };
			this.emit({ t: 'record', record: rec });
		}
		this.heard('hyperindex');
	}

	/** The index's verdict on one exact version of a record. */
	indexStatus(uri: string, cid: string, status: string, error: string | undefined, how: How = 'observed'): void {
		const rec = this.records.get(uri);
		if (rec && rec.cid === cid) {
			const cur = rec.indexed;
			if (!cur || cur.status !== status || cur.error !== error) {
				rec.indexed = { at: cur?.at ?? Date.now(), how: cur?.how ?? how, status, error };
				this.emit({ t: 'record', record: rec });
			}
		}
		for (let k = this.events.length - 1; k >= 0; k--) {
			const e = this.events[k];
			if (e.kind !== 'commit' || e.uri !== uri || e.cid !== cid) continue;
			const s = e.sightings.hyperindex;
			if (s && s.status !== status) {
				e.sightings.hyperindex = { ...s, status, error };
				this.emit({ t: 'sighting', id: e.id, station: 'hyperindex', sighting: e.sightings.hyperindex });
			}
			break;
		}
	}

	/** A record the index does not hold (after a full read of the index). */
	notIndexed(uri: string): void {
		const rec = this.records.get(uri);
		if (rec?.indexed) {
			rec.indexed = null;
			this.emit({ t: 'record', record: rec });
		}
	}

	/** Tap's firehose cursor moved. Every event at or before it has been read by Tap. */
	tapCursor(cursor: number, how: How = 'inferred'): void {
		const at = Date.now();
		for (let k = this.events.length - 1; k >= 0; k--) {
			const e = this.events[k];
			const seq = e.sightings.relay?.seq;
			if (seq === undefined || e.sightings.tap) continue;
			if (seq <= cursor) this.sight(e, 'tap', { at, how, seq, note: `Tap's firehose cursor is at ${cursor}` });
		}
	}
}

const g = globalThis as unknown as { __custodyHub?: Hub };
export const hub: Hub = (g.__custodyHub ??= new Hub());
