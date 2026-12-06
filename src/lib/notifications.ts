/**
 * Notifications: every record another account wrote about yours or about
 * you, grouped as social apps group them (docs/PRINCIPLES.md, 12 and 15).
 * Pure, with tests.
 *
 * - Pointers (likes, reposts, follows, entity follows) of one thing by
 *   several accounts fold into one: "and 2 others".
 * - A run of records of one type by one account, written within a few days
 *   of each other, folds into one (for measurements, one metric and unit).
 * - Activity claims, collections, receipts, badge awards and boards each keep
 *   a place of their own, however many come together.
 *
 * What is new is what came after the account last opened its notifications.
 */
import {type AtRecord, parseAtUri} from '#/lib/at'
import {POINTER_TYPES} from '#/lib/relations'

const MEASUREMENT = 'org.hypercerts.context.measurement'
/** Records that each deserve their own place, however many come together. */
const ALONE = new Set(['org.hypercerts.claim.activity', 'org.hypercerts.collection', 'org.hypercerts.funding.receipt', 'app.certified.badge.award', 'org.hyperboards.board'])
/** How close in time records must be to fold into one notification. */
export const WINDOW = 6 * 86_400_000

export type Note = {record: AtRecord; target: string}
export type NoteGroup<T extends Note = Note> = {key: string; at: string; notes: T[]}

const at = (r: AtRecord) => String(r.value.createdAt ?? '')
const time = (iso: string) => Date.parse(iso) || 0

/** Which records of one account form a run: one type, and one metric and unit for measurements. */
export function runKey(r: AtRecord): string {
  const {repo, collection} = parseAtUri(r.uri)
  const extra = collection === MEASUREMENT ? `${r.value.metric}|${r.value.unit}` : ''
  return `${repo}|${collection}|${extra}`
}

export const isPointer = (r: AtRecord) => POINTER_TYPES.has(r.value.$type)

/** Notifications grouped, newest first. */
export function groupNotifications<T extends Note>(notes: T[], window = WINDOW): NoteGroup<T>[] {
  const sorted = [...notes].sort((x, y) => at(y.record).localeCompare(at(x.record)) || x.record.uri.localeCompare(y.record.uri))
  const out: NoteGroup<T>[] = []
  const pointers = new Map<string, NoteGroup<T>>()
  for (const n of sorted) {
    const type = n.record.value.$type
    if (isPointer(n.record)) {
      const key = `${type}|${n.target}`
      const group = pointers.get(key)
      if (group && time(group.at) - time(at(n.record)) <= window) {
        group.notes.push(n)
        continue
      }
      const fresh = {key: n.record.uri, at: at(n.record), notes: [n]}
      pointers.set(key, fresh)
      out.push(fresh)
      continue
    }
    const last = out[out.length - 1]
    const lead = last?.notes[0]
    if (
      last &&
      lead &&
      !isPointer(lead.record) &&
      !ALONE.has(type) &&
      runKey(lead.record) === runKey(n.record) &&
      time(at(last.notes[last.notes.length - 1].record)) - time(at(n.record)) <= window
    ) {
      last.notes.push(n)
      continue
    }
    out.push({key: n.record.uri, at: at(n.record), notes: [n]})
  }
  return out
}

/** Notifications written after the account last opened them: all of them, if it never has. */
export const unseen = <T extends Note>(notes: T[], seenAt?: string) => notes.filter(n => !seenAt || at(n.record) > seenAt)
