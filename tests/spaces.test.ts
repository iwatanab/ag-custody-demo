/**
 * Chat in atproto spaces (src/lib/spaces.ts, lexicons/README.md): the demo's
 * spaces are valid, every message is written by a member and validates
 * against its lexicon, shared records resolve, and nothing in a space reaches
 * the public repos. An account sees only the spaces it is a member of.
 */
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {describe, expect, it} from 'vitest'

import history from '../src/demo/history.json'
import records from '../src/demo/records.json'
import pds from '../src/demo/pds.json'
import spaces from '../src/demo/spaces.json'
import {validateRecord} from '#/lexicon/validate'
import {lexiconDoc} from '#/lexicon'
import {
  applySpaceWrites,
  authorOf,
  CHAT,
  conversationsOf,
  directWith,
  isSpaceUri,
  MESSAGE,
  messagesOf,
  newConversation,
  NO_SPACE_WRITES,
  parseSpaceUri,
  revertSpaceWrites,
  runsOf,
  type Space,
  type SpaceRecord,
  spaceUri,
  unreadIn,
} from '#/lib/spaces'

const all = spaces as Space[]
const viewer = (pds.accounts as string[])[0]
const message = (space: Space, author: string, createdAt: string, text = 'a'): SpaceRecord => ({
  uri: `${space.uri}/${author}/${MESSAGE}/${createdAt.replace(/\D/g, '').slice(0, 13)}`,
  cid: 'c',
  value: {$type: MESSAGE, text, createdAt},
})

describe('the chat lexicons', () => {
  it('declare a space type for conversations and the one collection it holds', () => {
    const space = lexiconDoc(CHAT)?.defs.main as any
    expect(space.type).toBe('space')
    expect(space.key).toBe('tid')
    expect(space.collections).toEqual([MESSAGE])
    expect(lexiconDoc(MESSAGE)?.defs.main.type).toBe('record')
  })

  it('validate a message, and refuse one without text', () => {
    expect(validateRecord(MESSAGE, {$type: MESSAGE, text: 'Hello', createdAt: '2026-12-01T00:00:00.000Z'})).toBeNull()
    expect(validateRecord(MESSAGE, {$type: MESSAGE, createdAt: '2026-12-01T00:00:00.000Z'})).not.toBeNull()
  })
})

describe('space URIs', () => {
  it('name a space by authority, type and key, and a record by author, collection and key within it', () => {
    const uri = spaceUri('did:plc:a', CHAT, '3abc')
    expect(uri).toBe('at:space/did:plc:a/com.example.chat/3abc')
    expect(parseSpaceUri(`${uri}/did:plc:b/${MESSAGE}/3def`)).toEqual({
      authority: 'did:plc:a',
      type: CHAT,
      key: '3abc',
      space: uri,
      author: 'did:plc:b',
      collection: MESSAGE,
      rkey: '3def',
    })
    expect(parseSpaceUri('at://did:plc:a/x/y')).toBeUndefined()
    expect(isSpaceUri(uri)).toBe(true)
  })
})

describe('the demo spaces', () => {
  it('hold only messages, each by a member, valid against its lexicon', () => {
    const problems: string[] = []
    for (const s of all) {
      expect(s.members[0]).toBe(s.authority)
      expect(new Set(s.members).size).toBe(s.members.length)
      for (const r of s.records) {
        expect(r.value.$type).toBe(MESSAGE)
        expect(parseSpaceUri(r.uri)?.space).toBe(s.uri)
        if (!s.members.includes(authorOf(r))) problems.push(`${r.uri}: written by a non-member`)
        const invalid = validateRecord(MESSAGE, r.value)
        if (invalid) problems.push(`${r.uri}: ${invalid}`)
      }
    }
    expect(problems).toEqual([])
  })

  it('share public records by strong references that resolve', () => {
    const cids = new Map((records as {uri: string; cid: string}[]).map(r => [r.uri, r.cid]))
    const earlier = new Set((history as {uri: string; cid: string}[]).map(h => `${h.uri} ${h.cid}`))
    const shared = all.flatMap(s => s.records).flatMap(r => (r.value.embed ? [r.value.embed as {uri: string; cid: string}] : []))
    expect(shared.length).toBeGreaterThan(5)
    for (const ref of shared) expect(cids.get(ref.uri) === ref.cid || earlier.has(`${ref.uri} ${ref.cid}`)).toBe(true)
  })

  it('never reach the public repos: no space URI or message text is in a public record', () => {
    const publicData = readFileSync(join(__dirname, '../src/demo/records.json'), 'utf8')
    expect(publicData.includes('at:space/')).toBe(false)
    for (const r of all.flatMap(s => s.records)) expect(publicData.includes(JSON.stringify(String(r.value.text)).slice(1, -1))).toBe(false)
  })
})

