import {describe, expect, it} from 'vitest'

import {fieldName, recordTypes, SECTIONS, TYPE_NAMES, TYPE_ORDER, typeName} from '#/lexicon'

describe('record type names', () => {
  const nsids = recordTypes.map(t => t.nsid).filter(n => !n.startsWith('pub.leaflet.'))

  it('name every record type the lexicons define, and nothing else', () => {
    expect(Object.keys(TYPE_NAMES).sort()).toEqual(nsids.sort())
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
      const words = fieldName(last).toLowerCase()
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

describe('fieldName', () => {
  it('keeps the property name, in sentence case', () => {
    expect(fieldName('shortDescription')).toBe('Short description')
    expect(fieldName('startDate')).toBe('Start date')
    expect(fieldName('contributionWeight')).toBe('Contribution weight')
    expect(fieldName('title')).toBe('Title')
  })

  it('keeps acronyms upright', () => {
    expect(fieldName('methodURI')).toBe('Method URI')
    expect(fieldName('evidenceURI')).toBe('Evidence URI')
    expect(fieldName('lpVersion')).toBe('LP version')
    expect(fieldName('srs')).toBe('SRS')
    expect(fieldName('cid')).toBe('CID')
    expect(fieldName('hoverIframeUrl')).toBe('Hover iframe URL')
  })
})

import {placeOf} from '#/lib/nav'

describe('navigation', () => {
  const viewer = 'did:plc:viewer'
  it('puts each page in exactly one place', () => {
    expect(placeOf('/', viewer)).toBe('activity')
    expect(placeOf('/at/did:plc:other/org.hypercerts.claim.activity/3abc', viewer)).toBe('activity')
    expect(placeOf(`/at/${viewer}/org.hypercerts.claim.activity/3abc`, viewer)).toBe('activity')
    expect(placeOf('/at/did:plc:other/org.hypercerts.collection/3abc', viewer)).toBe('collections')
    expect(placeOf('/at/did:plc:other', viewer)).toBe('accounts')
    expect(placeOf('/at/did:plc:other/org.hypercerts.context.evaluation/3abc', viewer)).toBe('accounts')
    expect(placeOf(`/at/${viewer}`, viewer)).toBe('profile')
    expect(placeOf(`/at/${viewer}x`, viewer)).toBe('accounts')
    expect(placeOf('/new', viewer)).toBeUndefined()
  })
})
