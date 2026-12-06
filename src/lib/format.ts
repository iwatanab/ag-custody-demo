/** Formatting for dates, periods, numeric strings and file names. Pure, with tests. */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const parse = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? undefined : d
}

/** "3 Mar 2026", or with the time "3 Mar 2026, 14:05 UTC". Dates are shown in UTC, as stored. */
export function formatDate(iso: string, withTime = false) {
  const d = parse(iso)
  if (!d) return iso
  const date = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
  if (!withTime) return date
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`
}

/**
 * How long ago, as social apps write it: "now", "5m", "3h", "2d", then the
 * date ("3 Dec", or "3 Dec 2025" in another year). Future times get the date.
 */
export function formatRelative(iso: string, now = Date.now()) {
  const d = parse(iso)
  if (!d) return iso
  const seconds = Math.floor((now - d.getTime()) / 1000)
  if (seconds >= 0 && seconds < 60) return 'now'
  const minutes = Math.floor(seconds / 60)
  if (seconds >= 0 && minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (seconds >= 0 && hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (seconds >= 0 && days < 7) return `${days}d`
  const date = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`
  return d.getUTCFullYear() === new Date(now).getUTCFullYear() ? date : `${date} ${d.getUTCFullYear()}`
}

/** A day, as a conversation heads it: "Today", "Yesterday", then the date. In UTC, as stored. */
export function formatDay(iso: string, now = Date.now()) {
  const d = parse(iso)
  if (!d) return iso
  const day = (ms: number) => Math.floor(ms / 86_400_000)
  const ago = day(now) - day(d.getTime())
  if (ago === 0) return 'Today'
  if (ago === 1) return 'Yesterday'
  return formatDate(iso)
}

/** The time of day, "14:05 UTC". */
export function formatClock(iso: string) {
  const d = parse(iso)
  if (!d) return iso
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`
}

/** A compact range: "1 Jan – 31 Dec 2026", "10 Jan 2025 – 2 Mar 2026". */
export function formatPeriod(start?: string, end?: string) {
  const s = start ? parse(start) : undefined
  const e = end ? parse(end) : undefined
  if (s && e) {
    if (s.getUTCFullYear() === e.getUTCFullYear()) {
      if (s.getTime() === e.getTime()) return formatDate(start!)
      return `${s.getUTCDate()} ${MONTHS[s.getUTCMonth()]} – ${formatDate(end!)}`
    }
    return `${formatDate(start!)} – ${formatDate(end!)}`
  }
  if (s) return `From ${formatDate(start!)}`
  if (e) return `Until ${formatDate(end!)}`
  return ''
}

/** Length of a period in days, months or years, rounded for reading. */
export function formatDuration(start?: string, end?: string) {
  const s = start ? parse(start) : undefined
  const e = end ? parse(end) : undefined
  if (!s || !e) return ''
  const days = Math.round((e.getTime() - s.getTime()) / 86_400_000) + 1
  if (days <= 0) return ''
  if (days < 45) return days === 1 ? '1 day' : `${days} days`
  const months = Math.round(days / 30.44)
  if (months < 18) return months === 1 ? '1 month' : `${months} months`
  const years = Math.round((days / 365.25) * 10) / 10
  return `${years} years`
}

/** Thousands separators for numeric strings; other strings are returned as they are. */
export function formatNumber(v: string) {
  if (!/^-?\d+(\.\d+)?$/.test(v)) return v
  const [int, frac] = v.split('.')
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (frac ? `.${frac}` : '')
}

/** Splits weights given as numeric strings into shares of their total. */
export function shares(weights: (string | undefined)[]) {
  const n = weights.map(w => (w && Number.isFinite(Number(w)) && Number(w) > 0 ? Number(w) : 0))
  const total = n.reduce((a, b) => a + b, 0)
  return n.map(x => (total > 0 ? x / total : 0))
}

export const percent = (share: number) => `${Math.round(share * 1000) / 10}%`

/** The time span covering every period given, for drawing them on one scale. */
export function spanOf(periods: {startDate?: string; endDate?: string}[] | Record<string, any>[]) {
  let min = Infinity
  let max = -Infinity
  for (const p of periods) {
    for (const v of [p.startDate, p.endDate]) {
      const d = v ? parse(v) : undefined
      if (!d) continue
      min = Math.min(min, d.getTime())
      max = Math.max(max, d.getTime())
    }
  }
  return Number.isFinite(min) && max > min ? {min, max} : undefined
}

/** Where a period sits on a span, as fractions from 0 to 1. */
export function placeOn(span: {min: number; max: number}, start?: string, end?: string) {
  const s = start ? parse(start)?.getTime() : undefined
  const e = end ? parse(end)?.getTime() : undefined
  const from = s ?? e
  const to = e ?? s
  if (from === undefined || to === undefined) return undefined
  const w = span.max - span.min
  return {left: (from - span.min) / w, width: Math.max((to - from) / w, 0)}
}

export const yearOf = (ms: number) => new Date(ms).getUTCFullYear()

/** The first sentence of a description, for help text. "e.g.", "i.e." and "etc." do not end it. */
export function firstSentence(text: string) {
  const masked = text.replace(/\b(e\.g|i\.e|etc|vs|cf)\./gi, m => m.replace(/\./g, '\u0001'))
  const m = masked.match(/^.*?[.!?](\s|$)/)
  return (m ? m[0] : masked).trim().replace(/\u0001/g, '.')
}

/** A file name from any text: lowercase words joined by hyphens. */
export const fileName = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '') || 'records'
