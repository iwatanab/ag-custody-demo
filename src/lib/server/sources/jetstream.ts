// Jetstream: the firehose as plain JSON.

import WebSocket from 'ws';
import { config, publicUrl, wsUrl } from '../config.ts';
import { hub } from '../hub.ts';

let attempts = 0;
let heard = 0;

function target(): string {
	const u = new URL(wsUrl(config.jetstreamUrl));
	if (u.pathname === '/' || u.pathname === '') u.pathname = '/subscribe';
	return u.toString();
}

function connect(): void {
	const ws = new WebSocket(target());
	ws.on('open', () => {
		attempts = 0;
		hub.station('jetstream', { reachable: true, note: undefined });
	});
	ws.on('message', (data) => {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		let m: any;
		try {
			m = JSON.parse(data.toString());
		} catch {
			return;
		}
		heard++;
		hub.fact('jetstream', 'heard', 'events heard', heard, '/subscribe');
		if (typeof m.time_us === 'number') hub.fact('jetstream', 'time_us', 'last time_us', m.time_us, '/subscribe');
		if (m.kind === 'commit' && m.commit) {
			hub.commit('jetstream', {
				did: m.did,
				rev: m.commit.rev,
				op: m.commit.operation,
				collection: m.commit.collection,
				rkey: m.commit.rkey,
				cid: m.commit.cid,
				timeUs: m.time_us
			});
		} else if (m.kind === 'identity' || m.kind === 'account') {
			hub.identity('jetstream', { kind: m.kind, did: m.did, time: m[m.kind]?.time, timeUs: m.time_us });
		}
	});
	ws.on('error', () => {
		// The close handler reports it.
	});
	ws.on('close', () => {
		attempts++;
		hub.station('jetstream', {
			reachable: false,
			note: 'The Jetstream connection is closed. This app keeps trying. Nothing else depends on Jetstream here.'
		});
		setTimeout(connect, Math.min(30000, 1000 * 2 ** Math.min(attempts, 5)));
	});
}

export function startJetstream(): void {
	if (!config.jetstreamUrl) return;
	hub.station('jetstream', { configured: true, url: publicUrl(config.jetstreamUrl).replace(/^ws/, 'http') });
	connect();
}
