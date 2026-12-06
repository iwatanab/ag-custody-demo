/**
 * What an account can answer, and what waits for its answer
 * (docs/PRINCIPLES.md, 6 and 12). The acknowledgement lexicon names the cases:
 * "a contributor acknowledging inclusion in an activity, an activity owner
 * acknowledging inclusion in a collection, or a record owner acknowledging an
 * evaluation"; a badge award's recipient answers with a badge response. Those
 * cases wait for an answer. Other records about an account's records
 * (measurements, attachments, funding receipts) can be acknowledged, but do
 * not wait. A record that only uses one of yours (a tag, a location, a
 * measurement cited as evidence) asks nothing. Pure, with tests.
 */
import {type AtRecord, isAtUri, isDid, isStrongRef, parseAtUri, type StrongRef} from '#/lib/at'
import {ACKNOWLEDGEMENT, ACTIVITY, BADGE_AWARD, BADGE_RESPONSE, COLLECTION, CONTRIBUTOR_INFO, EVALUATION, isAbout, namesAccount, referencesOf} from '#/lib/relations'
import {type Backlink, newest} from '#/lib/repo'

export type Ask = {kind: 'acknowledgement'; subject: StrongRef; context?: StrongRef} | {kind: 'badge'; award: StrongRef}

export type AnswerReader = {
  get: (uri: string) => AtRecord | undefined
  repo: (did: string) => AtRecord[]
}

/** Record types an account may acknowledge when they are about its records. */
const ACKNOWLEDGEABLE_ABOUT = new Set([EVALUATION, 'org.hypercerts.context.attachment', 'org.hypercerts.context.measurement', 'org.hypercerts.funding.receipt'])

/** The cases that wait for an answer. */
export const AWAITED = new Set([EVALUATION, COLLECTION, ACTIVITY, BADGE_AWARD])

/** What `did` can answer to a record someone else wrote, if anything. */
export function askFor(record: AtRecord, did: string, reader: AnswerReader): Ask | undefined {
  const {repo, collection} = parseAtUri(record.uri)
  if (repo === did) return undefined
  const ref = {uri: record.uri, cid: record.cid}
  if (collection === BADGE_AWARD) return isAbout(record, did) ? {kind: 'badge', award: ref} : undefined
  if (collection === COLLECTION) {
    const item = (record.value.items ?? []).map((i: {itemIdentifier?: unknown}) => i?.itemIdentifier).find((r: unknown) => isStrongRef(r) && parseAtUri(r.uri).repo === did) as
      StrongRef | undefined
    return item ? {kind: 'acknowledgement', subject: {uri: item.uri, cid: item.cid}, context: ref} : undefined
  }
  if (collection === ACTIVITY) return namesAccount(record, did, reader) ? {kind: 'acknowledgement', subject: ref} : undefined
  if (ACKNOWLEDGEABLE_ABOUT.has(collection)) return isAbout(record, did) ? {kind: 'acknowledgement', subject: ref} : undefined
  return undefined
}

/** The answer `did` has given to an ask, if any. */
export function answerFor(ask: Ask, did: string, reader: AnswerReader): AtRecord | undefined {
  const own = reader.repo(did)
  if (ask.kind === 'badge') return own.find(r => r.value.$type === BADGE_RESPONSE && r.value.badgeAward?.uri === ask.award.uri)
  return own.find(r => r.value.$type === ACKNOWLEDGEMENT && r.value.subject?.uri === ask.subject.uri && (ask.context ? r.value.context?.uri === ask.context.uri : !r.value.context))
}

/** Whether a record is one the lexicons expect `did` to answer. */
export const waitsFor = (record: AtRecord, did: string, reader: AnswerReader) => AWAITED.has(record.value.$type) && !!askFor(record, did, reader)

/** Records that wait for `did`'s answer and have none, from `candidates` (records others wrote that refer to its records or DID). */
export function waitingFor(did: string, candidates: AtRecord[], reader: AnswerReader): AtRecord[] {
  return candidates.filter(r => {
    if (!AWAITED.has(r.value.$type)) return false
    const ask = askFor(r, did, reader)
    return !!ask && !answerFor(ask, did, reader)
  })
}

