/**
 * The repo and index logic of the demo network, as pure functions: which
 * records mention which, and how the signed-in account's writes apply on top
 * of the demo records.
 */
import {type AtRecord, isAtUri, isDid, parseAtUri} from '#/lib/at'

/** A record that points at another record or account, and where it does. */
export type Backlink = {record: AtRecord; path: string}

/** A blob the signed-in account uploaded, kept as a data URI. */
export type LocalBlob = {uri: string; mimeType: string; size: number; width?: number; height?: number}

/** The signed-in account's writes since the demo data was loaded. */
export type Writes = {
  /** Records created or updated, by AT-URI; `null` means deleted. */
  records: Record<string, AtRecord | null>
  /** Versions replaced by an update or delete, oldest first. */
  history: AtRecord[]
  blobs: Record<string, LocalBlob>
}

/** Every AT-URI and DID a record value mentions, with the path it sits at. */
export function mentions(value: unknown, path = '', out: {target: string; path: string}[] = []) {
  if (Array.isArray(value)) {
    value.forEach(v => mentions(v, path, out))
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (k === '$type') continue
      mentions(v, path ? `${path}.${k}` : k, out)
    }
  } else if (typeof value === 'string' && (isAtUri(value) || isDid(value))) {
    out.push({target: value, path})
  }
  return out
}

export const newest = (a: AtRecord, b: AtRecord) =>
  String(b.value.createdAt ?? '').localeCompare(String(a.value.createdAt ?? ''))

export function buildIndex(records: AtRecord[]) {
  const byUri = new Map(records.map(r => [r.uri, r]))
  const byCollection = new Map<string, AtRecord[]>()
  const byRepo = new Map<string, AtRecord[]>()
  const inbound = new Map<string, Backlink[]>()
  for (const r of records) {
    const {repo, collection} = parseAtUri(r.uri)
    if (!byCollection.has(collection)) byCollection.set(collection, [])
    byCollection.get(collection)!.push(r)
    if (!byRepo.has(repo)) byRepo.set(repo, [])
    byRepo.get(repo)!.push(r)
    const seen = new Set<string>()
    for (const {target, path} of mentions(r.value)) {
      const key = `${target} ${path}`
      if (target === r.uri || seen.has(key)) continue
      seen.add(key)
      if (!inbound.has(target)) inbound.set(target, [])
      inbound.get(target)!.push({record: r, path})
    }
  }
  return {byUri, byCollection, byRepo, inbound}
}

/** Applies the viewer's writes to the demo records. */
export function applyWrites(base: AtRecord[], writes: Writes): AtRecord[] {
  const out = base.filter(r => !(r.uri in writes.records))
  for (const r of Object.values(writes.records)) if (r) out.push(r)
  return out.sort(newest)
}


/**
 * Undo: the given records go back to how a checkpoint had them, and the
 * earlier versions their later writes kept are dropped. Other writes made
 * since the checkpoint stay.
 */
export function revertWrites(current: Writes, checkpoint: Writes, uris: string[]): Writes {
  const records = {...current.records}
  for (const uri of uris) {
    if (uri in checkpoint.records) records[uri] = checkpoint.records[uri]
    else delete records[uri]
  }
  const kept = new Set(checkpoint.history.map(h => `${h.uri} ${h.cid}`))
  const history = current.history.filter(h => !uris.includes(h.uri) || kept.has(`${h.uri} ${h.cid}`))
  return {...current, records, history}
}
