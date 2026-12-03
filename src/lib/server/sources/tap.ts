// Tap is observed through its stats endpoints only. It delivers each event to
// one consumer and waits for that consumer's ack; the consumer is Hyperindex.
// A second connection to /channel would take events away from the index, so
// this app never opens one.

import { config } from '../config.ts';
import { hub } from '../hub.ts';
import { getJson } from '../xrpc.ts';

const headers: Record<string, string> = config.tapPassword
	? { authorization: `Basic ${Buffer.from(`admin:${config.tapPassword}`).toString('base64')}` }
	: {};

let failures = 0;

const get = (path: string) => getJson(`${config.tapUrl}${path}`, { headers }, 4000);

async function cursor(): Promise<void> {
	try {
		const c = await get('/stats/cursors');
		failures = 0;
		if (hub.stations.tap.reachable !== true) hub.station('tap', { reachable: true, note: undefined });
		if (typeof c.firehose === 'number') {
			hub.fact('tap', 'cursor', 'firehose cursor', c.firehose, '/stats/cursors');
			hub.tapCursor(c.firehose);
		}
		hub.heard('tap');
	} catch (e) {
		if (++failures === 3) {
			const msg = (e as Error).message;
			hub.station('tap', {
				reachable: false,
				note: /401|403/.test(msg)
					? 'Tap refused the request. Check TAP_ADMIN_PASSWORD.'
					: `Tap did not answer /stats/cursors (${msg}). The index receives nothing new until it does.`
			});
		}
	}
}

async function stats(): Promise<void> {
	if (hub.stations.tap.reachable !== true) return;
	const read = async (path: string, key: string, field: string, label: string) => {
		try {
			const r = await get(path);
			if (typeof r[field] === 'number') hub.fact('tap', key, label, r[field], path);
		} catch {
			// The cursor poll decides whether Tap is reachable.
		}
	};
	await Promise.all([
		read('/stats/repo-count', 'repos', 'repo_count', 'repos tracked'),
		read('/stats/record-count', 'records', 'record_count', 'records seen'),
		read('/stats/outbox-buffer', 'outbox', 'outbox_buffer', 'in the outbox'),
		read('/stats/resync-buffer', 'resync', 'resync_buffer', 'awaiting resync')
	]);
}

export function startTap(): void {
	if (!config.tapUrl) return;
	// Tap sits on a private address, so no URL is shown.
	hub.station('tap', { configured: true });
	cursor();
	stats();
	setInterval(cursor, 1000);
	setInterval(stats, 5000);
}
