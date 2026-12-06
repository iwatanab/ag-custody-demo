/**
 * Validation against the lexicons, with `@atproto/lexicon`: every record the
 * signed-in account writes is checked before it is written, and the editor
 * shows the first problem. (tests/demo.test.ts validates the demo records
 * against the same documents.)
 */
import {jsonToLex, type LexiconDoc, Lexicons} from '@atproto/lexicon'

import raw from './lexicons.json'

const lex = new Lexicons()
// `Lexicons.add` rewrites the refs inside the document it is given, so it gets a copy.
for (const doc of JSON.parse(JSON.stringify(raw)) as LexiconDoc[]) {
  try {
    lex.add(doc)
  } catch {
    // Documents that are not record or object schemas, such as permission sets.
  }
}

/** Checks a record against its lexicon. Returns the first problem, or null. */
export function validateRecord(nsid: string, value: unknown): string | null {
  try {
    lex.assertValidRecord(nsid, jsonToLex(value as any))
    return null
  } catch (e) {
    return (e as Error).message
  }
}

/** Drops empty strings, empty lists and objects that hold nothing but a `$type`. */
export function prune(v: any): any {
  if (Array.isArray(v)) {
    const out = v.map(prune).filter(x => x !== undefined)
    return out.length ? out : undefined
  }
  if (v && typeof v === 'object') {
    const out: Record<string, any> = {}
    for (const [k, x] of Object.entries(v)) {
      const y = prune(x)
      if (y !== undefined) out[k] = y
    }
    const keys = Object.keys(out).filter(k => k !== '$type')
    return keys.length ? out : undefined
  }
  if (v === '' || v === null) return undefined
  return v
}