describe('an account’s conversations', () => {
  const mine = conversationsOf(viewer, all)

  it('are the chat spaces it is a member of, and no others', () => {
    expect(mine.length).toBe(all.filter(s => s.members.includes(viewer)).length)
    expect(all.some(s => !s.members.includes(viewer))).toBe(true)
    for (const s of mine) expect(s.members).toContain(viewer)
  })

  it('come most recently active first', () => {
    const last = mine.map(s => String(messagesOf(s).at(-1)?.value.createdAt))
    expect(last).toEqual([...last].sort().reverse())
  })

  it('count others’ messages after its own last one, or after it last read, as unread', () => {
    const unread = mine.filter(s => unreadIn(s, viewer).length > 0)
    expect(unread.length).toBe(2)
    for (const s of unread) expect(unreadIn(s, viewer, '2099-01-01T00:00:00.000Z')).toEqual([])
    for (const s of mine) for (const m of unreadIn(s, viewer)) expect(authorOf(m)).not.toBe(viewer)
  })

  it('find the direct conversation with one account', () => {
    const other = mine.find(s => s.members.length === 2)!.members.find(m => m !== viewer)!
    expect(directWith(mine, viewer, other)?.members.sort()).toEqual([viewer, other].sort())
    expect(directWith(mine, viewer, 'did:plc:nobody')).toBeUndefined()
  })
})

describe('writes on this device', () => {
  const space = all[0]
  const author = space.members[0]

  it('add a conversation, add a message, delete one, and undo', () => {
    const fresh = newConversation(viewer, ['did:plc:other', viewer], new Date('2026-12-06T00:00:00.000Z'))
    expect(fresh.members).toEqual([viewer, 'did:plc:other'])
    const sent = message({...fresh, records: []}, viewer, '2026-12-06T00:00:01.000Z')
    const gone = space.records[0].uri
    const writes = {spaces: {[fresh.uri]: fresh}, records: {[sent.uri]: sent, [gone]: null}}
    const after = applySpaceWrites(all, writes)
    expect(after.find(s => s.uri === fresh.uri)?.records.map(r => r.uri)).toEqual([sent.uri])
    expect(after.find(s => s.uri === space.uri)?.records.some(r => r.uri === gone)).toBe(false)
    const undone = revertSpaceWrites(writes, NO_SPACE_WRITES, [gone])
    expect(
      applySpaceWrites(all, undone)
        .find(s => s.uri === space.uri)
        ?.records.some(r => r.uri === gone),
    ).toBe(true)
  })

  it('group messages into runs by author, day and a few minutes', () => {
    const s = {...space, records: []} as Space
    const runs = runsOf([
      message(s, author, '2026-12-01T10:00:00.000Z'),
      message(s, author, '2026-12-01T10:05:00.000Z'),
      message(s, viewer, '2026-12-01T10:06:00.000Z'),
      message(s, viewer, '2026-12-01T11:00:00.000Z'),
      message(s, viewer, '2026-12-02T11:01:00.000Z'),
    ])
    expect(runs.map(r => [r.author === viewer, r.messages.length])).toEqual([
      [false, 2],
      [true, 1],
      [true, 1],
      [true, 1],
    ])
  })
})
