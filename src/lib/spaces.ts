/**
 * atproto Spaces, as the app uses them for chat (docs/PRINCIPLES.md, 5 and
 * 6). A space is a boundary around some records and the accounts that can
 * read them, named by its authority (the account that grants access), its
 * space type (a lexicon of type "space") and its key. Each member writes to
 * its own repo in the space. Records in a space never join the public repos
 * or their index: only the space's members read them. Space data is not
 * encrypted: it is access control, so the members' PDS hosts can read it.
 *
 * URIs follow the Spaces guide: `at:space/{authority}/{type}/{key}` for a
 * space, and `at:space/{authority}/{type}/{key}/{author}/{collection}/{rkey}`
 * for a record in it. Pure, with tests.
 */
import {tid} from '#/lib/at'

/** The space type of a conversation, and the type of its messages (lexicons/README.md). */
export const CHAT = 'com.example.chat'
export const MESSAGE = 'com.example.chat.message'

export type SpaceRecord = {uri: string; cid: string; value: {$type: string; createdAt?: string; [k: string]: any}}
export type SpaceInfo = {uri: string; authority: string; type: string; key: string; policy: string; members: string[]; createdAt: string}
export type Space = SpaceInfo & {records: SpaceRecord[]}

/** The spaces and space records the signed-in account wrote on this device; `null` marks a deleted record. */
export type SpaceWrites = {spaces: Record<string, SpaceInfo>; records: Record<string, SpaceRecord | null>}
export const NO_SPACE_WRITES: SpaceWrites = {spaces: {}, records: {}}

export const isSpaceUri = (v: unknown): v is string => typeof v === 'string' && v.startsWith('at:space/')
export const spaceUri = (authority: string, type: string, key: string) => `at:space/${authority}/${type}/${key}`

export type SpaceUriParts = {authority: string; type: string; key: string; space: string; author?: string; collection?: string; rkey?: string}

/** The parts of a space or space-record URI, or undefined if it is not one. */
export function parseSpaceUri(uri: string): SpaceUriParts | undefined {
  if (!isSpaceUri(uri)) return undefined
  const parts = uri.slice('at:space/'.length).split('/')
  if (parts.length !== 3 && parts.length !== 6) return undefined
  const [authority, type, key, author, collection, rkey] = parts
  return {authority, type, key, space: spaceUri(authority, type, key), author, collection, rkey}
}

/** The account that wrote a record in a space. */
export const authorOf = (record: SpaceRecord) => parseSpaceUri(record.uri)?.author ?? ''

const at = (r: SpaceRecord) => String(r.value.createdAt ?? '')
const oldestFirst = (x: SpaceRecord, y: SpaceRecord) => at(x).localeCompare(at(y)) || x.uri.localeCompare(y.uri)

/** The demo's spaces with this device's writes on top: new spaces, new records, deletions. */
export function applySpaceWrites(spaces: Space[], writes: SpaceWrites): Space[] {
  const byUri = new Map<string, Space>(spaces.map(s => [s.uri, {...s, records: [...s.records]}]))
  for (const info of Object.values(writes.spaces)) if (!byUri.has(info.uri)) byUri.set(info.uri, {...info, records: []})
  for (const [uri, record] of Object.entries(writes.records)) {
    const parts = parseSpaceUri(uri)
    const space = parts && byUri.get(parts.space)
    if (!space) continue
    space.records = space.records.filter(r => r.uri !== uri)
    if (record) space.records.push(record)
  }
  for (const s of byUri.values()) s.records.sort(oldestFirst)
  return [...byUri.values()]
}

/** Puts the given records back as a checkpoint had them: undo. */
export function revertSpaceWrites(current: SpaceWrites, checkpoint: SpaceWrites, uris: string[]): SpaceWrites {
  const records = {...current.records}
  for (const uri of uris) {
    if (uri in checkpoint.records) records[uri] = checkpoint.records[uri]
    else delete records[uri]
  }
  return {...current, records}
}

export const isMember = (space: SpaceInfo, did: string) => space.members.includes(did)
export const othersIn = (space: SpaceInfo, did: string) => space.members.filter(m => m !== did)
export const messagesOf = (space: Space) => space.records.filter(r => r.value.$type === MESSAGE)
export const lastMessage = (space: Space): SpaceRecord | undefined => messagesOf(space).at(-1)
/** When anything last happened in a space: its newest message, or its creation. */
export const lastActivity = (space: Space) => (lastMessage(space) ? at(lastMessage(space)!) : space.createdAt)

/**
 * The conversations an account can read: chat spaces it is a member of, the
 * most recently active first. Spaces it is not a member of are never
 * returned, whatever else is known about them.
 */
export function conversationsOf(did: string, spaces: Space[]): Space[] {
  return spaces.filter(s => s.type === CHAT && isMember(s, did)).sort((x, y) => lastActivity(y).localeCompare(lastActivity(x)) || x.uri.localeCompare(y.uri))
}

/**
 * Messages an account has not read in a conversation: others' messages after
 * the later of its own last message there and when it last opened it.
 */
export function unreadIn(space: Space, did: string, readAt?: string): SpaceRecord[] {
  const messages = messagesOf(space)
  const own = messages.filter(m => authorOf(m) === did).at(-1)
  const since = [own ? at(own) : '', readAt ?? ''].sort().at(-1) ?? ''
  return messages.filter(m => authorOf(m) !== did && at(m) > since)
}

/** The conversation of exactly these two accounts, if there is one. */
export function directWith(spaces: Space[], a: string, b: string): Space | undefined {
  return spaces.find(s => s.type === CHAT && s.members.length === 2 && isMember(s, a) && isMember(s, b))
}

/** A new conversation, with `authority` (who grants access) among its members. */
export function newConversation(authority: string, members: string[], now = new Date()): SpaceInfo {
  const key = tid(now.getTime())
  return {
    uri: spaceUri(authority, CHAT, key),
    authority,
    type: CHAT,
    key,
    policy: 'memberspace',
    members: [authority, ...members.filter(m => m !== authority)],
    createdAt: now.toISOString(),
  }
}

/** A conversation's route: /messages/{authority}/{key}. */
export const conversationHref = (space: SpaceInfo) => `/messages/${space.authority}/${space.key}`

export type Run = {author: string; day: string; messages: SpaceRecord[]}

/**
 * Messages as a conversation shows them: runs of one author's messages
 * written within a few minutes of each other on one day, oldest first.
 */
export function runsOf(messages: SpaceRecord[], gap = 10 * 60_000): Run[] {
  const runs: Run[] = []
  for (const m of [...messages].sort(oldestFirst)) {
    const author = authorOf(m)
    const day = at(m).slice(0, 10)
    const last = runs[runs.length - 1]
    const prev = last?.messages[last.messages.length - 1]
    if (last && last.author === author && last.day === day && prev && Date.parse(at(m)) - Date.parse(at(prev)) <= gap) last.messages.push(m)
    else runs.push({author, day, messages: [m]})
  }
  return runs
}
