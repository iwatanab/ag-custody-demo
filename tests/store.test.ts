import {describe, expect, it} from 'vitest'

import records from '../src/demo/records.json'
import {headline} from '#/lib/summary'
import {recordTitle} from '#/lib/title'
import {prune, validateRecord} from '#/lexicon/validate'
import {type AtRecord, parseAtUri} from '#/lib/at'
import {cidForRecord} from '#/lib/cid'
import {buildIndex, mentions} from '#/lib/repo'
import {type Store} from '#/state/store'

const all = records as AtRecord[]
const index = buildIndex(all)

/** A read-only store over the demo data, as the app builds it. */
const store = {
  records: all,
  get: (uri: string) => index.byUri.get(uri),
  displayName: (did: string) => (index.byUri.get(`at://${did}/app.certified.actor.profile/self`)?.value.displayName as string) ?? did,
  handle: (did: string) => did,
  backlinks: (t: string) => index.inbound.get(t) ?? [],
} as unknown as Store

describe('index', () => {
  it('finds every AT-URI and DID a record mentions, with its path', () => {
    const found = mentions({
      $type: 'x',
      subject: {uri: 'at://did:plc:a/c/1', cid: 'b'},
      evaluators: [{did: 'did:plc:b'}],
      note: 'not a reference',
    })
    expect(found).toEqual([
      {target: 'at://did:plc:a/c/1', path: 'subject.uri'},
      {target: 'did:plc:b', path: 'evaluators.did'},
    ])
  })

  it('links each evaluation back to its subject', () => {
    for (const r of all.filter(r => r.value.$type === 'org.hypercerts.context.evaluation')) {
      const subject = (r.value.subject as {uri: string}).uri
      expect(store.backlinks(subject).some(l => l.record.uri === r.uri && l.path === 'subject.uri')).toBe(true)
    }
  })

  it('keeps every record CID equal to the hash of its value', () => {
    for (const r of all) expect(cidForRecord(r.value), r.uri).toBe(r.cid)
  })

  it('groups records by collection and repo', () => {
    for (const r of all) {
      const {repo, collection} = parseAtUri(r.uri)
      expect(index.byCollection.get(collection)).toContain(r)
      expect(index.byRepo.get(repo)).toContain(r)
    }
  })
})

describe('titles', () => {
  it('names records about another record by what they are about', () => {
    const evaluation = all.find(r => r.value.$type === 'org.hypercerts.context.evaluation')!
    const subject = store.get((evaluation.value.subject as {uri: string}).uri)!
    expect(recordTitle(evaluation, store)).toBe(`Evaluation: ${headline(subject)}`)
  })

  it('give every demo record a title', () => {
    for (const r of all) expect(recordTitle(r, store).length, r.uri).toBeGreaterThan(0)
  })
})

describe('validateRecord', () => {
  const claim = {
    $type: 'org.hypercerts.claim.activity',
    title: 'A claim',
    shortDescription: 'What was done.',
    contributors: [
      {
        contributorIdentity: {$type: 'org.hypercerts.claim.activity#contributorIdentity', identity: 'did:plc:abc'},
        contributionWeight: '1',
      },
    ],
    startDate: '2026-01-01T00:00:00.000Z',
    createdAt: '2026-01-02T00:00:00.000Z',
  }

  it('accepts a record the composer builds', () => {
    expect(validateRecord('org.hypercerts.claim.activity', claim)).toBeNull()
  })

  it('names what is missing', () => {
    const {title: _, ...noTitle} = claim
    expect(validateRecord('org.hypercerts.claim.activity', noTitle)).toMatch(/title/)
  })

  it('prunes empty values before validation', () => {
    expect(prune({$type: 'x', a: '', b: [], c: {$type: 'y'}, d: 'kept'})).toEqual({$type: 'x', d: 'kept'})
  })
})

import {revertWrites} from '#/lib/repo'

describe('undo', () => {
  const rec = (uri: string, cid: string) => ({uri, cid, value: {$type: 'x'}})
  it('returns only the named records to the checkpoint, and drops the versions their writes kept', () => {
    const before = {records: {'at://a/x/1': rec('at://a/x/1', 'c1')}, history: [], blobs: {}}
    const after = {
      records: {'at://a/x/1': null, 'at://a/x/2': rec('at://a/x/2', 'c2'), 'at://a/x/3': rec('at://a/x/3', 'c3')},
      history: [rec('at://a/x/1', 'c1')],
      blobs: {},
    }
    const undone = revertWrites(after, before, ['at://a/x/1', 'at://a/x/2'])
    expect(undone.records).toEqual({'at://a/x/1': rec('at://a/x/1', 'c1'), 'at://a/x/3': rec('at://a/x/3', 'c3')})
    expect(undone.history).toEqual([])
  })
})

import {following, FOLLOW, LIKE, mineAbout, recordsAbout, togglePointer} from '#/lib/social'

describe('pointer records', () => {
  const me = 'did:plc:me'
  const you = 'did:plc:you'
  const target: AtRecord = {uri: `at://${you}/org.hypercerts.claim.activity/1`, cid: 'bafyone', value: {$type: 'org.hypercerts.claim.activity'}}
  let records: AtRecord[] = [target]
  let n = 0
  const repo = {
    viewer: me,
    backlinks: (t: string) => buildIndex(records).inbound.get(t) ?? [],
    repo: (did: string) => records.filter(r => parseAtUri(r.uri).repo === did),
    createRecord: (collection: string, value: Record<string, unknown>) => {
      const r = {uri: `at://${me}/${collection}/${++n}`, cid: `bafy${n}`, value: {$type: collection, ...value}}
      records = [...records, r]
      return r
    },
    deleteRecord: (uri: string) => {
      records = records.filter(r => r.uri !== uri)
    },
  }
  it('writes a like on the first press and deletes it on the second', () => {
    expect(togglePointer(repo, LIKE, target)).toBe(true)
    expect(mineAbout(repo, LIKE, target.uri)?.value.subject).toEqual({uri: target.uri, cid: target.cid})
    expect(togglePointer(repo, LIKE, target)).toBe(false)
    expect(mineAbout(repo, LIKE, target.uri)).toBeUndefined()
  })
  it('follows an account by its DID', () => {
    togglePointer(repo, FOLLOW, you)
    expect(following(repo)).toEqual(new Set([you]))
  })
  it('tells records about a target apart from pointers at it', () => {
    togglePointer(repo, LIKE, target)
    records = [
      ...records,
      {uri: `at://${you}/org.hypercerts.context.evaluation/2`, cid: 'bafytwo', value: {$type: 'org.hypercerts.context.evaluation', subject: {uri: target.uri, cid: target.cid}}},
    ]
    expect(recordsAbout(repo, target.uri).map(r => r.value.$type)).toEqual(['org.hypercerts.context.evaluation'])
    expect(recordsAbout(repo, target.uri, LIKE)).toHaveLength(1)
  })
})
