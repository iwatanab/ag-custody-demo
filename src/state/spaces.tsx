/**
 * The signed-in account's conversations (docs/PRINCIPLES.md, 5): atproto
 * spaces it is a member of, loaded from `src/demo/spaces.json`, with the
 * messages it writes on this device kept on top, as its PDS would keep them
 * in its repo in each space. Nothing here joins the public store or its
 * index: search, Explore, profiles and the record pages never see a space.
 * Only spaces the account is a member of are exposed at all.
 *
 * When the account last opened each conversation is kept on the device too,
 * and is what "unread" counts from (with the account's own last message).
 */
import {createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState} from 'react'

import demoSpaces from '#/demo/spaces.json'
import {IS_WEB} from '#/env'
import {type StrongRef, tid} from '#/lib/at'
import {cidForRecord} from '#/lib/cid'
import {
  applySpaceWrites,
  authorOf,
  conversationsOf,
  directWith,
  MESSAGE,
  newConversation,
  NO_SPACE_WRITES,
  parseSpaceUri,
  revertSpaceWrites,
  type Space,
  type SpaceInfo,
  type SpaceRecord,
  type SpaceWrites,
  unreadIn,
} from '#/lib/spaces'
import {read, readNow, write} from '#/state/storage'
import {useStore} from '#/state/store'

export type Chats = {
  /** The viewer's conversations, the most recently active first. */
  conversations: Space[]
  /** A conversation by URI, if the viewer is a member of it. */
  get: (uri: string) => Space | undefined
  /** The direct conversation with one account, if there is one. */
  directWith: (did: string) => Space | undefined
  unread: (space: Space) => SpaceRecord[]
  /** How many conversations have messages the viewer has not read. */
  unreadConversations: number
  /** Writes a message to the viewer's repo in the space. */
  send: (space: SpaceInfo, text: string, embed?: StrongRef) => SpaceRecord
  /** Starts a conversation with these accounts and writes its first message. */
  start: (members: string[], text: string, embed?: StrongRef) => SpaceInfo
  remove: (uri: string) => void
  markRead: (space: Space) => void
  checkpoint: () => SpaceWrites
  revert: (checkpoint: SpaceWrites, uris: string[]) => void
  reset: () => void
  /** Every record the viewer wrote in a space, for its own copy. */
  mine: () => SpaceRecord[]
}

const Ctx = createContext<Chats | null>(null)

export function SpacesProvider({children}: {children: ReactNode}) {
  const {viewer} = useStore()
  const writesKey = `spaces.writes.${viewer}`
  const readKey = `spaces.read.${viewer}`
  const [writes, setWrites] = useState<SpaceWrites>(() => readNow<SpaceWrites>(writesKey) ?? NO_SPACE_WRITES)
  const [readAt, setReadAt] = useState<Record<string, string>>(() => readNow<Record<string, string>>(readKey) ?? {})
  const [hydrated, setHydrated] = useState(IS_WEB)
  useEffect(() => {
    if (IS_WEB) return
    Promise.all([read<SpaceWrites>(writesKey), read<Record<string, string>>(readKey)]).then(([w, r]) => {
      if (w) setWrites(w)
      if (r) setReadAt(r)
      setHydrated(true)
    })
  }, [writesKey, readKey])
  const update = useCallback(
    (f: (w: SpaceWrites) => SpaceWrites) =>
      setWrites(prev => {
        const next = f(prev)
        write(writesKey, next)
        return next
      }),
    [writesKey],
  )

  const all = useMemo(() => applySpaceWrites(demoSpaces as Space[], writes), [writes])
  const conversations = useMemo(() => conversationsOf(viewer, all), [viewer, all])

  const message = useCallback(
    (space: SpaceInfo, text: string, embed?: StrongRef): SpaceRecord => {
      const value = {$type: MESSAGE, text, ...(embed ? {embed: {$type: 'com.atproto.repo.strongRef', uri: embed.uri, cid: embed.cid}} : {}), createdAt: new Date().toISOString()}
      return {uri: `${space.uri}/${viewer}/${MESSAGE}/${tid()}`, cid: cidForRecord(value), value}
    },
    [viewer],
  )

  const chats = useMemo<Chats>(() => {
    const get = (uri: string) => conversations.find(s => s.uri === uri)
    const unread = (space: Space) => unreadIn(space, viewer, readAt[space.uri])
    return {
      conversations,
      get,
      directWith: did => directWith(conversations, viewer, did),
      unread,
      unreadConversations: conversations.filter(s => unread(s).length > 0).length,
      send: (space, text, embed) => {
        const record = message(space, text, embed)
        update(w => ({...w, records: {...w.records, [record.uri]: record}}))
        return record
      },
      start: (members, text, embed) => {
        const existing = members.length === 1 ? directWith(conversations, viewer, members[0]) : undefined
        const space = existing ?? newConversation(viewer, members)
        const record = message(space, text, embed)
        update(w => ({...w, spaces: existing ? w.spaces : {...w.spaces, [space.uri]: space}, records: {...w.records, [record.uri]: record}}))
        return space
      },
      remove: uri => {
        if (parseSpaceUri(uri)?.author !== viewer) return
        update(w => {
          const demo = (demoSpaces as Space[]).some(s => s.records.some(r => r.uri === uri))
          if (demo) return {...w, records: {...w.records, [uri]: null}}
          const {[uri]: _, ...records} = w.records
          return {...w, records}
        })
      },
      markRead: space => {
        setReadAt(prev => {
          const next = {...prev, [space.uri]: new Date().toISOString()}
          write(readKey, next)
          return next
        })
      },
      checkpoint: () => writes,
      revert: (cp, uris) => update(w => revertSpaceWrites(w, cp, uris)),
      reset: () => {
        update(() => NO_SPACE_WRITES)
        setReadAt({})
        write(readKey, undefined)
      },
      mine: () => conversations.flatMap(s => s.records.filter(r => authorOf(r) === viewer)),
    }
  }, [conversations, viewer, readAt, readKey, message, update, writes])

  if (!hydrated) return null
  return <Ctx.Provider value={chats}>{children}</Ctx.Provider>
}

export function useChats() {
  const v = useContext(Ctx)
  if (!v) throw new Error('SpacesProvider is missing')
  return v
}
