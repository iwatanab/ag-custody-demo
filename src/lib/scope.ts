/**
 * Aggregation. A scope is what a view is about: one record, a collection
 * with everything in it, or an account's whole repo. These functions gather
 * the locations, measurements and funding receipts that belong to a scope,
 * so the same map and charts work at every level. Pure, with tests.
 */
import {type AtRecord, isDid, parseAtUri} from '#/lib/at'
import {isRatio} from '#/lib/series'

export type Reader = {
  get: (uri: string) => AtRecord | undefined
  repo: (did: string) => AtRecord[]
  backlinks: (target: string) => {record: AtRecord; path: string}[]
}

const LOCATION = 'app.certified.location'
const MEASUREMENT = 'org.hypercerts.context.measurement'
const RECEIPT = 'org.hypercerts.funding.receipt'
const uris = (v: unknown): string[] =>
  (Array.isArray(v) ? v : v ? [v] : []).map(x => (x as {uri?: string})?.uri).filter((u): u is string => typeof u === 'string')

/** The records a scope covers: the target, a collection's items (nested), or a repo. */
export function scopeRecords(target: string, store: Reader): AtRecord[] {
  if (isDid(target)) return store.repo(target)
  const out = new Map<string, AtRecord>()
  const visit = (uri: string) => {
    const r = store.get(uri)
    if (!r || out.has(uri)) return
    out.set(uri, r)
    if (r.value.$type === 'org.hypercerts.collection') for (const i of r.value.items ?? []) if (i?.itemIdentifier?.uri) visit(i.itemIdentifier.uri)
  }
  visit(target)
  return [...out.values()]
}

/** Every location the scope's records are or point at, in first-seen order. */
export function locationsIn(target: string, store: Reader): AtRecord[] {
  const out = new Map<string, AtRecord>()
  const add = (uri: string) => {
    const r = store.get(uri)
    if (r && r.value.$type === LOCATION) out.set(uri, r)
  }
  for (const r of scopeRecords(target, store)) {
    if (r.value.$type === LOCATION) add(r.uri)
    for (const u of [...uris(r.value.locations), ...uris(r.value.location)]) add(u)
  }
  return [...out.values()]
}

/** Measurements about any record in the scope, or written in the repo for an account scope. */
export function measurementsIn(target: string, store: Reader): AtRecord[] {
  const out = new Map<string, AtRecord>()
  const records = scopeRecords(target, store)
  for (const r of records) {
    if (r.value.$type === MEASUREMENT) out.set(r.uri, r)
    for (const b of store.backlinks(r.uri)) if (b.record.value.$type === MEASUREMENT && b.path.startsWith('subjects')) out.set(b.record.uri, b.record)
  }
  return [...out.values()]
}

export type MetricGroup = {metric: string; unit: string; records: AtRecord[]; values: number[]; ratio: boolean; min: number; max: number; total: number}

/** Measurements grouped by `metric` and `unit`, largest group first. */
export function metricGroups(measurements: AtRecord[]): MetricGroup[] {
  const by = new Map<string, AtRecord[]>()
  for (const m of measurements) {
    if (!Number.isFinite(Number(m.value.value))) continue
    const k = `${m.value.metric}\u0000${m.value.unit}`
    by.set(k, [...(by.get(k) ?? []), m])
  }
  return [...by.values()]
    .map(records => {
      const sorted = records.slice().sort((x, y) => String(x.value.startDate ?? x.value.createdAt).localeCompare(String(y.value.startDate ?? y.value.createdAt)))
      const values = sorted.map(r => Number(r.value.value))
      return {
        metric: String(sorted[0].value.metric),
        unit: String(sorted[0].value.unit),
        records: sorted,
        values,
        ratio: isRatio(String(sorted[0].value.unit)),
        min: Math.min(...values),
        max: Math.max(...values),
        total: values.reduce((s, v) => s + v, 0),
      }
    })
    .sort((x, y) => y.records.length - x.records.length || x.metric.localeCompare(y.metric))
}

/** The latest value of a metric group at each location, by location AT-URI. */
export function valueByLocation(group: MetricGroup): Map<string, {value: number; record: AtRecord}> {
  const out = new Map<string, {value: number; record: AtRecord}>()
  for (const r of group.records) for (const u of uris(r.value.locations)) out.set(u, {value: Number(r.value.value), record: r})
  return out
}

/** Funding receipts for any record in the scope, or to the account for an account scope. */
export function receiptsIn(target: string, store: Reader): AtRecord[] {
  const out = new Map<string, AtRecord>()
  const sources = isDid(target) ? [target] : scopeRecords(target, store).map(r => r.uri)
  for (const s of sources)
    for (const b of store.backlinks(s)) if (b.record.value.$type === RECEIPT && (b.path.startsWith('for') || b.path.startsWith('to'))) out.set(b.record.uri, b.record)
  return [...out.values()]
}

/** Receipt amounts summed per currency, largest first. */
export function fundingTotals(receipts: AtRecord[]): {currency: string; amount: number; count: number}[] {
  const by = new Map<string, {currency: string; amount: number; count: number}>()
  for (const r of receipts) {
    const amount = Number(r.value.amount ?? r.value.netAmount)
    const currency = String(r.value.currency ?? r.value.netCurrency ?? '')
    if (!Number.isFinite(amount) || !currency) continue
    const e = by.get(currency) ?? {currency, amount: 0, count: 0}
    by.set(currency, {currency, amount: e.amount + amount, count: e.count + 1})
  }
  return [...by.values()].sort((x, y) => y.amount - x.amount)
}

/** A short name for a scope's kind of target. */
export const scopeRepo = (target: string) => (isDid(target) ? target : parseAtUri(target).repo)

/**
 * Everything that happened in a scope: its records and the records written
 * about them, newest first, grouped by the month of `createdAt` (UTC).
 */
export function timelineIn(target: string, store: Reader): {month: string; records: AtRecord[]}[] {
  const all = new Map<string, AtRecord>()
  for (const r of scopeRecords(target, store)) {
    all.set(r.uri, r)
    for (const b of store.backlinks(r.uri)) all.set(b.record.uri, b.record)
  }
  if (isDid(target)) for (const b of store.backlinks(target)) all.set(b.record.uri, b.record)
  const sorted = [...all.values()].filter(r => typeof r.value.createdAt === 'string').sort((x, y) => String(y.value.createdAt).localeCompare(String(x.value.createdAt)))
  const out: {month: string; records: AtRecord[]}[] = []
  for (const r of sorted) {
    const month = String(r.value.createdAt).slice(0, 7)
    if (out[out.length - 1]?.month !== month) out.push({month, records: []})
    out[out.length - 1].records.push(r)
  }
  return out
}
