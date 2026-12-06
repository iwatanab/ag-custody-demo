/**
 * The demo network. Every repo's records are loaded from `src/demo/*`: it
 * stands in for the PDSes and for an index, and answers the questions the app
 * asks: a record by AT-URI, the records of a collection or repo, and which
 * records reference a given record or account.
 *
 * One account signs in (an account `src/demo/pds.json` says this app's PDS
 * hosts). Its writes (create, update in place, delete) are kept on the device
 * on top of the demo records, as the PDS would keep them in the repo, and
 * the record a write replaces is kept as an earlier version, as a repo's
 * history does.
 */
import {createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState} from 'react'

import demoHistory from '#/demo/history.json'
import demoIdentities from '#/demo/identities.json'
import pds from '#/demo/pds.json'
import demoRecords from '#/demo/records.json'
import {IS_WEB} from '#/env'
import {recordType} from '#/lexicon'
import {type Inbound, inboundTo, waitingFor} from '#/lib/answers'
import {type AtRecord, parseAtUri, type StrongRef, tid} from '#/lib/at'
import {cidForRecord} from '#/lib/cid'
import {applyWrites, type Backlink, buildIndex, type LocalBlob, revertWrites, type Writes} from '#/lib/repo'
import {checkSignIn, type HostedAccount, type SignInProblem} from '#/lib/session'
import {localBlobs} from '#/state/blobs'
import {read, readNow, write} from '#/state/storage'

export {applyWrites, buildIndex, mentions} from '#/lib/repo'
export type {Backlink} from '#/lib/repo'
/** A record another account wrote that points at the viewer's record or account. */
export type {Inbound}

export type Resolved =
  | {state: 'found'; record: AtRecord; cidMatches: boolean; earlier?: AtRecord}
  | {state: 'missing'; uri: string}

export type {LocalBlob, Writes} from '#/lib/repo'

const EMPTY: Writes = {records: {}, history: [], blobs: {}}

export type Store = {
  records: AtRecord[]
  /** The signed-in account. */
  viewer: string
  get: (uri: string) => AtRecord | undefined
  /** A record as it was at a given CID: the current version or an earlier one. */
  version: (uri: string, cid: string) => AtRecord | undefined
  resolve: (ref: StrongRef) => Resolved
  list: (collection: string) => AtRecord[]
  repo: (did: string) => AtRecord[]
  accounts: string[]
  handle: (did: string) => string
  profile: (did: string) => AtRecord | undefined
  displayName: (did: string) => string
  backlinks: (target: string) => Backlink[]
  /** Records other accounts wrote that reference the viewer's records or account (src/lib/answers.ts, `inboundTo`). */
  inbound: () => Inbound[]
  /** Of those, the ones that wait for the viewer's answer and have none, newest first. */
  waiting: () => Inbound[]
  /** When the viewer last opened its notifications; what came after is new. */
  seenAt?: string
  /** Notes that the viewer has opened its notifications now. */
  markSeen: () => void
  createRecord: (collection: string, value: Record<string, unknown>, rkey?: string) => AtRecord
  putRecord: (uri: string, value: Record<string, unknown>) => AtRecord
  deleteRecord: (uri: string) => void
  addBlob: (blob: LocalBlob, cid: string) => void
  localBlob: (cid: string) => LocalBlob | undefined
  /** How many records the viewer has written on this device. */
  writeCount: number
  /** The device's writes as they are now, to return to with `revert`. */
  checkpoint: () => Writes
  /** Puts the given records back as a checkpoint had them: undo. */
  revert: (checkpoint: Writes, uris: string[]) => void
  resetWrites: () => void
}

const identities = demoIdentities as Record<string, {handle: string}>
const DEMO_URIS = new Set((demoRecords as AtRecord[]).map(r => r.uri))
const Ctx = createContext<Store | null>(null)

const WRITES_KEY = 'repo.writes'
const SESSION_KEY = 'session'
const SEEN_KEY = 'notifications.seen'
/** When each hosted account last opened its notifications, as the demo PDS keeps it. */
const SEEN = (pds as {seen?: Record<string, string>}).seen ?? {}

