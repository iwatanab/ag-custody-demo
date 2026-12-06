/**
 * The same app for every account (docs/PRINCIPLES.md, 4, 9 and 12).
 *
 * Every demo account's Home (what waits for its answer, the work it is tied
 * to) and profile (what others wrote about it) are built as that account
 * would see them. The rules hold for every account alike; what each account
 * should find is stated beside the demo data, in demo/expected.mjs, which
 * must cover every account. Neutral accounts cover what the demo lacks: one
 * that only funds, one that only follows, one with nothing.
 */
import {describe, expect, it} from 'vitest'

import {expected} from '../demo/expected.mjs'
import records from '../src/demo/records.json'
import identities from '../src/demo/identities.json'
import spaces from '../src/demo/spaces.json'
import {type AtRecord, isAtUri, parseAtUri} from '#/lib/at'
import {AWAITED, askFor, inboxGroups, referringTo, standingOf, waitingFor} from '#/lib/answers'
import {TIES, tieCounts, workOf, writtenAbout} from '#/lib/involvement'
import {ANSWER_TYPES, aboutTargets, isAbout, namesAccount, POINTER_TYPES, referencesOf, relationOf} from '#/lib/relations'
import {buildIndex} from '#/lib/repo'
import {conversationsOf, type Space, unreadIn} from '#/lib/spaces'

type Expected = {
  waiting: Record<string, number>
  ties: string[]
  aboutAuthors: number
  uses: number
  rejected: number
  chats: {conversations: number; unread: number}
}

const readerOf = (all: AtRecord[]) => {
  const index = buildIndex(all)
  return {get: (u: string) => index.byUri.get(u), repo: (d: string) => index.byRepo.get(d) ?? [], backlinks: (t: string) => index.inbound.get(t) ?? []}
}
const demo = records as AtRecord[]
const reader = readerOf(demo)
const handles = identities as Record<string, {handle: string}>
const accounts = Object.keys(handles)
const handle = (did: string) => handles[did].handle
const waiting = (d: string) => waitingFor(d, referringTo(d, reader), reader)
const authorOf = (r: AtRecord) => parseAtUri(r.uri).repo
const counted = (rs: AtRecord[]) => {
  const out: Record<string, number> = {}
  for (const r of rs) out[r.value.$type] = (out[r.value.$type] ?? 0) + 1
  return out
}

describe('relations, read from the lexicons', () => {
  it('names what each property means', () => {
    expect(relationOf('org.hypercerts.context.evaluation', 'subject.uri')).toBe('about')
    expect(relationOf('org.hypercerts.context.measurement', 'subjects.uri')).toBe('about')
    expect(relationOf('org.hypercerts.collection', 'items.itemIdentifier.uri')).toBe('about')
    expect(relationOf('org.hypercerts.funding.receipt', 'for.uri')).toBe('about')
    expect(relationOf('org.hypercerts.funding.receipt', 'to.did')).toBe('about')
    expect(relationOf('org.hypercerts.funding.receipt', 'from.did')).toBe('names')
    expect(relationOf('org.hypercerts.claim.activity', 'contributors.contributorIdentity.identity')).toBe('names')
    expect(relationOf('org.hypercerts.context.evaluation', 'evaluators')).toBe('names')
    expect(relationOf('org.hypercerts.claim.activity', 'workScope.usedTags.uri')).toBe('uses')
    expect(relationOf('org.hypercerts.claim.activity', 'locations.uri')).toBe('uses')
    expect(relationOf('org.hypercerts.context.evaluation', 'measurements.uri')).toBe('uses')
    expect(relationOf('app.certified.badge.award', 'badge.uri')).toBe('uses')
    expect(relationOf('app.certified.badge.award', 'subject.uri')).toBe('about')
    expect(relationOf('org.hypercerts.context.acknowledgement', 'subject.uri')).toBe('answers')
    expect(relationOf('app.certified.badge.response', 'badgeAward.uri')).toBe('answers')
    expect(relationOf('app.certified.feed.like', 'subject.uri')).toBe('points')
    expect(relationOf('app.certified.graph.follow', 'subject')).toBe('points')
  })

  it('finds a relation for every reference in the demo network', () => {
    for (const r of demo) for (const ref of referencesOf(r)) expect(['about', 'names', 'answers', 'uses', 'points']).toContain(ref.relation)
  })
})

describe('the demo covers every account', () => {
  it('states what each account should find, and nothing for accounts that do not exist', () => {
    expect(Object.keys(expected).sort()).toEqual(accounts.map(handle).sort())
  })

  it('has someone in every way of taking part', () => {
    const ties = new Set(Object.values(expected as Record<string, Expected>).flatMap(e => e.ties))
    expect([...ties].sort()).toEqual([...TIES].sort())
    expect(Object.values(expected as Record<string, Expected>).some(e => Object.keys(e.waiting).length)).toBe(true)
    expect(Object.values(expected as Record<string, Expected>).some(e => e.uses > 0)).toBe(true)
  })
})

