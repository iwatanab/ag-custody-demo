import {describe, expect, it} from 'vitest'

import {propertyName, recordTypes, SECTIONS, spaceRecordTypes, TYPE_NAMES, TYPE_ORDER, typeName} from '#/lexicon'

describe('record type names', () => {
  const nsids = recordTypes.map(t => t.nsid).filter(n => !n.startsWith('pub.leaflet.'))

  it('name every record type the lexicons define, and nothing else', () => {
    expect(Object.keys(TYPE_NAMES).sort()).toEqual([...nsids, ...spaceRecordTypes].sort())
  })

  it('keep records that live only in spaces out of the types a repo record can be', () => {
    expect([...spaceRecordTypes]).toEqual(['com.example.chat.message'])
    for (const t of spaceRecordTypes) expect(TYPE_ORDER).not.toContain(t)
  })

  it('place every record type in exactly one documented section', () => {
    expect(TYPE_ORDER.slice().sort()).toEqual(nsids.sort())
    expect(new Set(TYPE_ORDER).size).toBe(TYPE_ORDER.length)
  })

  it('use the documentation section headings', () => {
    expect(SECTIONS.map(s => s.title)).toEqual([
      'Work and contributors',
      'Grouping and classification',
      'Evidence, assessment, and funding',
      'Hyperboards',
      'Accounts and places',
      'Recognition',
      'Social records and links',
    ])
  })

  it('match the documented display names', () => {
    expect(typeName('org.hypercerts.claim.activity')).toBe('Activity claim')
    expect(typeName('org.hypercerts.funding.receipt', 2)).toBe('Funding receipts')
    expect(typeName('org.hypercerts.vocab.tag')).toBe('Vocabulary tag')
    expect(typeName('app.certified.link.evm')).toBe('EVM link')
    expect(typeName('org.hyperboards.board')).toBe('Board')
  })

  it('keep each singular name built from the NSID or the documentation', () => {
    for (const [nsid, name] of Object.entries(TYPE_NAMES)) {
      const last = nsid.split('.').pop()!
      const words = propertyName(last).toLowerCase()
      const singular = name.singular.toLowerCase()
      // The singular either is the NSID's last segment in words, or adds the documented word "claim" or the segment before it.
      const ok =
        singular === words ||
        singular.endsWith(words) ||
        singular.startsWith(words) ||
        singular === `${nsid.split('.').slice(-2, -1)[0]} ${words}`.toLowerCase()
      expect(ok, `${nsid} → ${name.singular}`).toBe(true)
    }
  })
})

describe('propertyName', () => {
  it('keeps the property name, in sentence case', () => {
    expect(propertyName('shortDescription')).toBe('Short description')
    expect(propertyName('startDate')).toBe('Start date')
    expect(propertyName('contributionWeight')).toBe('Contribution weight')
    expect(propertyName('title')).toBe('Title')
  })

  it('keeps acronyms upright', () => {
    expect(propertyName('methodURI')).toBe('Method URI')
    expect(propertyName('evidenceURI')).toBe('Evidence URI')
    expect(propertyName('lpVersion')).toBe('LP version')
    expect(propertyName('srs')).toBe('SRS')
    expect(propertyName('cid')).toBe('CID')
    expect(propertyName('hoverIframeUrl')).toBe('Hover iframe URL')
  })
})

import {placeOf} from '#/lib/nav'

describe('navigation', () => {
  const viewer = 'did:plc:viewer'
  it('puts each page in exactly one place', () => {
    expect(placeOf('/', viewer)).toBe('home')
    expect(placeOf('/notifications', viewer)).toBe('notifications')
    expect(placeOf('/notifications?tab=answer', viewer)).toBe('notifications')
    expect(placeOf('/messages', viewer)).toBe('chat')
    expect(placeOf('/messages/new?to=did:plc:other', viewer)).toBe('chat')
    expect(placeOf('/messages/did:plc:other/3abc', viewer)).toBe('chat')
    expect(placeOf('/messageboard', viewer)).toBeUndefined()
    expect(placeOf('/at/did:plc:other/org.hypercerts.claim.activity/3abc', viewer)).toBeUndefined()
    expect(placeOf(`/at/${viewer}/org.hypercerts.claim.activity/3abc`, viewer)).toBe('profile')
    expect(placeOf('/search', viewer)).toBe('explore')
    expect(placeOf('/search?q=a', viewer)).toBe('explore')
    expect(placeOf('/timeline', viewer)).toBe('explore')
    expect(placeOf('/locations', viewer)).toBe('explore')
    expect(placeOf('/measurements', viewer)).toBe('explore')
    expect(placeOf('/collections', viewer)).toBe('explore')
    expect(placeOf('/at/did:plc:other/org.hypercerts.collection/3abc', viewer)).toBe('explore')
    expect(placeOf(`/at/${viewer}`, viewer)).toBe('profile')
    expect(placeOf(`/at/${viewer}/org.hypercerts.context.measurement/3abc`, viewer)).toBe('profile')
    expect(placeOf('/at/did:plc:other/app.certified.location/3abc', viewer)).toBe('explore')
    expect(placeOf(`/at/${viewer}/org.hypercerts.claim.rights/3abc`, viewer)).toBe('profile')
    expect(placeOf('/at/did:plc:other', viewer)).toBeUndefined()
    expect(placeOf('/at/did:plc:other/org.hypercerts.context.evaluation/3abc', viewer)).toBeUndefined()
    expect(placeOf(`/at/${viewer}x`, viewer)).toBeUndefined()
    expect(placeOf('/searching', viewer)).toBeUndefined()
    expect(placeOf('/new', viewer)).toBeUndefined()
  })

})
