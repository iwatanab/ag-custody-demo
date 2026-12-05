// Hyperindex: the index applications read from. Observed through its GraphQL
// subscription (what it just indexed) and its records query (what it holds,
// with the validation status of each record).

import WebSocket from 'ws';
import { config, publicUrl, wsUrl } from '../config.ts';
import { hub } from '../hub.ts';
import { getJson } from '../xrpc.ts';

let attempts = 0;
const pending = new Map<string, ReturnType<typeof setTimeout>>();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function gql(query: string, variables: Record<string, unknown>): Promise<any> {
	const res = await fetch(`${config.hyperindexUrl}/graphql`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ query, variables }),
		signal: AbortSignal.timeout(10000)
	});
	const out = await res.json();
	if (out.errors?.length) throw new Error(out.errors[0].message);
	return out.data;
}

const RECORDS = `query($c: String!, $a: String) {
  records(collection: $c, first: 500, after: $a) {
    edges { node { uri cid validationStatus validationError } }
    pageInfo { hasNextPage endCursor }
  }
}`;

/** Compare what the index holds for one collection with what the PDS holds. */
async function readCollection(collection: string): Promise<void> {
	const held = new Map<string, { cid: string; status: string; error?: string }>();
	let after: string | undefined;
	for (let page = 0; page < 20; page++) {
		const data = await gql(RECORDS, { c: collection, a: after });
		for (const e of data?.records?.edges ?? []) {
			const n = e.node;
			if (n?.uri) held.set(n.uri, { cid: n.cid, status: String(n.validationStatus ?? 'unvalidated'), error: n.validationError ?? undefined });
		}
		if (!data?.records?.pageInfo?.hasNextPage) break;
		after = data.records.pageInfo.endCursor;
	}
	for (const rec of hub.records.values()) {
		if (rec.collection !== collection) continue;
		const h = held.get(rec.uri);
		if (h && h.cid === rec.cid) hub.indexStatus(rec.uri, rec.cid, h.status, h.error);
		else hub.notIndexed(rec.uri);
	}
}

async function readAll(): Promise<void> {
	const collections = new Set<string>();
	for (const r of hub.records.values()) collections.add(r.collection);
	for (const c of collections) await readCollection(c).catch(() => {});
}

function soon(collection: string): void {
	if (pending.has(collection)) return;
	pending.set(
		collection,
		setTimeout(() => {
			pending.delete(collection);
			readCollection(collection).catch(() => {});
		}, 150)
	);
}

function connect(): void {
	const ws = new WebSocket(`${wsUrl(config.hyperindexUrl)}/graphql/ws`, 'graphql-transport-ws');
	let ping: ReturnType<typeof setInterval> | undefined;
	ws.on('open', () => ws.send(JSON.stringify({ type: 'connection_init', payload: {} })));
	ws.on('message', (data) => {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		let m: any;
		try {
			m = JSON.parse(data.toString());
		} catch {
			return;
		}
		if (m.type === 'connection_ack') {
			attempts = 0;
			hub.station('hyperindex', { reachable: true, note: undefined });
			ws.send(
				JSON.stringify({
					id: 'records',
					type: 'subscribe',
					payload: { query: 'subscription { recordEvents { type uri cid did collection } }' }
				})
			);
			ping = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ type: 'ping' })), 25000);
			readAll().catch(() => {});
		} else if (m.type === 'next') {
			const e = m.payload?.data?.recordEvents;
			if (e?.uri) {
				hub.indexSeen({ type: String(e.type), uri: e.uri, cid: e.cid });
				if (e.type !== 'delete' && e.collection) {
					soon(e.collection);
					// Once more a little later, in case the index was ahead of this app's own view of the PDS.
					setTimeout(() => soon(e.collection), 2000);
				}
			}
		} else if (m.type === 'ping') {
			ws.send(JSON.stringify({ type: 'pong' }));
		} else if (m.type === 'error') {
			hub.station('hyperindex', { note: `The subscription was refused: ${JSON.stringify(m.payload).slice(0, 200)}` });
		}
	});
	ws.on('error', () => {
		// The close handler reports it.
	});
	ws.on('close', () => {
		if (ping) clearInterval(ping);
		attempts++;
		hub.station('hyperindex', {
			reachable: false,
			note: 'The index connection is closed. Apps fall back to reading from the PDS, and say so. This app keeps trying.'
		});
		setTimeout(connect, Math.min(30000, 1000 * 2 ** Math.min(attempts, 5)));
	});
}

async function stats(): Promise<void> {
	try {
		const s = await getJson(`${config.hyperindexUrl}/stats`);
		if (typeof s.records === 'number') hub.fact('hyperindex', 'records', 'records', s.records, '/stats');
		if (typeof s.actors === 'number') hub.fact('hyperindex', 'actors', 'actors', s.actors, '/stats');
		if (typeof s.lexicons === 'number') hub.fact('hyperindex', 'lexicons', 'Lexicons', s.lexicons, '/stats');
		if (typeof s.tap?.events_received === 'number') hub.fact('hyperindex', 'tap_events', 'events from Tap', s.tap.events_received, '/stats');
		if (typeof s.tap?.errors === 'number' && s.tap.errors > 0) hub.fact('hyperindex', 'tap_errors', 'ingest errors', s.tap.errors, '/stats');
	} catch {
		// The subscription decides whether the index is reachable.
	}
}

export function startHyperindex(): void {
	if (!config.hyperindexUrl) return;
	hub.station('hyperindex', { configured: true, url: publicUrl(config.hyperindexUrl) });
	connect();
	stats();
	setInterval(stats, 5000);
	// The subscription can miss events while reconnecting; a slow sweep catches up.
	setInterval(() => hub.stations.hyperindex.reachable && readAll().catch(() => {}), 60000);
}

export function indexReady(): boolean {
	return !!config.hyperindexUrl && hub.stations.hyperindex.reachable === true;
}

/** Ask the index to compare itself with the PDS now. */
export function refreshIndex(): void {
	if (indexReady()) readAll().catch(() => {});
}

/** Earlier versions the index has kept for one record, if it tracks that collection. */
export async function recordHistory(uri: string): Promise<unknown[]> {
	if (!config.hyperindexUrl) return [];
	const data = await gql(
		`query($u: String!) { recordHistory(uri: $u, first: 100) { id cid action value live observedAt } }`,
		{ u: uri }
	);
	return data?.recordHistory ?? [];
}
