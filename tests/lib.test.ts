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
