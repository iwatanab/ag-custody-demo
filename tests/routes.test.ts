/**
 * Routes (src/lib/routes.ts) against the route files (src/app): every link a
 * builder makes opens a route file, and every route file is reached by a
 * builder. Renaming or adding a route without the other side fails here.
 */
import {readdirSync, statSync} from 'node:fs'
import {join, relative} from 'node:path'
import {describe, expect, it} from 'vitest'

import {placeOf} from '#/lib/nav'
import {isUnder, query, type RouteName, routes} from '#/lib/routes'

const APP = join(__dirname, '..', 'src', 'app')

function files(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [relative(APP, path)]
  })
}

/** A route file as the paths it serves: `at/[repo]/index.tsx` serves `/at/{anything}`. */
function patternOf(file: string) {
  const parts = file
    .replace(/\.tsx$/, '')
    .split('/')
    .filter(p => p !== 'index')
  const source = parts.map(p => (/^\[.+\]$/.test(p) ? '[^/]+' : p.replace(/\./g, '\\.'))).join('/')
  return {file, dynamic: parts.filter(p => p.startsWith('[')).length, re: new RegExp(`^/${source}$`)}
}

const ROUTE_FILES = files(APP).filter(f => !f.startsWith('_'))
const PATTERNS = ROUTE_FILES.map(patternOf)

/** The route file a path opens, preferring static segments over dynamic ones, as expo-router does. */
function fileFor(href: string) {
  const path = href.split('?')[0]
  const hits = PATTERNS.filter(p => p.re.test(path)).sort((x, y) => x.dynamic - y.dynamic)
  return hits[0]?.file
}

const did = 'did:plc:abc234'
const uri = `at://${did}/org.hypercerts.claim.activity/3kabc`
const space = {authority: did, key: '3kchat'}

/** Every builder, called every way it is called in the app. */
const CALLS: Record<RouteName, string[]> = {
  home: [routes.home()],
  search: [routes.search(), routes.search('two words')],
  map: [routes.map(), routes.map({of: uri}), routes.map({of: did, metric: {metric: 'Metric', unit: 'u'}, focus: uri})],
  byDate: [routes.byDate(), routes.byDate({of: did})],
  measurements: [routes.measurements(), routes.measurements({of: uri, metric: {metric: 'Metric', unit: 'u'}})],
  collections: [routes.collections()],
  account: [routes.account(did), routes.account(did, {tab: 'records', collection: 'org.hypercerts.claim.activity'})],
  record: [routes.record(uri), routes.record(uri, 'bafyreiabc')],
  edit: [routes.edit(uri)],
  compose: [routes.compose(), routes.compose({about: uri})],
  composeType: [routes.composeType('org.hypercerts.context.evaluation'), routes.composeType('org.hypercerts.context.evaluation', {about: uri, cid: 'bafyreiabc'})],
  chat: [routes.chat(), routes.chat({share: uri})],
  conversation: [routes.conversation(space), routes.conversation(space, {share: uri})],
  newChat: [routes.newChat(), routes.newChat({to: did, share: uri})],
  notifications: [routes.notifications(), routes.notifications({tab: 'answer'})],
  lexicons: [routes.lexicons()],
  lexicon: [routes.lexicon('org.hypercerts.claim.activity')],
  settings: [routes.settings()],
}

describe('routes', () => {
  it('has calls here for every builder', () => {
    expect(Object.keys(CALLS).sort()).toEqual(Object.keys(routes).sort())
  })

  it('opens a route file for every link a builder makes', () => {
    for (const [name, hrefs] of Object.entries(CALLS)) for (const href of hrefs) expect(fileFor(href), `${name}: ${href}`).toBeDefined()
  })

  it('reaches every route file from a builder', () => {
    const reached = new Set(Object.values(CALLS).flat().map(fileFor))
    for (const file of ROUTE_FILES) expect(reached.has(file), `src/app/${file}`).toBe(true)
  })

  it('opens the file each builder is named for', () => {
    expect(fileFor(routes.newChat())).toBe('messages/new.tsx')
    expect(fileFor(routes.conversation(space))).toBe('messages/[authority]/[key].tsx')
    expect(fileFor(routes.edit(uri))).toBe('at/[repo]/[collection]/[rkey]/edit.tsx')
    expect(fileFor(routes.record(uri))).toBe('at/[repo]/[collection]/[rkey]/index.tsx')
    expect(fileFor(routes.account(did))).toBe('at/[repo]/index.tsx')
    expect(fileFor(routes.composeType('org.hypercerts.claim.activity'))).toBe('new/[nsid].tsx')
  })

  it('mirrors AT-URIs, encoding the record key', () => {
    expect(routes.record(uri)).toBe(`/at/${did}/org.hypercerts.claim.activity/3kabc`)
    expect(routes.record(`at://${did}/app.certified.actor.profile/self`, 'bafy')).toBe(`/at/${did}/app.certified.actor.profile/self?cid=bafy`)
    expect(routes.record(`at://${did}/org.hypercerts.claim.activity/a:b`)).toBe(`/at/${did}/org.hypercerts.claim.activity/a%3Ab`)
  })

  it('keeps a scope and a metric in the query, leaving out what is not given', () => {
    expect(routes.measurements({of: uri, metric: {metric: 'A metric', unit: '%'}})).toBe(`/measurements?metric=A%20metric&unit=%25&of=${encodeURIComponent(uri)}`)
    expect(routes.map({})).toBe('/locations')
    expect(query({a: undefined, b: '', c: 'x y'})).toBe('?c=x%20y')
  })

  it('tells a route from one that only starts with its letters', () => {
    expect(isUnder('/messages', routes.chat())).toBe(true)
    expect(isUnder('/messages/new', routes.chat())).toBe(true)
    expect(isUnder('/messages?share=x', routes.chat())).toBe(true)
    expect(isUnder('/messageboard', routes.chat())).toBe(false)
  })

  it('puts every route in a place, or none, from the same builders', () => {
    const viewer = did
    expect(placeOf(routes.home(), viewer)).toBe('home')
    for (const href of [routes.search(), routes.map(), routes.byDate(), routes.measurements(), routes.collections()]) expect(placeOf(href, viewer)).toBe('explore')
    expect(placeOf(routes.chat(), viewer)).toBe('chat')
    expect(placeOf(routes.conversation(space), viewer)).toBe('chat')
    expect(placeOf(routes.notifications(), viewer)).toBe('notifications')
    expect(placeOf(routes.account(viewer), viewer)).toBe('profile')
    expect(placeOf(routes.record(uri), viewer)).toBe('profile')
    expect(placeOf(routes.lexicons(), viewer)).toBe('lexicons')
    expect(placeOf(routes.settings(), viewer)).toBe('settings')
    expect(placeOf(routes.compose(), viewer)).toBeUndefined()
  })
})
