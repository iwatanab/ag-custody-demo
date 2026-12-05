// The storyline file (demo/demo-plan.txt): parsing, placeholder expansion, and
// working out which statements are already on the network. Pure functions, so
// the same rules run on the server and in tests. The PowerShell seed script
// reads the same file with the same placeholder rules.

import type { RecordRow } from './types.ts';
import { atUri } from './nsid.ts';

export interface PlanCast {
	key: string;
	prefix: string;
	about: string;
}

export interface PlanStep {
	key: string;
	actor: string;
	title: string;
	body: string;
	part: number;
	collection: string;
	rkey?: string;
}

export interface Plan {
	cast: PlanCast[];
	steps: PlanStep[];
	parts: string[];
}

export interface Resolved {
	uri: string;
	cid: string;
}

export type Actors = Record<string, { did: string; handle: string }>;

export function parsePlan(text: string): Plan {
	const cast: PlanCast[] = [];
	const steps: PlanStep[] = [];
	const parts: string[] = [];
	let cur: { key: string; actor: string; title: string; lines: string[]; part: number } | null = null;
	const finish = () => {
		if (!cur) return;
		const body = cur.lines.join('\n').trim();
		const shape = JSON.parse(body.replace(/"@t?ref:[^"]+"/g, 'null')) as { collection: string; rkey?: string };
		steps.push({ key: cur.key, actor: cur.actor, title: cur.title, body, part: cur.part, collection: shape.collection, rkey: shape.rkey });
		cur = null;
	};
	for (const line of text.split(/\r?\n/)) {
		if (line.startsWith('### ')) {
			finish();
			const p = line.slice(4).split(' | ');
			cur = { key: p[0].trim(), actor: p[1].trim(), title: p.slice(2).join(' | ').trim(), lines: [], part: Math.max(0, parts.length - 1) };
		} else if (line.startsWith('@@ ')) {
			finish();
			const p = line.slice(3).split(' | ');
			cast.push({ key: p[0].trim(), prefix: p[1].trim(), about: p.slice(2).join(' | ').trim() });
		} else if (line.startsWith('#')) {
			finish();
			const m = /^# PART \d+\. (.+)$/.exec(line);
			if (m) parts.push(m[1].trim());
		} else if (cur) {
			cur.lines.push(line);
		}
	}
	finish();
	return { cast, steps, parts };
}

/** Fill in every placeholder. Throws if one cannot be resolved yet. */
export function expand(
	step: PlanStep,
	refs: Record<string, Resolved>,
	actors: Actors,
	now: string
): { collection: string; rkey?: string; record: Record<string, unknown> } {
	let t = step.body;
	for (const k of Object.keys(refs).sort((a, b) => b.length - a.length)) {
		const r = refs[k];
		t = t.split(`"@ref:${k}"`).join(JSON.stringify({ uri: r.uri, cid: r.cid }));
		t = t.split(`"@tref:${k}"`).join(JSON.stringify({ $type: 'com.atproto.repo.strongRef', uri: r.uri, cid: r.cid }));
	}
	for (const k of Object.keys(actors).sort((a, b) => b.length - a.length)) {
		t = t.split(`@did:${k}`).join(actors[k].did);
		t = t.split(`@handle:${k}`).join(actors[k].handle);
	}
	t = t.split('@now').join(now);
	const left = /@(ref|tref|did|handle|now)\b[^"\s]*/.exec(t);
	if (left) throw new Error(`unresolved placeholder: ${left[0]}`);
	return JSON.parse(t);
}

/** Compare two record bodies, ignoring when they were written and which version each reference names. */
function loose(v: unknown, top = true): unknown {
	if (Array.isArray(v)) return v.map((x) => loose(x, false));
	if (v && typeof v === 'object') {
		const o = v as Record<string, unknown>;
		if (typeof o.uri === 'string' && o.uri.startsWith('at://') && typeof o.cid === 'string') return { ref: o.uri };
		const out: Record<string, unknown> = {};
		for (const k of Object.keys(o).sort()) {
			if (top && k === 'createdAt') continue;
			out[k] = loose(o[k], false);
		}
		return out;
	}
	return v;
}
export const sameContent = (a: unknown, b: unknown) => JSON.stringify(loose(a)) === JSON.stringify(loose(b));

const DISCRIMINATORS = ['locationType', 'metric', 'badgeType', 'type', 'regime', 'process', 'commodity', 'response', 'to', 'acknowledged'];

/** What a record points at and what kind of statement it is, without its free text. */
function skeleton(v: unknown): string {
	const refs: string[] = [];
	const walk = (x: unknown) => {
		if (Array.isArray(x)) x.forEach(walk);
		else if (x && typeof x === 'object') {
			const o = x as Record<string, unknown>;
			if (typeof o.uri === 'string' && o.uri.startsWith('at://') && typeof o.cid === 'string') refs.push(o.uri);
			else Object.values(o).forEach(walk);
		}
	};
	walk(v);
	const o = (v ?? {}) as Record<string, unknown>;
	return JSON.stringify([refs.sort(), DISCRIMINATORS.map((k) => o[k] ?? null)]);
}

export interface PlanMatch {
	/** For each statement key: the record that carries it, if one is on the network. */
	found: Record<string, { uri: string; cid: string; changed: boolean }>;
	refs: Record<string, Resolved>;
	/** Key of the first statement that is not on the network. */
	next: string | null;
}

/**
 * Work out which statements are already published. A statement is recognised
 * by the URI this server remembers, by its fixed record key, or by its content.
 * Content matching is what lets a restarted server pick up where the network is.
 */
export function matchPlan(plan: Plan, actors: Actors, rows: RecordRow[], remembered: Record<string, string>): PlanMatch {
	const byUri = new Map(rows.map((r) => [r.uri, r]));
	const claimed = new Set<string>();
	const found: PlanMatch['found'] = {};
	const refs: Record<string, Resolved> = {};
	let next: string | null = null;

	for (const step of plan.steps) {
		const actor = actors[step.actor];
		if (!actor) {
			next ??= step.key;
			continue;
		}
		let expected: Record<string, unknown> | null = null;
		try {
			expected = expand(step, refs, actors, 'now').record;
		} catch {
			expected = null;
		}
		let row: RecordRow | undefined;
		const memo = remembered[step.key];
		if (memo && byUri.has(memo)) row = byUri.get(memo);
		else if (step.rkey) row = byUri.get(atUri(actor.did, step.collection, step.rkey));
		else if (expected) {
			const candidates = rows
				.filter((r) => r.did === actor.did && r.collection === step.collection && !claimed.has(r.uri))
				.sort((a, b) => (a.rkey < b.rkey ? -1 : 1));
			row = candidates.find((c) => sameContent(c.value, expected));
			if (!row) {
				const sk = skeleton(expected);
				row = candidates.find((c) => skeleton(c.value) === sk);
			}
		}
		if (row) {
			claimed.add(row.uri);
			refs[step.key] = { uri: row.uri, cid: row.cid };
			found[step.key] = { uri: row.uri, cid: row.cid, changed: expected ? !sameContent(row.value, expected) : false };
		} else {
			next ??= step.key;
		}
	}
	return { found, refs, next };
}
