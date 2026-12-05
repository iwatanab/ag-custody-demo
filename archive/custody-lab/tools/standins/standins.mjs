// Protocol-level stand-ins for the four downstream services, for local
// development and for testing this app's adapters without a deployed network.
//
//   Relay      :2470  com.atproto.sync.subscribeRepos (re-sequenced), listHosts
//   Jetstream  :6008  /subscribe (JSON)
//   Tap        :2480  /stats/*, /health (basic auth)
//   Hyperindex :8080  /graphql, /graphql/ws (graphql-transport-ws), /stats
//
// They speak the same wire formats as the real services, as read from their
// source. They are not the real services: nothing is verified, nothing is
// stored. Run them next to `npm run dev:net`:
//
//   npm run dev:standins
//
// then start the app with
//
//   RELAY_URL=http://localhost:2470 JETSTREAM_URL=ws://localhost:6008/subscribe \
//   TAP_URL=http://localhost:2480 TAP_ADMIN_PASSWORD=local-tap-password \
//   HYPERINDEX_URL=http://localhost:8080
//
// Environment:
//   PDS_URL                  default http://localhost:2583
//   TAP_COLLECTION_FILTERS   what the Tap stand-in lets through
//                            default org.hypercerts.*,app.certified.*,com.marnalun.*
//   INDEX_LEXICONS           collections the index stand-in "has a Lexicon for"
//                            default: the same list. Others are stored as unknown_schema.
//   DOWN                     comma-separated services not to start: relay,jetstream,tap,index
import http from 'node:http';
import { decodeAll, encode } from '@atproto/lex-cbor';
import { Firehose } from '@atproto/sync';
import WebSocket, { WebSocketServer } from 'ws';

const PDS = (process.env.PDS_URL ?? 'http://localhost:2583').replace(/\/+$/, '');
const list = (v, d) => (v ?? d).split(',').map((s) => s.trim()).filter(Boolean);
const FILTERS = list(process.env.TAP_COLLECTION_FILTERS, 'org.hypercerts.*,app.certified.*,com.marnalun.*');
const LEXICONS = list(process.env.INDEX_LEXICONS, FILTERS.join(','));
const DOWN = new Set(list(process.env.DOWN, ''));
const TAP_PASSWORD = process.env.TAP_ADMIN_PASSWORD ?? 'local-tap-password';
const SEQ_OFFSET = 5000; // so nothing can pass by assuming the Relay keeps the PDS's numbers