describe.each(accounts.map(d => [handle(d), d] as const))('signed in as %s', (name, did) => {
  const e = (expected as Record<string, Expected>)[name]
  const home = workOf(did, reader)
  const open = waiting(did)
  const about = writtenAbout(did, reader)

  it('is asked to answer what the lexicons ask of it, and nothing else', () => {
    expect(counted(open)).toEqual(e.waiting)
    for (const r of open) {
      expect(AWAITED.has(r.value.$type)).toBe(true)
      expect(authorOf(r)).not.toBe(did)
      // What waits is about the account or its records, or names it; a record that only uses its records never asks.
      expect(isAbout(r, did) || namesAccount(r, did, reader)).toBe(true)
    }
  })

  it('finds what waits grouped by who wrote it and what it is, each claim, collection and award alone', () => {
    const groups = inboxGroups(open.map(record => ({record})))
    expect(groups.flatMap(g => g.items).length).toBe(open.length)
    expect(groups.map(g => g.at)).toEqual(
      groups
        .map(g => g.at)
        .sort()
        .reverse(),
    )
    for (const g of groups) {
      expect(new Set(g.items.map(x => `${authorOf(x.record)} ${x.record.value.$type}`)).size).toBe(1)
      if (['org.hypercerts.claim.activity', 'org.hypercerts.collection', 'app.certified.badge.award'].includes(g.items[0].record.value.$type)) expect(g.items.length).toBe(1)
    }
  })

  it('sees the work it is tied to, each item saying how', () => {
    expect(home.length).toBeGreaterThan(0)
    expect(
      tieCounts(home)
        .map(x => x.tie)
        .sort(),
    ).toEqual([...e.ties].sort())
    for (const w of home) {
      expect(w.ties.length).toBeGreaterThan(0)
      expect(POINTER_TYPES.has(w.record.value.$type) || ANSWER_TYPES.has(w.record.value.$type)).toBe(false)
      if (authorOf(w.record) === did) expect(w.ties).toContain('wrote')
      else expect(w.ties).not.toContain('wrote')
    }
  })

  it('finds every claim and collection it wrote on its Home', () => {
    for (const r of reader.repo(did).filter(x => ['org.hypercerts.claim.activity', 'org.hypercerts.collection'].includes(x.value.$type)))
      expect(home.find(w => w.record.uri === r.uri)?.ties).toContain('wrote')
  })

  it('sees the most recently active work first', () => {
    const at = home.map(w => w.at)
    expect(at).toEqual([...at].sort().reverse())
  })

  it('finds on its profile who wrote what about it, with use counted apart', () => {
    expect(about.about.length).toBe(e.aboutAuthors)
    expect(about.uses.length).toBe(e.uses)
    for (const g of about.about) {
      expect(g.author).not.toBe(did)
      for (const r of g.records) expect(authorOf(r)).toBe(g.author)
    }
    for (const r of about.uses) expect(isAbout(r, did)).toBe(false)
  })

  it('reads its own conversations, and only those', () => {
    const mine = conversationsOf(did, spaces as Space[])
    expect(mine.length).toBe(e.chats.conversations)
    expect(mine.filter(s => unreadIn(s, did).length > 0).length).toBe(e.chats.unread)
    for (const s of mine) expect(s.members).toContain(did)
    for (const s of spaces as Space[]) if (!s.members.includes(did)) expect(mine).not.toContain(s)
  })

  it('has its answers shown on what it answered', () => {
    const rejected = demo.flatMap(r => standingOf(r, reader)).filter(s => s.did === did && s.answer?.value.acknowledged === false)
    expect(rejected.length).toBe(e.rejected)
  })
})

describe('what waits shows whom it waits on', () => {
  it('never lists a record’s own author, and only accounts it is about or names', () => {
    for (const r of demo) {
      for (const s of standingOf(r, reader)) {
        expect(s.did).not.toBe(authorOf(r))
        expect(isAbout(r, s.did) || namesAccount(r, s.did, reader)).toBe(true)
      }
    }
  })
})

