/**
 * Every route in the app, built in one place. Each route is a file under
 * `src/app` (expo-router), and each has one builder here: tests/routes.test.ts
 * checks the builders and the files against each other, and
 * tests/architecture.test.ts fails on a route written out anywhere else. So a
 * link cannot point at a route that does not exist, and moving a route is a
 * change to this file and the route file only.
 *
 * Record routes mirror AT-URIs: `at://{did}/{collection}/{rkey}` opens
 * `/at/{did}/{collection}/{rkey}`, `?cid=` asks for one version of it, and
 * `/edit` updates it. An account is `/at/{did}`.
 *
 * Explore's views take a scope, `of`: the AT-URI of a record or a collection,
 * or an account's DID (src/lib/scope.ts). Without one they show the signed-in
 * account's. A view keeps its scope when you switch to another.
 */
import {parseAtUri} from '#/lib/at'

/** A record, a collection or an account, as Explore's views take it. */
export type Scope = {of?: string}
/** A metric and its unit, as measurements are grouped (src/lib/scope.ts). */
export type MetricKey = {metric: string; unit: string}
/** Where a conversation lives: the space's authority and key. */
export type SpaceAddress = {authority: string; key: string}

/** `?a=1&b=2` from the parameters given, in order, leaving out empty ones. */
export function query(params: Record<string, string | undefined>): string {
  const parts = Object.entries(params)
    .filter((e): e is [string, string] => !!e[1])
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
  return parts.length ? `?${parts.join('&')}` : ''
}

/** A record's path, as its AT-URI is: repo, collection, record key. */
function recordPath(uri: string) {
  const {repo, collection, rkey} = parseAtUri(uri)
  return `/at/${repo}/${collection}/${encodeURIComponent(rkey)}`
}

export const routes = {
  /** What waits for your answer, and the work you are tied to. */
  home: () => '/',

  /** Explore: search the network, from a query if given. */
  search: (q?: string) => `/search${query({q})}`,
  /** Explore: a scope's locations on a map, shaded by a metric if given, one location selected if `focus`. */
  map: ({of, metric, focus}: Scope & {metric?: MetricKey; focus?: string} = {}) => `/locations${query({metric: metric?.metric, unit: metric?.unit, of, focus})}`,
  /** Explore: a scope's records by the dates they give. */
  byDate: ({of}: Scope = {}) => `/timeline${query({of})}`,
  /** Explore: a scope's measurements, or one metric's series. */
  measurements: ({of, metric}: Scope & {metric?: MetricKey} = {}) => `/measurements${query({metric: metric?.metric, unit: metric?.unit, of})}`,
  /** Explore: every collection on the network. */
  collections: () => '/collections',

  /** An account: its profile and its repo, on one tab, or narrowed to one collection. */
  account: (did: string, {tab, collection}: {tab?: 'work' | 'about' | 'records'; collection?: string} = {}) => `/at/${did}${query({tab, collection})}`,
  /** A record, or one version of it by CID. */
  record: (uri: string, cid?: string) => `${recordPath(uri)}${query({cid})}`,
  /** Update a record in your own repo. */
  edit: (uri: string) => `${recordPath(uri)}/edit`,
  /** Choose a type of record to write, about a record or an account if given. */
  compose: ({about}: {about?: string} = {}) => `/new${query({about})}`,
  /** Write a record of one type, about a record (at a version) or an account if given. */
  composeType: (nsid: string, {about, cid}: {about?: string; cid?: string} = {}) => `/new/${nsid}${query({about, cid})}`,

  /** Your conversations, choosing one to share a record in if given. */
  chat: ({share}: {share?: string} = {}) => `/messages${query({share})}`,
  /** One conversation, with a record ready to send if given. */
  conversation: (space: SpaceAddress, {share}: {share?: string} = {}) => `/messages/${space.authority}/${space.key}${query({share})}`,
  /** Start a conversation, with an account if given, sharing a record if given. */
  newChat: ({to, share}: {to?: string; share?: string} = {}) => `/messages/new${query({to, share})}`,
  /** Everything written about you and your records. */
  notifications: ({tab}: {tab?: 'all' | 'answer'} = {}) => `/notifications${query({tab})}`,

  /** Every record type and property, from the lexicons. */
  lexicons: () => '/lexicons',
  /** One lexicon. */
  lexicon: (nsid: string) => `/lexicons/${nsid}`,
  /** Appearance, your data on this device, and the session. */
  settings: () => '/settings',
}

export type RouteName = keyof typeof routes

/** Whether `path` is the route `base` or a route under it. */
export const isUnder = (path: string, base: string) => path === base || path.startsWith(`${base}/`) || path.startsWith(`${base}?`)
