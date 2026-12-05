/**
 * The demo network: every repo's records, held in memory and seeded from
 * `src/demo/records.json`. It stands in for the PDSes and for an index, and
 * answers the questions the app asks: a record by AT-URI, the records of a
 * collection or repo, and which records reference a given record or account.
 */
import {createContext, type ReactNode, useCallback, useContext, useMemo, useState} from 'react'

import seedIdentities from '#/demo/identities.json'
import seedRecords from '#/demo/records.json'
import {recordType} from '#/lexicon'
import {type AtRecord, isAtUri, isDid, parseAtUri, type StrongRef, tid} from '#/lib/at'
import {cidForRecord} from '#/lib/cid'

/** A record that points at another record or account, and where it does. */
export type Backlink = {record: AtRecord; path: string}

export type Resolved =
  | {state: 'found'; record: AtRecord; cidMatches: boolean}
  | {state: 'missing'; uri: string}

export type Store = {
  records: AtRecord[]
  /** The account the app acts as when it creates records. */
  viewer: string
  get: (uri: string) => AtRecord | undefined
  resolve: (ref: StrongRef) => Resolved
  list: (collection: string) => AtRecord[]
  repo: (did: string) => AtRecord[]
  accounts: string[]
  handle: (did: string) => string
  profile: (did: string) => AtRecord | undefined
  displayName: (did: string) => string
  backlinks: (target: string) => Backlink[]
  createRecord: (collection: string, value: Record<string, unknown>, rkey?: string) => AtRecord
}

const identities = seedIdentities as Record<string, {handle: string}>
const Ctx = createContext<Store | null>(null)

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

const newest = (a: AtRecord, b: AtRecord) =>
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

export function StoreProvider({children}: {children: ReactNode}) {
  const [records, setRecords] = useState<AtRecord[]>(() => (seedRecords as AtRecord[]).slice().sort(newest))
  const accounts = useMemo(() => Object.keys(identities), [])
  const viewer = accounts[0]
  const index = useMemo(() => buildIndex(records), [records])

  const createRecord = useCallback(
    (collection: string, value: Record<string, unknown>, rkey?: string) => {
      const type = recordType(collection)
      const key = rkey || (type?.key.startsWith('literal:') ? type.key.slice('literal:'.length) : tid())
      const full = {$type: collection, ...value} as AtRecord['value']
      const record: AtRecord = {uri: `at://${viewer}/${collection}/${key}`, cid: cidForRecord(full), value: full}
      setRecords(prev => [record, ...prev.filter(r => r.uri !== record.uri)].sort(newest))
      return record
    },
    [viewer],
  )

  const store = useMemo<Store>(() => {
    const get = (uri: string) => index.byUri.get(uri)
    const profile = (did: string) => index.byUri.get(`at://${did}/app.certified.actor.profile/self`)
    const handle = (did: string) => identities[did]?.handle ?? did
    return {
      records,
      viewer,
      get,
      resolve: ref => {
        const record = get(ref.uri)
        return record ? {state: 'found', record, cidMatches: record.cid === ref.cid} : {state: 'missing', uri: ref.uri}
      },
      list: collection => index.byCollection.get(collection) ?? [],
      repo: did => index.byRepo.get(did) ?? [],
      accounts,
      handle,
      profile,
      displayName: did => (profile(did)?.value.displayName as string | undefined) || handle(did),
      backlinks: target => index.inbound.get(target) ?? [],
      createRecord,
    }
  }, [records, viewer, index, accounts, createRecord])

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore() {
  const v = useContext(Ctx)
  if (!v) throw new Error('StoreProvider is missing')
  return v
}
