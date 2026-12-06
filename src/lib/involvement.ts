/**
 * The work an account is part of, and how (docs/PRINCIPLES.md, 4, 7 and 9).
 *
 * Every account gets the same answer to the same question: which activity
 * claims, collections and other records it wrote, contributed to, wrote
 * about, is named in, gathered, funded or follows, each with what was last written about
 * it. A funder, an evaluator, a contributor and whoever did the work differ
 * only in which ties their records make. Ties come from the lexicons' own
 * relations (src/lib/relations.ts), never from a role. Pure, with tests.
 */
import {type AtRecord, isAtUri, isDid, parseAtUri} from '#/lib/at'
import {ACTIVITY, ANSWER_TYPES, COLLECTION, CONTRIBUTOR_INFO, aboutTargets, namesAccount, POINTER_TYPES, relationOf} from '#/lib/relations'
import {newest} from '#/lib/repo'

/** How an account is tied to a piece of work, in the order a list names them. */
export type Tie = 'wrote' | 'contributed' | 'about' | 'named' | 'gathered' | 'funded' | 'following'
export const TIES: Tie[] = ['wrote', 'contributed', 'about', 'named', 'gathered', 'funded', 'following']

/** The ties in plain words, for filters and labels. */
export const TIE_LABEL: Record<Tie, string> = {
  wrote: 'Wrote',
  contributed: 'Contributed',
  about: 'Wrote about',
  named: 'Named',
  gathered: 'Gathered',
  funded: 'Funded',
  following: 'Following',
}

export type WorkReader = {
  get: (uri: string) => AtRecord | undefined
  repo: (did: string) => AtRecord[]
  backlinks: (target: string) => {record: AtRecord; path: string}[]
}

export type Work = {
  record: AtRecord
  ties: Tie[]
  /** What others (and its author) wrote about it, name in it or answer: newest first. A collection's include its items'. */
  activity: AtRecord[]
  /** When it last changed: the newest `createdAt` of the record and its activity. */
  at: string
}

const RECEIPT = 'org.hypercerts.funding.receipt'
const BOARD = 'org.hyperboards.board'
const FOLLOW = 'app.certified.graph.follow'
const ENTITY_FOLLOW = 'app.certified.graph.entityFollow'
const REPOST = 'app.certified.feed.repost'
/** Records that are work in themselves, whether or not anyone has written about them yet. */
const WORK_TYPES = new Set([ACTIVITY, COLLECTION])
/** Records that gather others: what is written about them is about everything they hold. */
const GATHERING = new Set([COLLECTION, BOARD])

const created = (r: AtRecord) => String(r.value.createdAt ?? '')

/** Records that are about a record, name it or answer it, one level down. */
function storyOf(uri: string, reader: Pick<WorkReader, 'backlinks'>): AtRecord[] {
  const out: AtRecord[] = []
  for (const b of reader.backlinks(uri)) {
    const rel = relationOf(b.record.value.$type, b.path)
    if (rel === 'about' || rel === 'names' || rel === 'answers') out.push(b.record)
  }
  return out
}

/**
 * A record's story, newest first: what is about it, names it or answers
 * it, and what answers or is about those in turn (an acknowledgement of an
 * evaluation of a claim belongs to the claim's story). A collection that
 * includes the record is part of its story, but what is written about the
 * collection is not: it is about all the collection holds. What only uses or
 * points at a record is not part of it.
 */
export function activityOn(uri: string, reader: Pick<WorkReader, 'backlinks'>): AtRecord[] {
  const out = new Map<string, AtRecord>()
  for (const r of storyOf(uri, reader)) {
    out.set(r.uri, r)
    if (GATHERING.has(r.value.$type)) continue
    for (const x of storyOf(r.uri, reader)) if (x.uri !== uri) out.set(x.uri, x)
  }
  return [...out.values()].sort(newest)
}

