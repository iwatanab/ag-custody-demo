/**
 * The records that only point at something: like, repost, follow and entity
 * follow (app.certified.feed.*, app.certified.graph.*). They take one press to
 * write and one to take back (docs/PRINCIPLES.md, 11).
 */
import {type AtRecord, parseAtUri} from '#/lib/at'
import {type Store} from '#/state/store'

export const LIKE = 'app.certified.feed.like'
export const REPOST = 'app.certified.feed.repost'
export const FOLLOW = 'app.certified.graph.follow'
export const ENTITY_FOLLOW = 'app.certified.graph.entityFollow'
export const POINTERS = new Set([LIKE, REPOST, FOLLOW, ENTITY_FOLLOW])

type Reader = Pick<Store, 'backlinks' | 'viewer'>

/** Distinct records of a type (or of any type but the pointers) that reference a target. */
export function recordsAbout(store: Reader, target: string, collection?: string): AtRecord[] {
  const seen = new Map<string, AtRecord>()
  for (const b of store.backlinks(target)) {
    const type = b.record.value.$type
    if (collection ? type !== collection : POINTERS.has(type)) continue
    seen.set(b.record.uri, b.record)
  }
  return [...seen.values()]
}

/** The signed-in account's own pointer of a type at a target, if it wrote one. */
export function mineAbout(store: Reader, collection: string, target: string): AtRecord | undefined {
  return recordsAbout(store, target, collection).find(r => parseAtUri(r.uri).repo === store.viewer)
}

/** The value a pointer record holds for its target. */
export function pointerValue(collection: string, target: AtRecord | string): Record<string, unknown> {
  const createdAt = new Date().toISOString()
  if (collection === FOLLOW) return {subject: target as string, createdAt}
  const record = target as AtRecord
  if (collection === ENTITY_FOLLOW) return {subject: {$type: 'app.certified.defs#recordSubject', uri: record.uri}, createdAt}
  return {subject: {uri: record.uri, cid: record.cid}, createdAt}
}

/** Writes the pointer, or deletes it if the account already wrote one. Returns whether it now exists. */
export function togglePointer(store: Store, collection: string, target: AtRecord | string): boolean {
  const key = typeof target === 'string' ? target : target.uri
  const mine = mineAbout(store, collection, key)
  if (mine) {
    store.deleteRecord(mine.uri)
    return false
  }
  store.createRecord(collection, pointerValue(collection, target))
  return true
}

/** Accounts the signed-in account follows. */
export function following(store: Pick<Store, 'repo' | 'viewer'>): Set<string> {
  return new Set(
    store
      .repo(store.viewer)
      .filter(r => r.value.$type === FOLLOW && typeof r.value.subject === 'string')
      .map(r => r.value.subject as string),
  )
}
