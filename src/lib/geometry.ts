/**
 * Shapes from location records (`app.certified.location`): the coordinates
 * or GeoJSON a location holds, parsed into points, lines and polygons that a
 * map can draw. Other location types (an address, H3, a geohash) have no
 * shape here and are shown as text. Pure, with tests.
 */
import {type Pos} from '#/lib/mercator'

/** A shape as a map draws it: keyed (by its record's AT-URI), labelled, and shaded by a value if one is given. */
export type MapShape = {
  id: string
  kind: 'point' | 'line' | 'polygon'
  coords: Pos[][]
  label?: string
  /** A value shown under the label, e.g. a measurement. */
  value?: string
  /** Fill colour when shaded by a value. */
  fill?: string
}

/** A shape as a location holds it: a point, a line or a polygon, in longitude and latitude. */
export type Shape = {kind: 'point' | 'line' | 'polygon'; coords: Pos[][]; label?: string}

/** Parses the inline location string for the types that carry coordinates. */
export function geometryOf(locationType: string, location: unknown): Shape[] | undefined {
  const s = (location as {string?: string})?.string
  if (typeof s !== 'string') return undefined
  try {
    if (locationType === 'coordinate-decimal') {
      const [lat, lon] = s.split(',').map(x => Number(x.trim()))
      return Number.isFinite(lat) && Number.isFinite(lon) ? [{kind: 'point', coords: [[[lon, lat]]]}] : undefined
    }
    if (locationType === 'geojson-point' || locationType === 'geojson') return fromGeoJson(JSON.parse(s))
  } catch {
    return undefined
  }
  return undefined
}

function fromGeoJson(g: any): Shape[] {
  if (!g) return []
  if (g.type === 'Feature') return fromGeoJson(g.geometry)
  if (g.type === 'FeatureCollection') return (g.features ?? []).flatMap(fromGeoJson)
  if (g.type === 'GeometryCollection') return (g.geometries ?? []).flatMap(fromGeoJson)
  if (g.type === 'Point') return [{kind: 'point', coords: [[g.coordinates]]}]
  if (g.type === 'MultiPoint') return g.coordinates.map((c: Pos) => ({kind: 'point', coords: [[c]]}))
  if (g.type === 'LineString') return [{kind: 'line', coords: [g.coordinates]}]
  if (g.type === 'MultiLineString') return [{kind: 'line', coords: g.coordinates}]
  if (g.type === 'Polygon') return [{kind: 'polygon', coords: g.coordinates}]
  if (g.type === 'MultiPolygon') return g.coordinates.map((p: Pos[][]) => ({kind: 'polygon', coords: p}))
  return []
}

/** The drawable shapes of location records, each named by the record's `name` and keyed by its AT-URI. */
export function locationShapes(records: {uri: string; value: Record<string, any>}[]): MapShape[] {
  return records.flatMap(r =>
    (geometryOf(r.value.locationType, r.value.location) ?? []).map((s, i) => ({...s, id: i ? `${r.uri}#${i}` : r.uri, label: r.value.name as string | undefined})),
  )
}
