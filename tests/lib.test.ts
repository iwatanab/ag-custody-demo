import {describe, expect, it} from 'vitest'

import {formatDate, formatDuration, formatNumber, formatPeriod, percent, placeOn, shares, spanOf} from '#/lib/format'
import {matches, textOf} from '#/lib/search'
import {seriesOf, shortPeriod} from '#/lib/series'
import {squarify} from '#/lib/treemap'

describe('format', () => {
  it('formats dates in UTC', () => {
    expect(formatDate('2026-03-01T00:00:00.000Z')).toBe('1 Mar 2026')
    expect(formatDate('2026-03-01T14:05:00.000Z', true)).toBe('1 Mar 2026, 14:05 UTC')
    expect(formatDate('not a date')).toBe('not a date')
  })

  it('formats periods compactly', () => {
    expect(formatPeriod('2026-01-01T00:00:00Z', '2026-12-31T00:00:00Z')).toBe('1 Jan – 31 Dec 2026')
    expect(formatPeriod('2024-10-01T00:00:00Z', '2026-11-30T00:00:00Z')).toBe('1 Oct 2024 – 30 Nov 2026')
    expect(formatPeriod('2026-01-01T00:00:00Z', undefined)).toBe('From 1 Jan 2026')
    expect(formatPeriod(undefined, undefined)).toBe('')
  })

  it('rounds durations for reading', () => {
    expect(formatDuration('2026-03-01T00:00:00Z', '2026-03-01T00:00:00Z')).toBe('1 day')
    expect(formatDuration('2026-01-01T00:00:00Z', '2026-12-31T00:00:00Z')).toBe('12 months')
    expect(formatDuration('2024-10-01T00:00:00Z', '2026-11-30T00:00:00Z')).toBe('2.2 years')
    expect(formatDuration('2026-02-01T00:00:00Z', '2026-01-01T00:00:00Z')).toBe('')
  })

  it('separates thousands only in numeric strings', () => {
    expect(formatNumber('12384')).toBe('12,384')
    expect(formatNumber('1000.50')).toBe('1,000.50')
    expect(formatNumber('0x12')).toBe('0x12')
  })

  it('turns weights into shares, ignoring what is not a positive number', () => {
    expect(shares(['60', '40'])).toEqual([0.6, 0.4])
    expect(shares(['1', undefined, 'x', '-2'])).toEqual([1, 0, 0, 0])
    expect(shares([undefined])).toEqual([0])
    expect(percent(2 / 3)).toBe('66.7%')
  })

  it('places periods on a shared span', () => {
    const span = spanOf([{startDate: '2026-01-01T00:00:00Z', endDate: '2027-01-01T00:00:00Z'}])!
    const p = placeOn(span, '2026-07-02T12:00:00Z', '2027-01-01T00:00:00Z')!
    expect(p.left).toBeCloseTo(0.5, 2)
    expect(p.left + p.width).toBeCloseTo(1, 5)
    expect(placeOn(span, undefined, undefined)).toBeUndefined()
  })
})

describe('squarify', () => {
  const box = {x: 0, y: 0, w: 400, h: 300}
  const rects = squarify(
    [5, 3, 2, 1, 1].map((weight, i) => ({item: i, weight})),
    box,
  )

  it('gives each item an area in proportion to its weight', () => {
    const total = 12
    for (const r of rects) {
      const weight = [5, 3, 2, 1, 1][r.item]
      expect(r.w * r.h).toBeCloseTo((weight / total) * box.w * box.h, 3)
    }
  })

  it('fills the box without leaving it', () => {
    const area = rects.reduce((s, r) => s + r.w * r.h, 0)
    expect(area).toBeCloseTo(box.w * box.h, 3)
    for (const r of rects) {
      expect(r.x).toBeGreaterThanOrEqual(-1e-9)
      expect(r.y).toBeGreaterThanOrEqual(-1e-9)
      expect(r.x + r.w).toBeLessThanOrEqual(box.w + 1e-9)
      expect(r.y + r.h).toBeLessThanOrEqual(box.h + 1e-9)
    }
  })

  it('drops items without weight', () => {
    expect(squarify([{item: 'a', weight: 0}], box)).toEqual([])
  })
})

describe('search', () => {
  const value = {$type: 'x', title: 'Alpha beta gamma', subject: {uri: 'at://did:plc:abc/x/1', cid: 'bafy'}, createdAt: '2026-01-01T00:00:00Z'}

  it('reads text, not identifiers or timestamps', () => {
    expect(textOf(value)).toEqual(['Alpha beta gamma'])
  })

  it('matches every word, in any case', () => {
    expect(matches(value, 'beta ALPHA')).toBe(true)
    expect(matches(value, 'beta delta')).toBe(false)
    expect(matches(value, 'omega', 'Epsilon Omega')).toBe(true)
    expect(matches(value, '   ')).toBe(false)
  })
})