/**
 * The accounts this app's PDS hosts, with their handles and passwords. A real
 * PDS keeps only a salted hash of each password; this demo PDS shows its
 * passwords on the sign-in screen, so it keeps them as they are.
 */
const passwords = (pds as {passwords?: Record<string, string>}).passwords ?? {}
export const HOSTED: HostedAccount[] = (pds.accounts as string[]).map(did => ({did, handle: identities[did]?.handle ?? did, password: passwords[did] ?? ''}))

type Session = {did: string} | null
type SessionApi = {session: Session; signIn: (handle: string, password: string) => SignInProblem | null; signOut: () => void; ready: boolean}
const SessionCtx = createContext<SessionApi | null>(null)

export function SessionProvider({children}: {children: ReactNode}) {
  const [session, setSession] = useState<Session>(() => readNow<Session>(SESSION_KEY) ?? null)
  const [ready, setReady] = useState(IS_WEB)
  useEffect(() => {
    read<Session>(SESSION_KEY).then(s => {
      if (s !== undefined) setSession(s)
      setReady(true)
    })
  }, [])
  const api = useMemo<SessionApi>(
    () => ({
      session,
      ready,
      signIn: (handle, password) => {
        const result = checkSignIn(HOSTED, handle, password)
        if (!('did' in result)) return result
        setSession({did: result.did})
        write(SESSION_KEY, {did: result.did})
        return null
      },
      signOut: () => {
        setSession(null)
        write(SESSION_KEY, null)
      },
    }),
    [session, ready],
  )
  return <SessionCtx.Provider value={api}>{children}</SessionCtx.Provider>
}

export function useSession() {
  const v = useContext(SessionCtx)
  if (!v) throw new Error('SessionProvider is missing')
  return v
}

