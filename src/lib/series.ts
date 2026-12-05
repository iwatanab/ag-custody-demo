/** Measurement series: same metric and unit over successive periods. Pure, with tests. */
import {type AtRecord} from '#/lib/at'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "Oct–Dec 2024", "Mar 2025" or "Dec 2024–Feb 2025". */
export function shortPeriod(start?: string, end?: string) {
  const s = start ? new Date(start) : undefined
  const e = end ? new Date(end) : s
  if (!s || !e || Number.isNaN(s.getTime())) return ''
  const m = (d: Date) => MONTHS[d.getUTCMonth()]
  const y = (d: Date) => d.getUTCFullYear()
  if (y(s) === y(e)) return m(s) === m(e) ? `${m(s)} ${y(s)}` : `${m(s)}–${m(e)} ${y(s)}`
  return `${m(s)} ${y(s)}–${m(e)} ${y(e)}`
}

export type Series = {metric: string; unit: string; points: AtRecord[]}

/** Groups measurements into series of two or more dated values. */
export function seriesOf(measurements: AtRecord[]): Series[] {
  const by = new Map<string, Series>()
  for (const m of measurements) {
    const v = m.value
    if (!v.startDate && !v.endDate) continue
    if (!Number.isFinite(Number(v.value))) continue
    const key = `${v.metric}\u0000${v.unit}`
    if (!by.has(key)) by.set(key, {metric: v.metric, unit: v.unit, points: []})
    by.get(key)!.points.push(m)
  }
  return [...by.values()]
    .filter(s => s.points.length >= 2)
    .map(s => ({
      ...s,
      points: s.points.slice().sort((x, y) => String(x.value.startDate ?? x.value.endDate).localeCompare(String(y.value.startDate ?? y.value.endDate))),
    }))
}


/**
 * Whether a unit is a ratio or a share (per something, or a percentage), so
 * values in it do not add up: "bu/ac", "lb N/ac", "%", "g CO₂e/MJ".
 */
export const isRatio = (unit: string) => /\/|%|\bper\b/i.test(unit)

/** Whether every point covers the same period, so the points differ by place or subject, not time. */
export const samePeriod = (s: Series) =>
  s.points.every(p => p.value.startDate === s.points[0].value.startDate && p.value.endDate === s.points[0].value.endDate)
