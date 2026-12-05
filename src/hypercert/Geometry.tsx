/**
 * Draws an `app.certified.location` whose `location` holds coordinates or
 * GeoJSON: the shape alone, fitted to the box, with no base map. Other
 * location types (address, H3, geohash) are shown as text by the caller.
 */
import Svg, {Circle, Path, Rect, Text as SvgText} from 'react-native-svg'
import {useState} from 'react'
import {View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {type MapShape} from '#/components/Map/MapCanvas'

type Pos = [number, number]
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

export function GeometryPreview({shapes, height = 120}: {shapes: Shape[]; height?: number}) {
  const t = useTheme()
  const [measured, setMeasured] = useState(0)
  const W = measured || 300
  const H = height
  const pts = shapes.flatMap(s => s.coords.flat())
  if (!pts.length) return null
  const lons = pts.map(p => p[0])
  const lats = pts.map(p => p[1])
  const midLat = ((Math.min(...lats) + Math.max(...lats)) / 2) * (Math.PI / 180)
  // Equirectangular projection, scaled so a degree of longitude keeps its true width.
  const xs = lons.map(l => l * Math.cos(midLat))
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...lats)
  const maxY = Math.max(...lats)
  const spanX = Math.max(maxX - minX, 1e-6)
  const spanY = Math.max(maxY - minY, 1e-6)
  const pad = 18
  const scale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY)
  const single = pts.length === 1
  const project = ([lon, lat]: Pos) => {
    if (single) return [W / 2, H / 2]
    const x = lon * Math.cos(midLat)
    return [pad + (x - minX) * scale + (W - pad * 2 - spanX * scale) / 2, H - pad - (lat - minY) * scale - (H - pad * 2 - spanY * scale) / 2]
  }
  const d = (ring: Pos[], close: boolean) =>
    ring.map((p, i) => `${i ? 'L' : 'M'}${project(p).map(n => n.toFixed(1)).join(' ')}`).join(' ') + (close ? ' Z' : '')
  const stroke = t.palette.primary_500
  return (
    <View
      onLayout={e => setMeasured(Math.round(e.nativeEvent.layout.width))}
      style={[a.rounded_md, a.overflow_hidden, a.border, t.atoms.border_contrast_low]}
      accessibilityRole="image"
      accessibilityLabel={shapes.some(s => s.label) ? `Map of ${shapes.map(s => s.label).filter(Boolean).join(', ')}` : 'Location shape'}>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
        <Rect x={0} y={0} width={W} height={H} fill={t.palette.contrast_25} />
        {[0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].map(f => (
          <Path key={`v${f}`} d={`M${W * f} 0 L${W * f} ${H}`} stroke={t.palette.contrast_100} strokeWidth={1} />
        ))}
        {[0.33, 0.66].map(f => (
          <Path key={`h${f}`} d={`M0 ${H * f} L${W} ${H * f}`} stroke={t.palette.contrast_100} strokeWidth={1} />
        ))}
        {shapes.map((s, i) => {
          if (s.kind === 'polygon') {
            return <Path key={i} d={s.coords.map(r => d(r, true)).join(' ')} fill={t.palette.primary_100} fillRule="evenodd" stroke={stroke} strokeWidth={2} />
          }
          if (s.kind === 'line') {
            return s.coords.map((r, j) => <Path key={`${i}-${j}`} d={d(r, false)} fill="none" stroke={stroke} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />)
          }
          const [x, y] = project(s.coords[0][0])
          return <Circle key={i} cx={x} cy={y} r={6} fill={stroke} stroke={t.palette.white} strokeWidth={2} />
        })}
        {shapes.map((s, i) => {
          if (!s.label) return null
          const ring = s.coords[0] ?? []
          const ps = ring.map(project)
          const cx = ps.reduce((n, p) => n + p[0], 0) / (ps.length || 1)
          const cy = ps.reduce((n, p) => n + p[1], 0) / (ps.length || 1) + (s.kind === 'point' ? -12 : 4)
          return (
            <SvgText
              key={`label${i}`}
              x={cx}
              y={cy}
              fontSize={11}
              fontWeight="600"
              textAnchor="middle"
              fill={t.atoms.text.color as string}
              stroke={t.palette.contrast_25}
              strokeWidth={3}
              {...({paintOrder: 'stroke'} as {})}
              fontFamily="InterVariable, -apple-system, sans-serif">
              {s.label}
            </SvgText>
          )
        })}
      </Svg>
    </View>
  )
}

/** The drawable shapes of location records, each named by the record's `name` and keyed by its AT-URI. */
export function locationShapes(records: {uri: string; value: Record<string, any>}[]): MapShape[] {
  return records.flatMap(r =>
    (geometryOf(r.value.locationType, r.value.location) ?? []).map((s, i) => ({...s, id: i ? `${r.uri}#${i}` : r.uri, label: r.value.name as string | undefined})),
  )
}