export function StoreProvider({viewer, children}: {viewer: string; children: ReactNode}) {
  const [writes, setWrites] = useState<Writes>(() => readNow<Writes>(WRITES_KEY) ?? EMPTY)
  const [hydrated, setHydrated] = useState(IS_WEB)
  useEffect(() => {
    read<Writes>(WRITES_KEY).then(w => {
      if (w) setWrites(w)
      setHydrated(true)
    })
  }, [])
  const seenKey = `${SEEN_KEY}.${viewer}`
  const [seenAt, setSeenAt] = useState<string | undefined>(() => readNow<string>(seenKey) ?? SEEN[viewer])
  useEffect(() => {
    if (!IS_WEB) read<string>(seenKey).then(s => s && setSeenAt(s))
  }, [seenKey])
  const markSeen = useCallback(() => {
    const now = new Date().toISOString()
    setSeenAt(now)
    write(seenKey, now)
  }, [seenKey])
  const update = useCallback((f: (w: Writes) => Writes) => {
    setWrites(prev => {
      const next = f(prev)
      write(WRITES_KEY, next)
      return next
    })
  }, [])

  const records = useMemo(() => applyWrites(demoRecords as AtRecord[], writes), [writes])
  for (const [cid, b] of Object.entries(writes.blobs)) if (!localBlobs.has(cid)) localBlobs.set(cid, b)
  const accounts = useMemo(() => Object.keys(identities), [])
  const index = useMemo(() => buildIndex(records), [records])
  const history = useMemo(() => {
    const m = new Map<string, AtRecord>()
    for (const h of [...(demoHistory as {uri: string; cid: string; value: AtRecord['value']}[]), ...writes.history])
      m.set(`${h.uri} ${h.cid}`, {uri: h.uri, cid: h.cid, value: h.value})
    return m
  }, [writes.history])

  const createRecord = useCallback(
    (collection: string, value: Record<string, unknown>, rkey?: string) => {
      const type = recordType(collection)
      const key = rkey || (type?.key.startsWith('literal:') ? type.key.slice('literal:'.length) : tid())
      const full = {$type: collection, ...value} as AtRecord['value']
      const record: AtRecord = {uri: `at://${viewer}/${collection}/${key}`, cid: cidForRecord(full), value: full}
      update(w => {
        const previous = index.byUri.get(record.uri)
        return {
          ...w,
          records: {...w.records, [record.uri]: record},
          history: previous ? [...w.history, previous] : w.history,
        }
      })
      return record
    },
    [viewer, update, index],
  )

  const putRecord = useCallback(
    (uri: string, value: Record<string, unknown>) => {
      const {collection, rkey} = parseAtUri(uri)
      return createRecord(collection, value, rkey)
    },
    [createRecord],
  )

  const deleteRecord = useCallback(
    (uri: string) => {
      update(w => {
        const previous = index.byUri.get(uri)
        const history = previous ? [...w.history, previous] : w.history
        // A record only this device wrote leaves no trace; a demo record is
        // marked deleted over the demo data.
        if (!DEMO_URIS.has(uri)) {
          const {[uri]: _, ...records} = w.records
          return {...w, records, history}
        }
        return {...w, records: {...w.records, [uri]: null}, history}
      })
    },
    [update, index],
  )

  // What refers to the viewer, and what of it waits for the viewer's answer
  // (src/lib/answers.ts): computed once per change, read by the nav's counts,
  // Home, the right rail and Notifications.
  const inboundList = useMemo(() => inboundTo(viewer, {get: uri => index.byUri.get(uri), repo: did => index.byRepo.get(did) ?? [], backlinks: t => index.inbound.get(t) ?? []}), [index, viewer])
  const waitingList = useMemo(() => {
    const open = new Set(waitingFor(viewer, inboundList.map(n => n.record), {get: uri => index.byUri.get(uri), repo: did => index.byRepo.get(did) ?? []}).map(r => r.uri))
    return inboundList.filter(n => open.has(n.record.uri))
  }, [index, viewer, inboundList])

  const store = useMemo<Store>(() => {
    const get = (uri: string) => index.byUri.get(uri)
    const profile = (did: string) => index.byUri.get(`at://${did}/app.certified.actor.profile/self`)
    const handle = (did: string) => identities[did]?.handle ?? did
    const version = (uri: string, cid: string) => {
      const current = get(uri)
      return current?.cid === cid ? current : history.get(`${uri} ${cid}`)
    }
    return {
      records,
      viewer,
      get,
      version,
      resolve: ref => {
        const record = get(ref.uri)
        if (!record) {
          const earlier = history.get(`${ref.uri} ${ref.cid}`)
          return earlier ? {state: 'found', record: earlier, cidMatches: true} : {state: 'missing', uri: ref.uri}
        }
        if (record.cid === ref.cid) return {state: 'found', record, cidMatches: true}
        return {state: 'found', record, cidMatches: false, earlier: history.get(`${ref.uri} ${ref.cid}`)}
      },
      list: collection => index.byCollection.get(collection) ?? [],
      repo: did => index.byRepo.get(did) ?? [],
      accounts,
      handle,
      profile,
      displayName: did => (profile(did)?.value.displayName as string | undefined) || handle(did),
      backlinks: target => index.inbound.get(target) ?? [],
      waiting: () => waitingList,
      inbound: () => {
        return inboundList
      },
      seenAt,
      markSeen,
      createRecord,
      putRecord,
      deleteRecord,
      addBlob: (blob, cid) => update(w => ({...w, blobs: {...w.blobs, [cid]: blob}})),
      localBlob: cid => writes.blobs[cid],
      writeCount: Object.keys(writes.records).length,
      checkpoint: () => writes,
      revert: (cp, uris) => update(w => revertWrites(w, cp, uris)),
      resetWrites: () => update(() => EMPTY),
    }
  }, [records, viewer, index, accounts, history, createRecord, putRecord, deleteRecord, update, writes, inboundList, waitingList, seenAt, markSeen])

  if (!hydrated) return null
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore() {
  const v = useContext(Ctx)
  if (!v) throw new Error('StoreProvider is missing')
  return v
}
