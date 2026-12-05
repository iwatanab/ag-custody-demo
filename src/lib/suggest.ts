/**
 * What the editor remembers, from the records themselves. Pure, with tests.
 */
import {type AtRecord, parseAtUri} from '#/lib/at'

const NUMERIC = /^-?\d+(\.\d+)?$/

/**
 * Values already written for a top-level text property of a record type,
 * most used first: the network's own vocabulary for it (units, method types,
 * content types). A property none of whose values repeat holds free text, and
 * gets no suggestions; numbers and long values are never suggested.
 */
export function valuesInUse(records: AtRecord[], nsid: string, property: string, limit = 6): string[] {
  const counts = new Map<string, number>()
  for (const r of records) {
    if (r.value.$type !== nsid) continue
    const v = r.value[property]
    if (typeof v !== 'string' || !v.trim() || v.length > 48 || NUMERIC.test(v)) continue
    counts.set(v, (counts.get(v) ?? 0) + 1)
  }
  if (![...counts.values()].some(n => n > 1)) return []
  return [...counts.entries()]
    .sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
    .slice(0, limit)
    .map(e => e[0])
}

/** Suggestions that fit what has been typed so far: all of them when nothing is. */
export function matching(suggestions: string[], typed: string): string[] {
  const q = typed.trim().toLowerCase()
  if (!q) return suggestions
  return suggestions.filter(s => s.toLowerCase().includes(q) && s.toLowerCase() !== q)
}

/** Record types an account wrote most recently, newest first, each once. */
export function recentTypes(repo: AtRecord[], skip: Set<string>, limit = 4): string[] {
  const sorted = repo.slice().sort((x, y) => String(y.value.createdAt ?? '').localeCompare(String(x.value.createdAt ?? '')))
  const out: string[] = []
  for (const r of sorted) {
    const c = parseAtUri(r.uri).collection
    if (skip.has(c) || out.includes(c)) continue
    out.push(c)
    if (out.length === limit) break
  }
  return out
}
