import {describe, expect, it} from 'vitest'

import records from '../src/demo/records.json'
import pds from '../src/demo/pds.json'
import {type AtRecord} from '#/lib/at'
import {fitView, fromWorld, tilesFor, toScreen, toWorld, zoomAt} from '#/lib/mercator'
import {buildIndex} from '#/lib/repo'
import {fundingTotals, locationsIn, measurementsIn, metricGroups, receiptsIn, scopeRecords, valueByLocation} from '#/lib/scope'

const all = records as AtRecord[]
const index = buildIndex(all)
const store = {get: (u: string) => index.byUri.get(u), repo: (d: string) => index.byRepo.get(d) ?? [], backlinks: (t: string) => index.inbound.get(t) ?? []}
const viewer = pds.accounts[0]
const ofType = (t: string) => all.filter(r => r.value.$type === t)

describe('web mercator', () => {
  it('round-trips positions and puts the origin at the centre', () => {
    expect(toWorld([0, 0])).toEqual([0.5, 0.5])
    const [lon, lat] = fromWorld(toWorld([-93.5, 41.98]))
    expect(lon).toBeCloseTo(-93.5, 6)
    expect(lat).toBeCloseTo(41.98, 6)
  })
  it('fits positions inside the padded screen', () => {
    const pts: [number, number][] = [[10, 10], [10.02, 10.01]]
    const v = fitView(pts, 400, 300, 20, 18)
    for (const p of pts) {
      const [x, y] = toScreen(v, 400, 300, toWorld(p))
      expect(x).toBeGreaterThanOrEqual(19.9)
      expect(x).toBeLessThanOrEqual(380.1)
      expect(y).toBeGreaterThanOrEqual(19.9)
      expect(y).toBeLessThanOrEqual(280.1)
    }
  })
  it('keeps the point under the cursor when zooming', () => {
    const v = {cx: 0.3, cy: 0.4, zoom: 10}
    const before = [0.3 + (50 - 200) / (256 * 2 ** 10), 0.4]
    const z = zoomAt(v, 1, 400, 300, 50, 150)
    expect(toScreen(z, 400, 300, before as [number, number])[0]).toBeCloseTo(50, 6)
  })
  it('covers the screen with tiles, capped at the provider zoom', () => {
    const tiles = tilesFor({cx: 0.24, cy: 0.37, zoom: 17.2}, 600, 400, 16)
    expect(tiles.every(t => t.z === 16)).toBe(true)
    expect(Math.min(...tiles.map(t => t.left))).toBeLessThanOrEqual(0)
    expect(Math.max(...tiles.map(t => t.left + t.size))).toBeGreaterThanOrEqual(600)
    expect(Math.min(...tiles.map(t => t.top))).toBeLessThanOrEqual(0)
    expect(Math.max(...tiles.map(t => t.top + t.size))).toBeGreaterThanOrEqual(400)
  })
})

describe('scopes', () => {
  const collection = ofType('org.hypercerts.collection').find(c => c.uri.includes(viewer))!
  it('covers a collection and its items, and a whole repo', () => {
    expect(scopeRecords(collection.uri, store).length).toBe(1 + collection.value.items.length)
    expect(scopeRecords(viewer, store).length).toBe(store.repo(viewer).length)
  })
  it('gathers more locations and measurements at wider scopes', () => {
    const item = collection.value.items[0].itemIdentifier.uri
    expect(locationsIn(collection.uri, store).length).toBeGreaterThanOrEqual(locationsIn(item, store).length)
    expect(measurementsIn(collection.uri, store).length).toBeGreaterThan(measurementsIn(item, store).length)
    const location = ofType('app.certified.location')[0]
    expect(locationsIn(location.uri, store).map(l => l.uri)).toEqual([location.uri])
  })
  it('groups measurements by metric and unit', () => {
    const groups = metricGroups(measurementsIn(collection.uri, store))
    expect(groups.length).toBeGreaterThan(2)
    for (const g of groups) {
      expect(new Set(g.records.map(r => `${r.value.metric}|${r.value.unit}`)).size).toBe(1)
      expect(g.min).toBeLessThanOrEqual(g.max)
    }
    const located = groups.find(g => valueByLocation(g).size > 1)
    expect(located).toBeTruthy()
  })
  it('sums funding receipts per currency', () => {
    const totals = fundingTotals(receiptsIn(viewer, store))
    const expected = ofType('org.hypercerts.funding.receipt').filter(r => r.value.to?.did === viewer).reduce((s, r) => s + Number(r.value.amount), 0)
    expect(totals[0].amount).toBeCloseTo(expected, 2)
    expect(totals[0].count).toBeGreaterThan(0)
  })
})

import {shapeAt} from '#/lib/hit'