/** Every piece of work `did` is tied to, the most recently active first. */
export function workOf(did: string, reader: WorkReader): Work[] {
  const ties = new Map<string, Set<Tie>>()
  const add = (uri: unknown, tie: Tie) => {
    if (!isAtUri(uri)) return
    const r = reader.get(uri)
    if (!r || POINTER_TYPES.has(r.value.$type) || ANSWER_TYPES.has(r.value.$type)) return
    // An account's own records are its work, whatever else it did with them.
    const t: Tie = parseAtUri(uri).repo === did ? 'wrote' : tie
    if (!ties.has(uri)) ties.set(uri, new Set())
    ties.get(uri)!.add(t)
  }

  // What its own records make of it.
  const followed: string[] = []
  for (const r of reader.repo(did)) {
    const type = r.value.$type
    if (type === FOLLOW) {
      if (isDid(r.value.subject)) followed.push(r.value.subject)
      continue
    }
    if (type === ENTITY_FOLLOW) {
      add(r.value.subject?.uri, 'following')
      continue
    }
    if (POINTER_TYPES.has(type) || ANSWER_TYPES.has(type)) continue
    const about = aboutTargets(r)
    if (type === RECEIPT) {
      // A receipt funds what it is for when it names this account as the sender.
      if (namesAccount(r, did, reader)) for (const t of about) add(t, 'funded')
      continue
    }
    if (type === BOARD) {
      for (const t of about) add(t, 'gathered')
      continue
    }
    if (type === COLLECTION) {
      add(r.uri, 'wrote')
      for (const t of about) add(t, 'gathered')
      continue
    }
    if (about.length) {
      for (const t of about) add(t, 'about')
      continue
    }
    // A record about nothing is work if it is a claim or collection, or a subject others have written about
    // (a feature, a location): about it, not merely naming it or about something that names it.
    const subject = reader.backlinks(r.uri).some(x => parseAtUri(x.record.uri).repo !== did && relationOf(x.record.value.$type, x.path) === 'about')
    if (WORK_TYPES.has(type) || subject) add(r.uri, 'wrote')
  }

  // Where others' records name it: among an activity's contributors, as a receipt's sender, or as
  // the measurer or evaluator of a record about the work (written by someone else, so not 'about').
  const named = (r: AtRecord) => {
    if (r.value.$type === ACTIVITY) add(r.uri, 'contributed')
    else if (r.value.$type === RECEIPT) for (const t of aboutTargets(r)) add(t, 'funded')
    else for (const t of aboutTargets(r)) add(t, 'named')
  }
  for (const b of reader.backlinks(did)) {
    const r = b.record
    if (parseAtUri(r.uri).repo === did || relationOf(r.value.$type, b.path) !== 'names') continue
    if (r.value.$type === CONTRIBUTOR_INFO) {
      for (const c of reader.backlinks(r.uri)) if (relationOf(c.record.value.$type, c.path) === 'names') named(c.record)
    } else named(r)
  }

  // What the accounts it follows work on: their claims and collections, the work they write about, and what they repost.
  const isWork = (uri: string) => {
    const r = isAtUri(uri) ? reader.get(uri) : undefined
    return !!r && (WORK_TYPES.has(r.value.$type) || aboutTargets(r).length === 0)
  }
  for (const f of followed) {
    for (const r of reader.repo(f)) {
      const type = r.value.$type
      if (type === REPOST) add(r.value.subject?.uri, 'following')
      if (POINTER_TYPES.has(type) || ANSWER_TYPES.has(type)) continue
      if (WORK_TYPES.has(type)) add(r.uri, 'following')
      if (type !== RECEIPT) for (const t of aboutTargets(r)) if (isWork(t)) add(t, 'following')
    }
  }

  return sortWork(
    [...ties].map(([uri, set]) =>
      workItem(
        reader.get(uri)!,
        TIES.filter(t => set.has(t)),
        reader,
      ),
    ),
  )
}

/** A record as a piece of work: its ties, its story and when it last changed. A collection's story includes its items'. */
export function workItem(record: AtRecord, ties: Tie[], reader: Pick<WorkReader, 'backlinks'>): Work {
  const activity = new Map(activityOn(record.uri, reader).map(x => [x.uri, x]))
  if (record.value.$type === COLLECTION)
    for (const t of aboutTargets(record)) if (isAtUri(t)) for (const x of activityOn(t, reader)) if (x.uri !== record.uri) activity.set(x.uri, x)
  const list = [...activity.values()].sort(newest)
  const at = [created(record), ...list.map(created)].reduce((m, x) => (x > m ? x : m), '')
  return {record, ties, activity: list, at}
}

const sortWork = (work: Work[]) => work.sort((x, y) => y.at.localeCompare(x.at) || x.record.uri.localeCompare(y.record.uri))

/**
 * Every activity claim and collection on the network, the most recently
 * active first, each with `did`'s ties to it: what Explore opens on. Ordered
 * by time alone, never by how much was written (docs/PRINCIPLES.md, 8).
 */
export function networkWork(did: string, reader: WorkReader & {list: (collection: string) => AtRecord[]}): Work[] {
  const mine = new Map(workOf(did, reader).map(w => [w.record.uri, w.ties]))
  return sortWork([...WORK_TYPES].flatMap(type => reader.list(type)).map(r => workItem(r, mine.get(r.uri) ?? [], reader)))
}

/** How many pieces of work carry each tie: the filters a list offers, only those with any. */
export function tieCounts(work: Work[]): {tie: Tie; count: number}[] {
  return TIES.map(tie => ({tie, count: work.filter(w => w.ties.includes(tie)).length})).filter(x => x.count > 0)
}

/**
 * What others wrote about an account and its records, or name it in,
 * grouped by who wrote it, the most recent group first; and what of theirs
 * only uses its records (a tag, a location, a cited measurement), counted
 * apart, since use is not a statement about it.
 */
export function writtenAbout(did: string, reader: WorkReader): {about: {author: string; records: AtRecord[]}[]; uses: AtRecord[]} {
  const about = new Map<string, Map<string, AtRecord>>()
  const uses = new Map<string, AtRecord>()
  const consider = (b: {record: AtRecord; path: string}) => {
    const author = parseAtUri(b.record.uri).repo
    if (author === did) return
    const rel = relationOf(b.record.value.$type, b.path)
    if (rel === 'about' || rel === 'names' || rel === 'answers') {
      if (!about.has(author)) about.set(author, new Map())
      about.get(author)!.set(b.record.uri, b.record)
    } else if (rel === 'uses') uses.set(b.record.uri, b.record)
  }
  for (const r of reader.repo(did)) for (const b of reader.backlinks(r.uri)) consider(b)
  for (const b of reader.backlinks(did)) consider(b)
  for (const [, records] of about) for (const uri of records.keys()) uses.delete(uri)
  const groups = [...about.entries()].map(([author, records]) => ({author, records: [...records.values()].sort(newest)}))
  groups.sort((x, y) => created(y.records[0]).localeCompare(created(x.records[0])) || x.author.localeCompare(y.author))
  return {about: groups, uses: [...uses.values()].sort(newest)}
}
