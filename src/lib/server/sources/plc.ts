// The PLC directory: the log of identity operations behind every did:plc.

import { config, publicUrl } from '../config.ts';
import { hub } from '../hub.ts';
import { getJson } from '../xrpc.ts';

interface Entry {
	did: string;
	cid: string;
	createdAt: string;
	nullified?: boolean;
	operation?: { type?: string; alsoKnownAs?: string[] };
}

let after = '';
const dids = new Set<string>();
const cids = new Set<string>();
/** DIDs the PDS hosts that the export has not mentioned yet. */
const unlisted = new Set<string>();
let source = '/export';

function take(e: Entry): void {
	if (cids.has(e.cid)) return;
	cids.add(e.cid);
	dids.add(e.did);
	// Operations logged before this server started are counted, not replayed as events.
	if (Date.parse(e.createdAt) > hub.network.startedAt - 5000) {
		hub.plcOperation({
			did: e.did,
			type: String(e.operation?.type ?? 'operation'),
			cid: e.cid,
			createdAt: e.createdAt,
			handle: e.operation?.alsoKnownAs?.[0]?.replace(/^at:\/\//, '')
		});
	}
}

async function readExport(): Promise<void> {
	for (;;) {
		const url = `${config.plcUrl}/export?count=1000${after ? `&after=${encodeURIComponent(after)}` : ''}`;
		const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
		if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
		const lines = (await res.text()).split('\n').filter((l) => l.trim());
		for (const line of lines) {
			const e = JSON.parse(line) as Entry;
			after = e.createdAt;
			take(e);
		}
		if (lines.length < 1000) break;
	}
}

/**
 * Some directories (the in-memory one used in local development) serve an
 * empty export. For a DID the PDS hosts that the export never mentioned, read
 * that DID's own audit log instead.
 */
async function readUnlisted(): Promise<void> {
	for (const did of [...unlisted]) {
		unlisted.delete(did);
		if (dids.has(did)) continue;
		try {
			const log = await getJson<Entry[]>(`${config.plcUrl}/${did}/log/audit`);
			for (const e of log) take(e);
			source = '/{did}/log/audit';
		} catch {
			// Try again on a later pass.
			unlisted.add(did);
			return;
		}
	}
}

async function tick(): Promise<void> {
	try {
		await readExport();
		await readUnlisted();
		hub.station('plc', { reachable: true, note: undefined });
		hub.fact('plc', 'dids', 'DIDs', dids.size, source);
		hub.fact('plc', 'operations', 'operations', cids.size, source);
		hub.heard('plc');
	} catch (e) {
		hub.station('plc', {
			reachable: false,
			note: `The directory did not answer /export (${(e as Error).message}). New accounts cannot be created and DIDs cannot be resolved until it does.`
		});
	}
}

/** The PDS hosts this DID, so the directory should know it. */
export function plcSaw(did: string): void {
	if (config.plcUrl && did.startsWith('did:plc:') && !dids.has(did)) unlisted.add(did);
}

export function startPlc(): void {
	if (!config.plcUrl) return;
	hub.station('plc', { configured: true, url: publicUrl(config.plcUrl) });
	getJson(`${config.plcUrl}/_health`)
		.then((h) => h?.version && hub.fact('plc', 'version', 'version', String(h.version), '/_health'))
		.catch(() => {});
	tick();
	setInterval(tick, 2000);
}

/** The current DID document and the audit log of operations, for the explorer. */
export async function resolveIdentity(did: string): Promise<{ document: unknown; log: unknown[] }> {
	if (!config.plcUrl) throw new Error('No PLC directory is configured.');
	if (!/^did:plc:[a-z2-7]{24}$/.test(did)) throw new Error('Only did:plc identifiers are resolved here.');
	const [document, log] = await Promise.all([
		getJson(`${config.plcUrl}/${did}`),
		getJson(`${config.plcUrl}/${did}/log/audit`).catch(() => [])
	]);
	return { document, log: Array.isArray(log) ? log : [] };
}
