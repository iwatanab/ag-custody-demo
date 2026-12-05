/** Records as CSV, for taking them into a spreadsheet. Pure, with tests. */
import {type AtRecord} from '#/lib/at'

const cell = (v: unknown): string => {
  const s = v === undefined || v === null ? '' : Array.isArray(v) ? v.join('; ') : String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n'
}

/**
 * Measurements, one row each. Columns are the lexicon's property names, with
 * references resolved to names by `nameOf` beside the raw AT-URIs.
 */
export function measurementsCsv(records: AtRecord[], nameOf: (uri: string) => string | undefined): string {
  const uris = (v: unknown) => (Array.isArray(v) ? v : []).map(x => x?.uri).filter(Boolean) as string[]
  const header = ['metric', 'unit', 'value', 'startDate', 'endDate', 'locations', 'subjects', 'methodType', 'measurers', 'comment', 'createdAt', 'uri', 'cid']
  return toCsv(
    header,
    records.map(r => [
      r.value.metric,
      r.value.unit,
      r.value.value,
      r.value.startDate,
      r.value.endDate,
      uris(r.value.locations).map(u => nameOf(u) ?? u),
      uris(r.value.subjects).map(u => nameOf(u) ?? u),
      r.value.methodType,
      (r.value.measurers ?? []).map((m: {did?: string}) => m.did),
      r.value.comment,
      r.value.createdAt,
      r.uri,
      r.cid,
    ]),
  )
}
