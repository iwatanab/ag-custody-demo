// The Lexicons this app checks records against before it asks a PDS to sign:
// the published Hypercerts set, plus the five custom custody types in /lexicons.

import { Lexicons } from '@atproto/lexicon';
import { schemas } from '@hypercerts-org/lexicon/lexicons';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = { id: string; description?: string; defs: Record<string, any> };

const custom = import.meta.glob('../../../lexicons/**/*.json', { eager: true, import: 'default' }) as Record<string, Doc>;

const docs = new Map<string, Doc>();
const lex = new Lexicons();
for (const d of [...(schemas as unknown as Doc[]), ...Object.values(custom)]) {
	if (docs.has(d.id)) continue;
	docs.set(d.id, d);
	try {
		lex.add(d as never);
	} catch {
		// A document this validator cannot hold (a permission set, say) is still listed.
	}
}

const TID = /^[234567abcdefghij][234567abcdefghijklmnopqrstuvwxyz]{12}$/;
const RKEY = /^[a-zA-Z0-9_~.:-]{1,512}$/;

export interface Verdict {
	status: 'valid' | 'invalid' | 'unknown_schema';
	error?: string;
}

/** The same question Hyperindex asks: does this record follow its Lexicon? */
export function checkRecord(collection: string, record: unknown, rkey?: string): Verdict {
	const def = docs.get(collection)?.defs?.main;
	if (!def || def.type !== 'record') return { status: 'unknown_schema', error: `No record Lexicon named ${collection} is loaded.` };
	try {
		lex.assertValidRecord(collection, record);
	} catch (e) {
		return { status: 'invalid', error: (e as Error).message };
	}
	if (rkey !== undefined) {
		if (def.key === 'tid' && !TID.test(rkey)) return { status: 'invalid', error: `Record key must be a TID for ${collection}.` };
		if (!RKEY.test(rkey) || rkey === '.' || rkey === '..') return { status: 'invalid', error: 'Record key has characters that are not allowed.' };
	}
	return { status: 'valid' };
}

export interface LexiconSummary {
	id: string;
	description: string;
	kind: string;
	key?: string;
	required: string[];
	custom: boolean;
}

export function listLexicons(): LexiconSummary[] {
	return [...docs.values()]
		.map((d) => ({
			id: d.id,
			description: String(d.defs?.main?.description ?? d.description ?? ''),
			kind: String(d.defs?.main?.type ?? 'definitions'),
			key: d.defs?.main?.key,
			required: (d.defs?.main?.record?.required ?? []) as string[],
			custom: d.id.startsWith('com.marnalun.')
		}))
		.sort((a, b) => a.id.localeCompare(b.id));
}

export function getLexicon(id: string): Doc | undefined {
	return docs.get(id);
}

/** A starting point for composing a record by hand: its required members. */
export function templateFor(collection: string, now: string): Record<string, unknown> {
	const rec = docs.get(collection)?.defs?.main?.record;
	const out: Record<string, unknown> = { $type: collection };
	for (const name of (rec?.required ?? []) as string[]) {
		const p = rec.properties?.[name] ?? {};
		out[name] =
			name === 'createdAt'
				? now
				: p.type === 'string'
					? p.format === 'datetime'
						? now
						: (p.knownValues?.[0] ?? '')
					: p.type === 'boolean'
						? true
						: p.type === 'array'
							? []
							: p.type === 'integer'
								? 0
								: {};
	}
	if (!('createdAt' in out) && rec?.properties?.createdAt) out.createdAt = now;
	return out;
}
