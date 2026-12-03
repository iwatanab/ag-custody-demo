// The Relay: the same events as the PDS emits, re-sequenced into one firehose.
// This adapter only watches; records are never taken from here.

import { Firehose } from '@atproto/sync';
import { config, publicUrl, wsUrl } from '../config.ts';
import { hub } from '../hub.ts';
import { getJson, xrpc } from '../xrpc.ts';
import { resolver } from './resolver.ts';

let lastSeq: number | undefined;

async function health(): Promise<void> {
	try {
		await getJson(`${config.relayUrl}/xrpc/_health`);
		hub.station('relay', { reachable: true, note: undefined });
	} catch (e) {
		hub.station('relay', {
			reachable: false,
			note: `The Relay did not answer its health check (${(e as Error).message}). Events stop at the PDS: Jetstream, Tap and the index hear nothing new.`
		});
		return;
	}
	try {
		const out = await xrpc(config.relayUrl, 'GET', 'com.atproto.sync.listHosts', { params: { limit: 100 } });
		const hosts = (out.hosts ?? []) as { hostname: string; status?: string; seq?: number }[];
		hub.fact('relay', 'hosts', hosts.length === 1 ? 'host followed' : 'hosts followed', hosts.length, 'com.atproto.sync.listHosts');
		const pdsHost = new URL(config.pdsUrl).host;
		const mine = hosts.find((h) => h.hostname === pdsHost);
		if (mine) hub.fact('relay', 'host', `${pdsHost}`, `${mine.status ?? 'listed'}${mine.seq !== undefined ? `, seq ${mine.seq}` : ''}`, 'com.atproto.sync.listHosts');
		else if (hosts.length) hub.fact('relay', 'host', `${pdsHost}`, 'not followed', 'com.atproto.sync.listHosts');
	} catch {
		// Older relays do not offer listHosts. The stream is what matters.
	}
}

export function startRelay(): void {
	if (!config.relayUrl) return;
	hub.station('relay', { configured: true, url: publicUrl(config.relayUrl) });

	const firehose = new Firehose({
		idResolver: resolver,
		service: wsUrl(config.relayUrl),
		unauthenticatedCommits: true,
		unauthenticatedHandles: true,
		excludeSync: true,
		getCursor: () => lastSeq,
		handleEvent: (evt) => {
			if (evt.event === 'sync') return;
			lastSeq = evt.seq;
			hub.fact('relay', 'seq', 'last seq', evt.seq, 'com.atproto.sync.subscribeRepos');
			if (evt.event === 'identity' || evt.event === 'account') {
				hub.identity('relay', { kind: evt.event, did: evt.did, time: evt.time, seq: evt.seq });
				return;
			}
			hub.commit('relay', {
				did: evt.did,
				rev: evt.rev,
				op: evt.event,
				collection: evt.collection,
				rkey: evt.rkey,
				cid: evt.event === 'delete' ? undefined : String(evt.cid),
				seq: evt.seq
			});
		},
		onError: (err) => {
			if (/FutureCursor/i.test(err.message)) lastSeq = undefined;
		}
	});
	firehose.start().catch(() => {});

	health();
	setInterval(health, 5000);
}
