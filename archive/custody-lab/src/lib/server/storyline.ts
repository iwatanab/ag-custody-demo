// The storyline: the demo's 46 statements, published through the same write
// path the apps use. The server remembers nothing it cannot work out again
// from the network: after a restart it recognises published statements by
// their content.

import { expand, matchPlan, type Actors } from '#lib/shared/plan.ts';
import type { CastMember, StorylineState, StoryStep } from '#lib/shared/types.ts';
import { cast, handleFor, plan } from './cast.ts';
import { config } from './config.ts';
import { hub } from './hub.ts';
import { createAccounts, hasSession } from './sessions.ts';
import { deleteAll, write } from './writer.ts';

const remembered: Record<string, string> = {};
let running = false;
let busy: StorylineState['busy'] = null;
let error: string | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

function actors(): Actors {
	const out: Actors = {};
	for (const c of cast) {
		const a = hub.accountByKey(c.key);
		if (a) out[c.key] = { did: a.did, handle: a.handle };
	}
	return out;
}

function compute(): StorylineState {
	const who = actors();
	const m = matchPlan(plan, who, [...hub.records.values()], remembered);
	const members: CastMember[] = cast.map((c) => {
		const a = hub.accountByKey(c.key);
		return { key: c.key, prefix: c.prefix, about: c.about, role: c.role, handle: a?.handle ?? handleFor(c), did: a?.did, session: hasSession(c.key) };
	});
	const accountsReady = members.every((x) => x.session);
	const steps: StoryStep[] = plan.steps.map((s) => {
		const f = m.found[s.key];
		return {
			key: s.key,
			actor: s.actor,
			title: s.title,
			collection: s.collection,
			part: s.part,
			status: f ? (f.changed ? 'changed' : 'published') : s.key === m.next ? 'next' : 'waiting',
			uri: f?.uri
		};
	});
	let preview: StorylineState['preview'] = null;
	const next = plan.steps.find((s) => s.key === m.next);
	if (next && accountsReady) {
		try {
			preview = { key: next.key, ...expand(next, m.refs, who, new Date().toISOString()) };
		} catch {
			preview = null;
		}
	}
	return { cast: members, parts: plan.parts, steps, accountsReady, preview, running, busy, error };
}

export function refreshStoryline(): void {
	if (timer) return;
	timer = setTimeout(() => {
		timer = undefined;
		hub.setStoryline(compute());
	}, 80);
}

function publishNow(): void {
	if (timer) clearTimeout(timer);
	timer = undefined;
	hub.setStoryline(compute());
}

async function guard<T>(what: NonNullable<StorylineState['busy']>, fn: () => Promise<T>): Promise<T | undefined> {
	if (busy) return undefined;
	busy = what;
	error = undefined;
	publishNow();
	try {
		return await fn();
	} catch (e) {
		error = (e as Error).message;
		running = false;
		return undefined;
	} finally {
		busy = null;
		publishNow();
	}
}

export function setup(): Promise<void | undefined> {
	return guard('setup', async () => {
		if (!config.demoPassword) throw new Error('DEMO_PASSWORD is not set on the server, so it cannot create or open the demo accounts.');
		if (config.readOnly) throw new Error('This showing is read-only.');
		if (!hub.network.handleDomain) throw new Error('The PDS has not been read yet. Check that it is reachable.');
		const failed = await createAccounts();
		if (failed.length) throw new Error(`${failed.length} account(s) could not be created. ${failed[0].key}: ${failed[0].error}`);
	});
}

async function publishOne(): Promise<boolean> {
	const who = actors();
	const m = matchPlan(plan, who, [...hub.records.values()], remembered);
	const step = plan.steps.find((s) => s.key === m.next);
	if (!step) return false;
	const filled = expand(step, m.refs, who, new Date().toISOString());
	const out = await write({ actor: step.actor, op: 'create', collection: filled.collection, rkey: filled.rkey, record: filled.record }, 'storyline');
	remembered[step.key] = out.uri;
	return true;
}

export function publishNext(): Promise<boolean | undefined> {
	return guard('publish', publishOne);
}

/** Publish the remaining statements one after another, slowly enough to follow. */
export async function publishAll(): Promise<void> {
	if (running || busy) return;
	running = true;
	error = undefined;
	publishNow();
	try {
		while (running) {
			const more = await publishOne();
			publishNow();
			if (!more) break;
			await new Promise((r) => setTimeout(r, 650));
		}
	} catch (e) {
		error = (e as Error).message;
	} finally {
		running = false;
		publishNow();
	}
}

export function pause(): void {
	running = false;
	publishNow();
}

/** Delete every record in the demo repos. The accounts stay. */
export function reset(): Promise<void | undefined> {
	running = false;
	return guard('reset', async () => {
		for (const c of cast) {
			const a = hub.accountByKey(c.key);
			if (!a || !hasSession(c.key)) continue;
			const items = [...hub.records.values()].filter((r) => r.did === a.did).map((r) => ({ collection: r.collection, rkey: r.rkey }));
			if (items.length) await deleteAll(c.key, items);
		}
		for (const k of Object.keys(remembered)) delete remembered[k];
	});
}
