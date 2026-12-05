import {describe, expect, it} from 'vitest'

import records from '../src/demo/records.json'
import pds from '../src/demo/pds.json'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {feedOf, groupKey, groupNotes, GROUP_WINDOW, answered, type Note} from '#/lib/feed'
import {buildIndex} from '#/lib/repo'

const all = records as AtRecord[]
const index = buildIndex(all)
const viewer = (pds.accounts as string[])[0]
const reader = {
  viewer,
  records: all,
  get: (uri: string) => index.byUri.get(uri),
  repo: (did: string) => index.byRepo.get(did) ?? [],
}
const flat = (items: ReturnType<typeof feedOf>) => items.flatMap(i => (i.kind === 'group' ? i.records : [i.record]))

describe('timeline', () => {
  const items = feedOf(reader)
  it('is newest first, each record once', () => {
    const dates = items.map(i => i.at)
    expect(dates).toEqual(dates.slice().sort().reverse())
    const uris = items.flatMap(i => (i.kind === 'group' ? i.records.map(r => r.uri) : i.kind === 'repost' ? [i.repost.uri] : [i.record.uri]))
    expect(new Set(uris).size).toBe(uris.length)
  })
  it('leaves out likes, follows and profiles, and shows reposts with what they repost', () => {
    const types = new Set(flat(items.filter(i => i.kind !== 'repost')).map(r => r.value.$type))
    for (const t of ['app.certified.feed.like', 'app.certified.graph.follow', 'app.certified.actor.profile', 'app.certified.feed.repost']) expect(types.has(t)).toBe(false)
    const repost = items.find(i => i.kind === 'repost')
    expect(repost && repost.kind === 'repost' && repost.record.uri).toBe(repost && repost.kind === 'repost' && repost.repost.value.subject.uri)
  })
  it('shows an answer under what it answers, not on its own', () => {
    const answers = flat(items).filter(r => answered(r))
    for (const a of answers) expect(flat(items).some(r => r.uri === answered(a))).toBe(false)
  })
  it('groups runs of one type by one account, within the window', () => {
    const groups = items.filter(i => i.kind === 'group')
    expect(groups.length).toBeGreaterThan(3)
    for (const g of groups) {
      if (g.kind !== 'group') continue
      expect(new Set(g.records.map(groupKey)).size).toBe(1)
      const span = Date.parse(g.records[0].value.createdAt) - Date.parse(g.records[g.records.length - 1].value.createdAt)
      expect(span).toBeLessThanOrEqual(GROUP_WINDOW)
    }
    // Activity claims are never folded together.
    expect(groups.some(g => g.kind === 'group' && g.records[0].value.$type === 'org.hypercerts.claim.activity')).toBe(false)
  })
  it('drops the records of an account once it is unfollowed, unless they are about yours', () => {
    const someone = items.map(i => (i.kind === 'group' ? i.records[0] : i.record)).map(r => parseAtUri(r.uri).repo).find(r => r !== viewer)!
    const unfollowed = {...reader, repo: (did: string) => reader.repo(did).filter(r => !(did === viewer && r.value.$type === 'app.certified.graph.follow' && r.value.subject === someone))}
    const theirs = flat(feedOf(unfollowed)).filter(r => parseAtUri(r.uri).repo === someone)
    const mine = new Set(reader.repo(viewer).map(r => r.uri))
    for (const r of theirs) expect(JSON.stringify(r.value).includes(viewer) || [...mine].some(u => JSON.stringify(r.value).includes(u))).toBe(true)
  })
})

describe('notification groups', () => {
  const like = (who: string, day: number): Note => ({
    record: {uri: `at://${who}/app.certified.feed.like/${day}`, cid: 'c', value: {$type: 'app.certified.feed.like', subject: {uri: 'at://me/x/1', cid: 'c'}, createdAt: `2026-03-${String(day).padStart(2, '0')}T00:00:00Z`}},
    target: 'at://me/x/1',
  })
  it('folds likes of one record by several accounts, within the window', () => {
    const groups = groupNotes([like('did:a', 20), like('did:b', 19), like('did:c', 2)])
    expect(groups.map(g => g.notes.length)).toEqual([2, 1])
  })
  it('folds a run of one type by one account, but never activity claims', () => {
    const m = (i: number, type = 'org.hypercerts.context.measurement'): Note => ({
      record: {uri: `at://did:a/${type}/${i}`, cid: 'c', value: {$type: type, metric: 'm', unit: 'u', createdAt: `2026-03-10T0${i}:00:00Z`}},
      target: 'at://me/x/1',
    })
    expect(groupNotes([m(3), m(2), m(1)]).length).toBe(1)
    expect(groupNotes([m(3, 'org.hypercerts.claim.activity'), m(2, 'org.hypercerts.claim.activity')]).length).toBe(2)
  })
})