describe('measurement series', () => {
  const m = (metric: string, value: string, startDate?: string, endDate?: string) => ({
    uri: `at://did:plc:a/org.hypercerts.context.measurement/${metric}${value}`,
    cid: 'c',
    value: {$type: 'org.hypercerts.context.measurement', metric, unit: 'units', value, startDate, endDate},
  })

  it('groups dated values of one metric and unit, in time order', () => {
    const s = seriesOf([
      m('Count', '9', '2025-03-01T00:00:00Z', '2025-05-15T00:00:00Z'),
      m('Count', '8', '2024-10-01T00:00:00Z', '2024-12-15T00:00:00Z'),
      m('Alive', '92', '2026-09-15T00:00:00Z'),
      m('Count', '7'),
    ])
    expect(s).toHaveLength(1)
    expect(s[0].points.map(p => p.value.value)).toEqual(['8', '9'])
  })

  it('names short periods', () => {
    expect(shortPeriod('2024-10-01T00:00:00Z', '2024-12-15T00:00:00Z')).toBe('Oct–Dec 2024')
    expect(shortPeriod('2025-03-01T00:00:00Z', '2025-03-31T00:00:00Z')).toBe('Mar 2025')
    expect(shortPeriod('2024-12-01T00:00:00Z', '2025-02-01T00:00:00Z')).toBe('Dec 2024–Feb 2025')
  })
})

import {isRatio} from '#/lib/series'

describe('measurement units', () => {
  it('tells ratios and shares, which do not add up, from counts', () => {
    for (const u of ['bu/ac', '%', 'g/cm³', 'items per day', 't CO₂e/ac']) expect(isRatio(u)).toBe(true)
    for (const u of ['bu', 'in', 'readings', 'USD']) expect(isRatio(u)).toBe(false)
  })
})

import {formatRelative} from '#/lib/format'

describe('relative time', () => {
  const now = Date.parse('2026-12-05T12:00:00Z')
  it('counts minutes, hours and days, then gives the date', () => {
    expect(formatRelative('2026-12-05T11:59:30Z', now)).toBe('now')
    expect(formatRelative('2026-12-05T11:55:00Z', now)).toBe('5m')
    expect(formatRelative('2026-12-05T09:00:00Z', now)).toBe('3h')
    expect(formatRelative('2026-12-03T12:00:00Z', now)).toBe('2d')
    expect(formatRelative('2026-11-20T12:00:00Z', now)).toBe('20 Nov')
    expect(formatRelative('2025-11-20T12:00:00Z', now)).toBe('20 Nov 2025')
    expect(formatRelative('2027-01-01T00:00:00Z', now)).toBe('1 Jan 2027')
  })
})

import records from '../src/demo/records.json'
import {matching, recentTypes, valuesInUse} from '#/lib/suggest'
import {type AtRecord} from '#/lib/at'

describe('editor memory', () => {
  const all = records as AtRecord[]
  it('suggests the values a property already holds, most used first, and none for free text', () => {
    const units = valuesInUse(all, 'org.hypercerts.context.measurement', 'unit')
    expect(units.length).toBeGreaterThan(1)
    const count = (u: string) => all.filter(r => r.value.unit === u).length
    expect(count(units[0])).toBeGreaterThanOrEqual(count(units[units.length - 1]))
    expect(valuesInUse(all, 'org.hypercerts.claim.activity', 'title')).toEqual([])
    expect(valuesInUse(all, 'org.hypercerts.context.measurement', 'value')).toEqual([])
  })
  it('narrows suggestions to what has been typed', () => {
    expect(matching(['abc', 'abd', 'xyz'], 'AB')).toEqual(['abc', 'abd'])
    expect(matching(['abc'], 'abc')).toEqual([])
    expect(matching(['abc', 'xyz'], ' ')).toEqual(['abc', 'xyz'])
  })
  it('lists the types an account wrote most recently, each once', () => {
    const repo = [
      {uri: 'at://d/a.b.c/1', cid: '', value: {$type: 'a.b.c', createdAt: '2026-01-01'}},
      {uri: 'at://d/a.b.d/2', cid: '', value: {$type: 'a.b.d', createdAt: '2026-03-01'}},
      {uri: 'at://d/a.b.c/3', cid: '', value: {$type: 'a.b.c', createdAt: '2026-02-01'}},
      {uri: 'at://d/a.b.e/4', cid: '', value: {$type: 'a.b.e', createdAt: '2026-04-01'}},
    ]
    expect(recentTypes(repo, new Set(['a.b.e']))).toEqual(['a.b.d', 'a.b.c'])
  })
})

import {firstSentence} from '#/lib/format'

describe('first sentence', () => {
  it('does not stop at abbreviations', () => {
    expect(firstSentence('Data about records (e.g. claims, etc.). More here.')).toBe('Data about records (e.g. claims, etc.).')
    expect(firstSentence('The metric, e.g. a count. Second.')).toBe('The metric, e.g. a count.')
    expect(firstSentence('One sentence without a stop')).toBe('One sentence without a stop')
  })
})

import {thumbnailRatio} from '#/lib/images'

describe('thumbnails', () => {
  it('keep the image’s own shape, within half to three times as wide as tall', () => {
    expect(thumbnailRatio({width: 1500, height: 500}, 1)).toBe(3)
    expect(thumbnailRatio({width: 512, height: 512}, 1.5)).toBe(1)
    expect(thumbnailRatio({width: 800, height: 420}, 1)).toBeCloseTo(1.905, 3)
    expect(thumbnailRatio({width: 4000, height: 500}, 1)).toBe(3)
    expect(thumbnailRatio({width: 100, height: 400}, 1)).toBe(0.5)
  })

  it('take the fallback shape when the size is unknown', () => {
    expect(thumbnailRatio(undefined, 1.5)).toBe(1.5)
    expect(thumbnailRatio({}, 1)).toBe(1)
    expect(thumbnailRatio({width: 0, height: 0}, 1)).toBe(1)
  })
})