describe('pressing the map', () => {
  const view = fitView([[0, 0], [1, 1]], 400, 400, 0, 18)
  const square = {id: 'big', kind: 'polygon' as const, coords: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]] as [number, number][]]}
  const inner = {id: 'small', kind: 'polygon' as const, coords: [[[0.4, 0.4], [0.6, 0.4], [0.6, 0.6], [0.4, 0.6], [0.4, 0.4]] as [number, number][]]}
  const point = {id: 'point', kind: 'point' as const, coords: [[[0.5, 0.5] as [number, number]]]}
  it('prefers a point, then the smallest polygon, and misses outside', () => {
    expect(shapeAt([square, inner, point], view, 400, 400, 200, 200)).toBe('point')
    expect(shapeAt([square, inner], view, 400, 400, 200, 200)).toBe('small')
    expect(shapeAt([square, inner], view, 400, 400, 40, 40)).toBe('big')
    expect(shapeAt([inner], view, 400, 400, 40, 40)).toBeUndefined()
  })
})

import {measurementsCsv, toCsv} from '#/lib/csv'
import {timelineIn} from '#/lib/scope'

describe('taking records away and reading them by date', () => {
  it('quotes CSV cells that need it', () => {
    expect(toCsv(['a', 'b'], [['x, y', 'say "hi"'], [1, ['p', 'q']]])).toBe('a,b\r\n"x, y","say ""hi"""\r\n1,p; q\r\n')
  })
  it('writes one row per measurement with the lexicon property names', () => {
    const ms = ofType('org.hypercerts.context.measurement').slice(0, 3)
    const lines = measurementsCsv(ms, () => undefined).trim().split('\r\n')
    expect(lines[0].split(',').slice(0, 3)).toEqual(['metric', 'unit', 'value'])
    expect(lines.length).toBe(4)
  })
  it('orders a scope by date, newest first, with each record once', () => {
    const months = timelineIn(viewer, store)
    const flat = months.flatMap(m => m.records)
    expect(new Set(flat.map(r => r.uri)).size).toBe(flat.length)
    expect(flat.length).toBeGreaterThan(store.repo(viewer).length)
    const dates = flat.map(r => String(r.value.createdAt))
    expect(dates).toEqual(dates.slice().sort().reverse())
    expect(months.map(m => m.month)).toEqual(months.map(m => m.month).slice().sort().reverse())
  })
})

import {geometryOf, locationShapes} from '#/lib/geometry'
import {tileUrl} from '#/lib/tiles'

describe('locations as shapes', () => {
  it('reads decimal coordinates as latitude, longitude', () => {
    expect(geometryOf('coordinate-decimal', {string: '-37.81, 144.96'})).toEqual([{kind: 'point', coords: [[[144.96, -37.81]]]}])
    expect(geometryOf('coordinate-decimal', {string: 'not, numbers'})).toBeUndefined()
  })
  it('reads GeoJSON geometries, features and collections', () => {
    const ring = [[0, 0], [1, 0], [1, 1], [0, 0]]
    expect(geometryOf('geojson', {string: JSON.stringify({type: 'Polygon', coordinates: [ring]})})).toEqual([{kind: 'polygon', coords: [ring]}])
    const collection = {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Point', coordinates: [2, 3]}}, {type: 'Feature', geometry: {type: 'LineString', coordinates: [[0, 0], [1, 1]]}}]}
    expect(geometryOf('geojson', {string: JSON.stringify(collection)})?.map(s => s.kind)).toEqual(['point', 'line'])
    expect(geometryOf('geojson-point', {string: JSON.stringify({type: 'Point', coordinates: [2, 3]})})).toEqual([{kind: 'point', coords: [[[2, 3]]]}])
  })
  it('has no shape for other location types or for text that does not parse', () => {
    expect(geometryOf('h3', {string: '8928308280fffff'})).toBeUndefined()
    expect(geometryOf('geojson', {string: '{not json'})).toBeUndefined()
    expect(geometryOf('geojson', {uri: 'https://example.org/shape.geojson'})).toBeUndefined()
  })
  it('keys each shape by its record, and names it by the record', () => {
    const uri = 'at://did:plc:x/app.certified.location/1'
    const value = {locationType: 'geojson', location: {string: JSON.stringify({type: 'MultiPoint', coordinates: [[0, 0], [1, 1]]})}, name: 'Gate'}
    expect(locationShapes([{uri, value}]).map(s => [s.id, s.label])).toEqual([[uri, 'Gate'], [`${uri}#1`, 'Gate']])
  })
  it('places a tile in the imagery template', () => {
    expect(tileUrl(3, 4, 5)).toContain('3')
    expect(tileUrl(3, 4, 5)).not.toMatch(/\{[zxy]\}/)
  })
})