/** An account a record waits on, and its answer if it has given one. */
export type Standing = {did: string; answer?: AtRecord}

/**
 * The accounts a record waits on (the owners of what it is about, and the
 * accounts it names), each with its answer, in the order the record names
 * them. Contributors named only by a web address are not on the network and
 * cannot answer, so they are not among them.
 */
export function standingOf(record: AtRecord, reader: AnswerReader): Standing[] {
  if (!AWAITED.has(record.value.$type)) return []
  const {repo} = parseAtUri(record.uri)
  const dids: string[] = []
  const add = (did: string) => {
    if (isDid(did) && did !== repo && !dids.includes(did)) dids.push(did)
  }
  for (const r of referencesOf(record)) {
    if (r.relation === 'about') add(isAtUri(r.target) ? parseAtUri(r.target).repo : r.target)
    if (r.relation === 'names') {
      if (isDid(r.target)) add(r.target)
      else if (isAtUri(r.target)) {
        const info = reader.get(r.target)
        if (info?.value.$type === CONTRIBUTOR_INFO && typeof info.value.identifier === 'string') add(info.value.identifier)
      }
    }
  }
  return dids.flatMap(did => {
    const ask = askFor(record, did, reader)
    return ask ? [{did, answer: answerFor(ask, did, reader)}] : []
  })
}

/** A record another account wrote that refers to an account: which of the account's records it refers to (or its DID), and through which property. */
export type Inbound = Backlink & {target: string}

/** What reads inbound records: an account's repo, and what references a target. */
export type InboundReader = AnswerReader & {backlinks: (target: string) => Backlink[]}

/**
 * Records other accounts wrote that refer to `did` or to its records, by any
 * relation, newest first: including records that name it through someone
 * else's contributor information record. Each once, at the most telling
 * target: one of the account's records before the account itself. This is
 * the store's `inbound()` for the signed-in account, and what every account's
 * inbox and notifications are built from.
 */
export function inboundTo(did: string, reader: InboundReader): Inbound[] {
  const seen = new Set<string>()
  const out: Inbound[] = []
  const add = (b: Backlink, target: string) => {
    if (parseAtUri(b.record.uri).repo === did || seen.has(b.record.uri)) return
    seen.add(b.record.uri)
    out.push({...b, target})
  }
  for (const target of [...reader.repo(did).map(r => r.uri), did]) for (const b of reader.backlinks(target)) add(b, target)
  for (const b of reader.backlinks(did)) if (b.record.value.$type === CONTRIBUTOR_INFO) for (const c of reader.backlinks(b.record.uri)) add(c, did)
  return out.sort((x, y) => newest(x.record, y.record))
}

/** The records of `inboundTo`. */
export const referringTo = (did: string, reader: InboundReader): AtRecord[] => inboundTo(did, reader).map(n => n.record)

/** Records that each ask on their own, however many one account writes. */
const ASKS_ALONE = new Set([ACTIVITY, COLLECTION, BADGE_AWARD])

export type InboxGroup<T> = {key: string; at: string; items: T[]}

/**
 * What waits for an answer, grouped as an inbox groups it (docs/PRINCIPLES.md,
 * 12): one account's records of one type together (its evaluations of your
 * records, say), so they are read side by side and can be answered at once;
 * each activity claim that names you, collection that gathers yours and badge
 * award on its own, since each is a different thing to agree to. The group
 * with the newest record first; newest first within a group.
 */
export function inboxGroups<T extends {record: AtRecord}>(items: T[]): InboxGroup<T>[] {
  const at = (x: T) => String(x.record.value.createdAt ?? '')
  const groups = new Map<string, T[]>()
  for (const x of [...items].sort((p, q) => at(q).localeCompare(at(p)))) {
    const type = x.record.value.$type
    const key = ASKS_ALONE.has(type) ? x.record.uri : `${parseAtUri(x.record.uri).repo}|${type}`
    groups.set(key, [...(groups.get(key) ?? []), x])
  }
  return [...groups].map(([key, list]) => ({key, at: at(list[0]), items: list}))
}
