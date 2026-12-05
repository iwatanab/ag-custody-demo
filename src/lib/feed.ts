/**
 * The Home timeline and the grouping of notifications. Pure, with tests.
 *
 * The timeline holds the records of the accounts the signed-in account
 * follows and its own, and every record about its records, its account or a
 * record it follows (app.certified.graph.entityFollow), newest first. As in a
 * social app's following feed:
 *
 * - likes and follows are not shown (they are counts and notifications);
 * - a repost shows the reposted record, with who reposted it;
 * - an answer (acknowledgement, badge response) is shown under the record it
 *   answers, when that record is in the timeline too;
 * - a run of records of one type by one account, written within a few days,
 *   is shown as one group (for measurements, one metric and unit).
 */
import {type AtRecord, parseAtUri} from '#/lib/at'
import {mentions} from '#/lib/repo'

const LIKE = 'app.certified.feed.like'
const REPOST = 'app.certified.feed.repost'
const FOLLOW = 'app.certified.graph.follow'
const ENTITY_FOLLOW = 'app.certified.graph.entityFollow'
const ACK = 'org.hypercerts.context.acknowledgement'
const BADGE_RESPONSE = 'app.certified.badge.response'
const MEASUREMENT = 'org.hypercerts.context.measurement'

/** Records about an account itself rather than its work: shown on profiles. */
const IDENTITY = new Set(['app.certified.actor.profile', 'app.certified.actor.organization'])
/** Records that each deserve their own place, however many come together. */
const SOLO = new Set([
  'org.hypercerts.claim.activity',
  'org.hypercerts.collection',
  'org.hypercerts.funding.receipt',
  'app.certified.badge.award',
  'org.hyperboards.board',
])
/** How close in time records must be to join one group. */
export const GROUP_WINDOW = 3 * 86_400_000

export type FeedReader = {
  viewer: string
  records: AtRecord[]
  get: (uri: string) => AtRecord | undefined
  repo: (did: string) => AtRecord[]
}

export type FeedItem =
  | {kind: 'record'; key: string; at: string; record: AtRecord}
  | {kind: 'group'; key: string; at: string; records: AtRecord[]}
  | {kind: 'repost'; key: string; at: string; repost: AtRecord; record: AtRecord}

const at = (r: AtRecord) => String(r.value.createdAt ?? '')
const time = (iso: string) => Date.parse(iso) || 0

/** The record an answer answers: an acknowledgement's subject, a badge response's award. */
export function answered(r: AtRecord): string | undefined {
  if (r.value.$type === ACK) return r.value.subject?.uri
  if (r.value.$type === BADGE_RESPONSE) return r.value.badgeAward?.uri
  return undefined
}
export const isAnswer = (r: AtRecord) => r.value.$type === ACK || r.value.$type === BADGE_RESPONSE

/** Which records of the same account and type form a group: one metric and unit for measurements. */
export function groupKey(r: AtRecord): string {
  const {repo, collection} = parseAtUri(r.uri)
  const extra = collection === MEASUREMENT ? `${r.value.metric}|${r.value.unit}` : ''
  return `${repo}|${collection}|${extra}`
}

export function feedOf(reader: FeedReader): FeedItem[] {
  const own = reader.repo(reader.viewer)
  const follows = new Set(own.filter(r => r.value.$type === FOLLOW).map(r => r.value.subject as string))
  const followedRecords = new Set(own.filter(r => r.value.$type === ENTITY_FOLLOW).map(r => r.value.subject?.uri as string))
  const mine = new Set(own.map(r => r.uri))
  const relevant = (r: AtRecord) => {
    const {repo} = parseAtUri(r.uri)
    if (repo === reader.viewer || follows.has(repo)) return true
    return mentions(r.value).some(m => m.target === reader.viewer || mine.has(m.target) || followedRecords.has(m.target))
  }
  const shown = (r: AtRecord) => !IDENTITY.has(r.value.$type) && ![LIKE, FOLLOW, ENTITY_FOLLOW, REPOST].includes(r.value.$type) && relevant(r)

  const items: FeedItem[] = []
  for (const r of reader.records) {
    if (r.value.$type === REPOST) {
      const target = reader.get(r.value.subject?.uri)
      if (target && relevant(r)) items.push({kind: 'repost', key: r.uri, at: at(r), repost: r, record: target})
      continue
    }
    if (!shown(r)) continue
    const target = answered(r)
    const parent = target ? reader.get(target) : undefined
    if (parent && shown(parent)) continue
    items.push({kind: 'record', key: r.uri, at: at(r), record: r})
  }
  items.sort((x, y) => y.at.localeCompare(x.at))
  return groupRuns(items)
}

const runKey = (r: AtRecord) => {
  const {repo, collection} = parseAtUri(r.uri)
  return `${repo}|${collection}`
}

/**
 * Joins runs of records of one type by one account, within the window, into
 * groups; a run of measurements becomes one group per metric and unit, in the
 * order each first appears.
 */
export function groupRuns(items: FeedItem[]): FeedItem[] {
  const runs: FeedItem[][] = []
  for (const it of items) {
    const run = runs[runs.length - 1]
    const lead = run?.[0]
    if (
      it.kind === 'record' &&
      !SOLO.has(it.record.value.$type) &&
      lead?.kind === 'record' &&
      runKey(lead.record) === runKey(it.record) &&
      time(lead.at) - time(it.at) <= GROUP_WINDOW
    ) {
      run.push(it)
      continue
    }
    runs.push([it])
  }
  const out: FeedItem[] = []
  for (const run of runs) {
    if (run.length === 1) {
      out.push(run[0])
      continue
    }
    const parts = new Map<string, AtRecord[]>()
    for (const it of run) {
      const r = (it as {record: AtRecord}).record
      const k = groupKey(r)
      if (!parts.has(k)) parts.set(k, [])
      parts.get(k)!.push(r)
    }
    for (const records of parts.values())
      out.push(records.length === 1 ? {kind: 'record', key: records[0].uri, at: at(records[0]), record: records[0]} : {kind: 'group', key: records[0].uri, at: at(records[0]), records})
  }
  return out
}

/** A notification: a record by another account and the record or account of yours it points at. */
export type Note = {record: AtRecord; target: string}
export type NoteGroup = {key: string; at: string; notes: Note[]}

const POINTERS = new Set([LIKE, REPOST, FOLLOW, ENTITY_FOLLOW])

/**
 * Notifications as social apps group them: likes, reposts and follows of the
 * same thing by several accounts become one ("and 2 others"), and a run of
 * records of one type by one account becomes one. Input newest first.
 */
export function groupNotes(notes: Note[], window = GROUP_WINDOW * 2): NoteGroup[] {
  const out: NoteGroup[] = []
  for (const n of notes) {
    const type = n.record.value.$type
    const key = POINTERS.has(type) ? `${type}|${n.target}` : groupKey(n.record)
    const last = out[out.length - 1]
    const lead = last?.notes[0]
    const leadKey = lead ? (POINTERS.has(lead.record.value.$type) ? `${lead.record.value.$type}|${lead.target}` : groupKey(lead.record)) : undefined
    if (last && leadKey === key && !SOLO.has(type) && time(at(lead!.record)) - time(at(n.record)) <= window) {
      last.notes.push(n)
      continue
    }
    out.push({key: n.record.uri, at: at(n.record), notes: [n]})
  }
  return out
}