describe('accounts the demo lacks', () => {
  const T = '2026-05-01T00:00:00.000Z'
  const A = 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa'
  const B = 'did:plc:bbbbbbbbbbbbbbbbbbbbbbbb'
  const C = 'did:plc:cccccccccccccccccccccccc'
  const D = 'did:plc:dddddddddddddddddddddddd'
  const claim: AtRecord = {
    uri: `at://${A}/org.hypercerts.claim.activity/1`,
    cid: 'c1',
    value: {
      $type: 'org.hypercerts.claim.activity',
      title: 'Work A',
      shortDescription: 'A',
      createdAt: T,
      workScope: {usedTags: [{uri: `at://${C}/org.hypercerts.workscope.tag/1`, cid: 't1'}]},
    },
  }
  const tag: AtRecord = {uri: `at://${C}/org.hypercerts.workscope.tag/1`, cid: 't1', value: {$type: 'org.hypercerts.workscope.tag', key: 'a', createdAt: T}}
  const receipt: AtRecord = {
    uri: `at://${B}/org.hypercerts.funding.receipt/1`,
    cid: 'r1',
    value: {
      $type: 'org.hypercerts.funding.receipt',
      from: {did: B},
      to: {did: A},
      for: {uri: claim.uri, cid: claim.cid},
      amount: '10',
      currency: 'USD',
      createdAt: '2026-06-01T00:00:00.000Z',
    },
  }
  const follow: AtRecord = {uri: `at://${C}/app.certified.graph.follow/1`, cid: 'f1', value: {$type: 'app.certified.graph.follow', subject: A, createdAt: T}}
  const r = readerOf([claim, tag, receipt, follow])

  it('shows one who only funds the work it funded', () => {
    expect(workOf(B, r).map(w => [w.record.uri, w.ties])).toEqual([[claim.uri, ['funded']]])
  })

  it('shows one who only follows the work of whom it follows', () => {
    expect(workOf(C, r).map(w => [w.record.uri, w.ties])).toEqual([[claim.uri, ['following']]])
  })

  it('shows whoever did the work its claim, last changed when it was funded', () => {
    const [w] = workOf(A, r)
    expect(w.ties).toEqual(['wrote'])
    expect(w.at).toBe('2026-06-01T00:00:00.000Z')
    expect(w.activity.map(x => x.uri)).toEqual([receipt.uri])
  })

  it('gives an account with nothing an empty Home, not an error', () => {
    expect(workOf(D, r)).toEqual([])
    expect(waitingFor(D, referringTo(D, r), r)).toEqual([])
  })

  it('never asks for an answer to a receipt or to a tag’s use', () => {
    expect(askFor(receipt, A, r)?.kind).toBe('acknowledgement')
    expect(waitingFor(A, referringTo(A, r), r)).toEqual([])
    expect(waitingFor(C, referringTo(C, r), r)).toEqual([])
    expect(writtenAbout(C, r).uses.map(x => x.uri)).toEqual([claim.uri])
  })
})

describe('what counts as work', () => {
  const T = '2026-05-01T00:00:00.000Z'
  const A = 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa'
  const B = 'did:plc:bbbbbbbbbbbbbbbbbbbbbbbb'
  const D = 'did:plc:dddddddddddddddddddddddd'
  const ref = (x: AtRecord) => ({uri: x.uri, cid: x.cid})
  const place: AtRecord = {uri: `at://${A}/app.certified.location/1`, cid: 'l1', value: {$type: 'app.certified.location', name: 'P', createdAt: T}}
  const info: AtRecord = {
    uri: `at://${A}/org.hypercerts.claim.contributorInformation/1`,
    cid: 'i1',
    value: {$type: 'org.hypercerts.claim.contributorInformation', identifier: D, createdAt: T},
  }
  const claim: AtRecord = {
    uri: `at://${A}/org.hypercerts.claim.activity/1`,
    cid: 'c1',
    value: {$type: 'org.hypercerts.claim.activity', title: 'Work A', createdAt: T, locations: [ref(place)], contributors: [{contributorIdentity: ref(info)}]},
  }
  const ofPlace: AtRecord = {
    uri: `at://${B}/org.hypercerts.context.evaluation/1`,
    cid: 'e1',
    value: {$type: 'org.hypercerts.context.evaluation', subject: ref(place), createdAt: T},
  }
  const ofClaim: AtRecord = {
    uri: `at://${B}/org.hypercerts.context.evaluation/2`,
    cid: 'e2',
    value: {$type: 'org.hypercerts.context.evaluation', subject: ref(claim), createdAt: T},
  }
  const r = readerOf([place, info, claim, ofPlace, ofClaim])
  const home = (d: string) => workOf(d, r).map(w => w.record.uri)

  it('is a claim or a collection, or a subject someone else wrote about', () => {
    expect(home(A).sort()).toEqual([claim.uri, place.uri].sort())
    expect(home(B).sort()).toEqual([claim.uri, place.uri].sort())
  })

  it('leaves out a record that is only named, even when what names it is written about', () => {
    expect(home(A)).not.toContain(info.uri)
  })

  it('ties an account named through a contributor record to the claim, and asks it', () => {
    expect(workOf(D, r).map(w => [w.record.uri, w.ties])).toEqual([[claim.uri, ['contributed']]])
    expect(waitingFor(D, referringTo(D, r), r).map(x => x.uri)).toEqual([claim.uri])
    expect(aboutTargets(ofPlace)).toEqual([place.uri])
    expect(isAtUri(info.uri)).toBe(true)
  })
})