const matches = (patterns, nsid) => patterns.some((p) => (p.endsWith('.*') ? nsid.startsWith(p.slice(0, -1)) : p === nsid));
const json = (res, status, body) => {
	res.writeHead(status, { 'content-type': 'application/json' });
	res.end(JSON.stringify(body));
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------ Relay
const relay = { clients: new Set(), lastSeq: 0, pdsSeq: 0 };

function startRelay() {
	const server = http.createServer((req, res) => {
		const url = new URL(req.url, 'http://x');
		if (url.pathname === '/xrpc/_health') return json(res, 200, { status: 'ok' });
		if (url.pathname === '/xrpc/com.atproto.sync.listHosts') {
			return json(res, 200, { hosts: [{ hostname: new URL(PDS).host, status: 'active', seq: relay.pdsSeq, accountCount: tap.repos.size }] });
		}
		json(res, 404, { error: 'NotFound' });
	});
	const wss = new WebSocketServer({ server, path: '/xrpc/com.atproto.sync.subscribeRepos' });
	wss.on('connection', (ws) => {
		relay.clients.add(ws);
		ws.on('close', () => relay.clients.delete(ws));
	});
	server.listen(2470, () => console.log('Relay stand-in      http://localhost:2470'));

	const upstream = () => {
		const ws = new WebSocket(`${PDS.replace(/^http/, 'ws')}/xrpc/com.atproto.sync.subscribeRepos`);
		ws.on('message', (data) => {
			try {
				const [header, body] = [...decodeAll(new Uint8Array(data))];
				if (header?.op === 1 && typeof body?.seq === 'number') {
					relay.pdsSeq = body.seq;
					body.seq += SEQ_OFFSET;
					relay.lastSeq = body.seq;
				}
				const frame = Buffer.concat([encode(header), encode(body)]);
				for (const c of relay.clients) if (c.readyState === WebSocket.OPEN) c.send(frame);
			} catch (e) {
				console.error('relay: could not re-sequence a frame:', e.message);
			}
		});
		ws.on('error', () => {});
		ws.on('close', () => setTimeout(upstream, 1500));
	};
	upstream();
}

// ------------------------------------------------------------ Jetstream
const jetstream = { clients: new Set() };

function startJetstream() {
	const wss = new WebSocketServer({ port: 6008, path: '/subscribe' });
	wss.on('connection', (ws) => {
		jetstream.clients.add(ws);
		ws.on('close', () => jetstream.clients.delete(ws));
	});
	console.log('Jetstream stand-in  ws://localhost:6008/subscribe');
}
function jetstreamEmit(msg) {
	const text = JSON.stringify({ ...msg, time_us: Date.now() * 1000 + Math.floor(Math.random() * 1000) });
	for (const c of jetstream.clients) if (c.readyState === WebSocket.OPEN) c.send(text);
}

// ------------------------------------------------------------ Tap
const tap = { cursor: 0, repos: new Set(), records: 0, outbox: [], received: 0 };

function startTap() {
	const server = http.createServer((req, res) => {
		const want = `Basic ${Buffer.from(`admin:${TAP_PASSWORD}`).toString('base64')}`;
		const url = new URL(req.url, 'http://x');
		if (url.pathname !== '/health' && req.headers.authorization !== want) return json(res, 401, { message: 'Unauthorized' });
		switch (url.pathname) {
			case '/health':
				return json(res, 200, { status: 'ok' });
			case '/stats/cursors':
				return json(res, 200, { firehose: tap.cursor });
			case '/stats/repo-count':
				return json(res, 200, { repo_count: tap.repos.size });
			case '/stats/record-count':
				return json(res, 200, { record_count: tap.records });
			case '/stats/outbox-buffer':
				return json(res, 200, { outbox_buffer: tap.outbox.length });
			case '/stats/resync-buffer':
				return json(res, 200, { resync_buffer: 0 });
			default:
				return json(res, 404, { message: 'Not Found' });
		}
	});
	server.listen(2480, () => console.log(`Tap stand-in        http://localhost:2480  (filters: ${FILTERS.join(', ')})`));
	// Deliver the outbox to the one consumer, in order, waiting for each "ack".
	(async () => {
		for (;;) {
			const ev = tap.outbox[0];
			if (!ev || DOWN.has('index')) {
				await wait(25);
				continue;
			}
			await wait(60);
			indexReceive(ev);
			tap.outbox.shift();
		}
	})();
}

/** Tap's backfill: read every repo from the PDS and deliver what passes the filters. */
async function tapBackfill() {
	try {
		const repos = (await (await fetch(`${PDS}/xrpc/com.atproto.sync.listRepos?limit=1000`)).json()).repos ?? [];
		for (const r of repos) {
			tap.repos.add(r.did);
			const d = await (await fetch(`${PDS}/xrpc/com.atproto.repo.describeRepo?repo=${r.did}`)).json();
			for (const collection of d.collections ?? []) {
				if (!matches(FILTERS, collection)) continue;
				let cursor = '';
				do {
					const page = await (
						await fetch(`${PDS}/xrpc/com.atproto.repo.listRecords?repo=${r.did}&collection=${collection}&limit=100${cursor ? `&cursor=${cursor}` : ''}`)
					).json();
					for (const rec of page.records ?? []) {
						tap.records++;
						tap.outbox.push({ live: false, action: 'create', did: r.did, collection, rkey: rec.uri.split('/').pop(), cid: rec.cid, record: rec.value });
					}
					cursor = page.records?.length ? (page.cursor ?? '') : '';
				} while (cursor);
			}
		}
	} catch (e) {
		console.error('tap: backfill failed:', e.message);
	}
}

// ------------------------------------------------------------ Hyperindex
const index = { records: new Map(), actors: new Set(), subs: new Set(), received: 0 };

function indexReceive(ev) {
	index.received++;
	const uri = `at://${ev.did}/${ev.collection}/${ev.rkey}`;
	index.actors.add(ev.did);
	if (ev.action === 'delete') {
		const old = index.records.get(uri);
		index.records.delete(uri);
		indexPublish({ type: 'delete', uri, cid: old?.cid ?? '', did: ev.did, collection: ev.collection });
		return;
	}
	const known = matches(LEXICONS, ev.collection);
	const existed = index.records.has(uri);
	index.records.set(uri, {
		uri,
		cid: ev.cid,
		did: ev.did,
		collection: ev.collection,
		rkey: ev.rkey,
		value: ev.record,
		validationStatus: known ? 'valid' : 'unknown_schema',
		validationError: known ? null : `no lexicon found for ${ev.collection}`
	});
	indexPublish({ type: existed ? 'update' : 'create', uri, cid: ev.cid, did: ev.did, collection: ev.collection });
}
function indexPublish(recordEvents) {
	for (const s of index.subs) {
		if (s.ws.readyState === WebSocket.OPEN) s.ws.send(JSON.stringify({ id: s.id, type: 'next', payload: { data: { recordEvents } } }));
	}
}

function startIndex() {
	const server = http.createServer(async (req, res) => {
		const url = new URL(req.url, 'http://x');
		if (url.pathname === '/health') return json(res, 200, { status: 'ok', time: new Date().toISOString() });
		if (url.pathname === '/stats') {
			return json(res, 200, {
				records: index.records.size,
				actors: index.actors.size,
				lexicons: LEXICONS.length,
				time: new Date().toISOString(),
				tap: { events_received: index.received, errors: 0 }
			});
		}
		if (url.pathname === '/graphql' && req.method === 'POST') {
			let text = '';
			for await (const chunk of req) text += chunk;
			const { query = '', variables = {} } = JSON.parse(text || '{}');
			if (query.includes('recordHistory')) return json(res, 200, { data: { recordHistory: [] } });
			if (query.includes('records(')) {
				const all = [...index.records.values()].filter((r) => r.collection === variables.c);
				const from = variables.a ? Number(variables.a) : 0;
				const page = all.slice(from, from + 500);
				return json(res, 200, {
					data: {
						records: {
							edges: page.map((node, i) => ({ cursor: String(from + i + 1), node })),
							pageInfo: { hasNextPage: from + page.length < all.length, endCursor: String(from + page.length) }
						}
					}
				});
			}
			return json(res, 200, { errors: [{ message: 'The stand-in answers only the records and recordHistory queries.' }] });
		}
		json(res, 404, { error: 'not found' });
	});
	const wss = new WebSocketServer({ server, path: '/graphql/ws', handleProtocols: (p) => (p.has('graphql-transport-ws') ? 'graphql-transport-ws' : false) });
	wss.on('connection', (ws) => {
		const mine = new Set();
		ws.on('message', (data) => {
			const m = JSON.parse(data.toString());
			if (m.type === 'connection_init') ws.send(JSON.stringify({ type: 'connection_ack' }));
			else if (m.type === 'ping') ws.send(JSON.stringify({ type: 'pong' }));
			else if (m.type === 'subscribe') {
				const s = { id: m.id, ws };
				mine.add(s);
				index.subs.add(s);
			}
		});
		ws.on('close', () => mine.forEach((s) => index.subs.delete(s)));
	});
	server.listen(8080, () => console.log(`Hyperindex stand-in http://localhost:8080  (lexicons: ${LEXICONS.join(', ')})`));
}

// ------------------------------------------------------------ wiring
if (!DOWN.has('relay')) startRelay();
if (!DOWN.has('jetstream')) startJetstream();
if (!DOWN.has('tap')) startTap();
if (!DOWN.has('index')) startIndex();
if (!DOWN.has('tap')) await tapBackfill();

// Jetstream and Tap both read the Relay's firehose, as the real ones do.
if (!DOWN.has('relay')) {
	new Firehose({
		idResolver: { did: { resolve: async () => null }, handle: { resolve: async () => undefined } },
		service: 'ws://localhost:2470',
		unauthenticatedCommits: true,
		unauthenticatedHandles: true,
		excludeSync: true,
		onError: () => {},
		handleEvent: async (evt) => {
			if (evt.event === 'identity' || evt.event === 'account') {
				if (!DOWN.has('jetstream')) {
					setTimeout(() => jetstreamEmit({ did: evt.did, kind: evt.event, [evt.event]: { did: evt.did, seq: evt.seq, time: evt.time, active: evt.active } }), 30);
				}
				if (!DOWN.has('tap')) setTimeout(() => ((tap.cursor = evt.seq), tap.repos.add(evt.did)), 70);
				return;
			}
			const commit = {
				rev: evt.rev,
				operation: evt.event,
				collection: evt.collection,
				rkey: evt.rkey,
				...(evt.event === 'delete' ? {} : { record: JSON.parse(JSON.stringify(evt.record)), cid: String(evt.cid) })
			};
			if (!DOWN.has('jetstream')) setTimeout(() => jetstreamEmit({ did: evt.did, kind: 'commit', commit }), 30);
			if (!DOWN.has('tap')) {
				setTimeout(() => {
					tap.cursor = evt.seq;
					tap.repos.add(evt.did);
					if (!matches(FILTERS, evt.collection)) return;
					tap.records += evt.event === 'create' ? 1 : evt.event === 'delete' ? -1 : 0;
					tap.outbox.push({ live: true, action: evt.event, did: evt.did, collection: evt.collection, rkey: evt.rkey, cid: commit.cid, record: commit.record });
				}, 70);
			}
		}
	}).start();
}
console.log('Stand-ins ready. They are not the real services.');
