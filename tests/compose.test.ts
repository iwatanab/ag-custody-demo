import {describe, expect, it} from 'vitest'

import {errorPath, finishValue, fromDatetime, refTargets, slotFor, startValue, toDatetime, typesAbout} from '#/lib/compose'
import {propertyOf} from '#/lexicon'

const claim = 'at://did:plc:aaaa/org.hypercerts.claim.activity/3abc'
const location = 'at://did:plc:aaaa/app.certified.location/3abc'
const award = 'at://did:plc:bbbb/app.certified.badge.award/3abc'

describe('record editor helpers', () => {
  it('reads a reference target from the lexicon description', () => {
    expect(refTargets(propertyOf('app.certified.badge.award', 'badge'))).toEqual(['app.certified.badge.definition'])
    expect(refTargets(propertyOf('org.hypercerts.context.measurement', 'locations'))).toEqual(['app.certified.location'])
    expect(refTargets(propertyOf('org.hypercerts.context.evaluation', 'subject'))).toEqual([])
  })

  it('finds the property a record can be about', () => {
    expect(slotFor('org.hypercerts.context.evaluation', claim)?.property).toBe('subject')
    expect(slotFor('org.hypercerts.context.attachment', claim)?.property).toBe('subjects')
    expect(slotFor('app.certified.badge.response', award)?.property).toBe('badgeAward')
    expect(slotFor('org.hypercerts.context.measurement', location)?.property).toBe('locations')
    expect(slotFor('app.certified.graph.follow', 'did:plc:bbbb')?.property).toBe('subject')
    expect(slotFor('app.certified.badge.response', claim)).toBeUndefined()
  })

  it('lists the types that can be written about a record', () => {
    const types = typesAbout(claim).map(t => t.nsid)
    expect(types).toContain('org.hypercerts.context.evaluation')
    expect(types).toContain('org.hypercerts.context.acknowledgement')
    expect(types).toContain('app.certified.feed.like')
    expect(types).not.toContain('app.certified.badge.response')
    expect(typesAbout(award).map(t => t.nsid)).toContain('app.certified.badge.response')
  })

  it('starts a record that points at its subject', () => {
    expect(startValue('org.hypercerts.context.attachment', {target: claim, cid: 'bafy'})).toEqual({
      subjects: [{uri: claim, cid: 'bafy'}],
    })
    expect(startValue('app.certified.badge.award', {target: claim, cid: 'bafy'})).toEqual({
      subject: {$type: 'com.atproto.repo.strongRef', uri: claim, cid: 'bafy'},
    })
    expect(startValue('app.certified.graph.follow', {target: 'did:plc:bbbb'})).toEqual({subject: 'did:plc:bbbb'})
  })

  it('sets $type and createdAt when finishing', () => {
    const v = finishValue('app.certified.feed.like', {subject: {uri: claim, cid: 'x'}}, new Date('2026-01-02T03:04:05.000Z'))
    expect(v).toEqual({$type: 'app.certified.feed.like', subject: {uri: claim, cid: 'x'}, createdAt: '2026-01-02T03:04:05.000Z'})
    expect(finishValue('app.certified.feed.like', {createdAt: '2025-01-01T00:00:00.000Z'}).createdAt).toBe('2025-01-01T00:00:00.000Z')
  })

  it('turns a validation message into a property path', () => {
    expect(errorPath('Record/rightsType must not be longer than 10 characters')).toEqual(['rightsType'])
    expect(errorPath('Record/contributors/0/contributionWeight must be a string')).toEqual(['contributors', '0', 'contributionWeight'])
    expect(errorPath('Record must have the property "title"')).toEqual(['title'])
    expect(errorPath('Record/score must have the property "max"')).toEqual(['score', 'max'])
  })

  it('reads and writes dates as the lexicon datetime', () => {
    expect(toDatetime('2026-05-01')).toBe('2026-05-01T00:00:00.000Z')
    expect(fromDatetime('2026-05-01T00:00:00.000Z')).toBe('2026-05-01')
    expect(fromDatetime('2026-05-01T07:40:00.000Z')).toBe('2026-05-01T07:40:00.000Z')
  })
})
