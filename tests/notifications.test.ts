import {describe, expect, it} from 'vitest'

import pds from '../src/demo/pds.json'
import records from '../src/demo/records.json'
import {type AtRecord} from '#/lib/at'
import {groupNotifications, type Note, runKey, unseen} from '#/lib/notifications'
import {buildIndex} from '#/lib/repo'

const note = (who: string, type: string, day: number, target = 'at://me/x/1', extra: Record<string, unknown> = {}): Note => ({
  record: {uri: `at://${who}/${type}/${type.length}${day}`, cid: 'c', value: {$type: type, createdAt: `2026-03-${String(day).padStart(2, '0')}T00:00:00Z`, ...extra}},
  target,
})
const LIKE = 'app.certified.feed.like'
const MEASUREMENT = 'org.hypercerts.context.measurement'
const CLAIM = 'org.hypercerts.claim.activity'

describe('notification groups', () => {
  it('fold likes of one record by several accounts, within the window, even with others between', () => {
    const groups = groupNotifications([note('did:a', LIKE, 20), note('did:x', MEASUREMENT, 19, 'at://me/x/2'), note('did:b', LIKE, 19), note('did:c', LIKE, 2)])
    expect(groups.map(g => g.notes.length)).toEqual([2, 1, 1])
  })

  it('fold a run of one account’s records of one kind, but never activity claims', () => {
    const m = (day: number, metric = 'm') => note('did:a', MEASUREMENT, day, 'at://me/x/1', {metric, unit: 'u'})
    expect(groupNotifications([m(3), m(2), m(1)]).length).toBe(1)
    expect(groupNotifications([m(3), m(2, 'n')]).length).toBe(2)
    expect(groupNotifications([note('did:a', CLAIM, 3), note('did:a', CLAIM, 2)]).length).toBe(2)
  })

  it('key a measurement by its metric and unit, other records by type', () => {
    expect(runKey(note('did:a', MEASUREMENT, 1, 'x', {metric: 'm', unit: 'u'}).record)).not.toBe(runKey(note('did:a', MEASUREMENT, 1, 'x', {metric: 'n', unit: 'u'}).record))
  })

  it('come newest first', () => {
    const groups = groupNotifications([note('did:a', CLAIM, 1), note('did:b', CLAIM, 9), note('did:c', CLAIM, 5)])
    expect(groups.map(g => g.at)).toEqual([...groups.map(g => g.at)].sort().reverse())
  })
})

describe('what is new', () => {
  it('is what came after the account last looked, or everything if it never has', () => {
    const notes = [note('did:a', CLAIM, 10), note('did:b', CLAIM, 2)]
    expect(unseen(notes, '2026-03-05T00:00:00Z').length).toBe(1)
    expect(unseen(notes).length).toBe(2)
  })

  it('counts five new notifications for the signed-in demo account', () => {
    const viewer = (pds.accounts as string[])[0]
    const all = records as AtRecord[]
    const index = buildIndex(all)
    const mine = new Set((index.byRepo.get(viewer) ?? []).map(r => r.uri))
    const seen = new Set<string>()
    const inbound: Note[] = []
    for (const target of [...mine, viewer])
      for (const b of index.inbound.get(target) ?? [])
        if (!b.record.uri.startsWith(`at://${viewer}/`) && !seen.has(b.record.uri)) {
          seen.add(b.record.uri)
          inbound.push({record: b.record, target})
        }
    expect(unseen(inbound, (pds as {seen: Record<string, string>}).seen[viewer]).length).toBe(5)
  })
})
