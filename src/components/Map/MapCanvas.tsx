/**
 * Draws a map for a given view: imagery tiles (or a plain backdrop), then
 * shapes with their labels. It holds no state and no gestures; MapPreview
 * and InteractiveMap decide the view. Built from Image and SVG only, so it
 * runs unchanged on web, iOS and Android.
 */
import {memo} from 'react'
import {Image, View} from 'react-native'
import Svg, {Circle, G, Path, Text as SvgText} from 'react-native-svg'

import {atoms as a, useTheme} from '#/alf'
import {RECORD_CONTENT} from '#/alf/tones'
import {Text} from '#/components/Typography'
import {type MapView, type Pos, tilesFor, toScreen, toWorld} from '#/lib/mercator'
import {IMAGERY, tileUrl} from '#/lib/tiles'

export type MapLayer = 'satellite' | 'plain'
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

const FONT = 'InterVariable, Inter, -apple-system, sans-serif'

export const MapCanvas = memo(function MapCanvas({
  view,
  width,
  height,
  shapes,
  layer,
  selected,
  onPressShape,
}: {
  view: MapView
  width: number
  height: number
  shapes: MapShape[]
  layer: MapLayer
  selected?: string
  onPressShape?: (id: string) => void
}) {
  const t = useTheme()
  const imagery = layer === 'satellite'
  const tiles = imagery ? tilesFor(view, width, height, IMAGERY.maxZoom) : []
  const at = (p: Pos) => toScreen(view, width, height, toWorld(p))
  const d = (ring: Pos[], close: boolean) =>
    ring.map((p, i) => `${i ? 'L' : 'M'}${at(p).map(n => n.toFixed(1)).join(' ')}`).join(' ') + (close ? ' Z' : '')
  // On imagery, shapes are white with a dark casing so they read on any backdrop.
  const ink = imagery ? '#FFFFFF' : t.palette.primary_500
  const casing = imagery ? 'rgba(0,0,0,0.55)' : 'transparent'
  const wash = imagery ? 'rgba(255,255,255,0.14)' : t.palette.primary_100
  const labelInk = imagery ? '#FFFFFF' : (t.atoms.text.color as string)
  const halo = imagery ? 'rgba(0,0,0,0.7)' : t.palette.contrast_25
  const ordered = selected ? [...shapes.filter(s => s.id !== selected), ...shapes.filter(s => s.id === selected)] : shapes

  // Labels: the selected shape first, then larger shapes; one that would
  // overlap a label already placed, or does not fit its shape, is left out.
  const text = {textAnchor: 'middle' as const, fill: labelInk, stroke: halo, strokeWidth: 3, fontFamily: FONT, ...({paintOrder: 'stroke'} as {})}
  type Label = {id: string; cx: number; cy: number; name?: string; value?: string; w: number; h: number; rank: number}
  const candidates: Label[] = []
  for (const s of shapes) {
    const ps = (s.coords[0] ?? []).map(at)
    if (!ps.length || (!s.label && !s.value)) continue
    const xs = ps.map(p => p[0])
    const ys = ps.map(p => p[1])
    const bw = Math.max(...xs) - Math.min(...xs)
    const bh = Math.max(...ys) - Math.min(...ys)
    const on = s.id === selected
    const nameW = (s.label?.length ?? 0) * 6.4 + 8
    const fits = s.kind === 'point' || bw > nameW
    const name = s.label && (fits || on) ? s.label : undefined
    const value = s.value && (bw > 34 || on || s.kind === 'point') ? s.value : undefined
    if (!name && !value) continue
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2 - (s.kind === 'point' ? 18 : 0)
    candidates.push({id: s.id, cx, cy, name, value, w: Math.max(name ? nameW : 0, (value?.length ?? 0) * 7 + 8), h: name && value ? 30 : 16, rank: on ? Infinity : bw * bh})
  }
  const labels: Label[] = []
  for (const c of candidates.sort((x, y) => y.rank - x.rank)) {
    const hit = labels.some(l => Math.abs(l.cx - c.cx) < (l.w + c.w) / 2 && Math.abs(l.cy - c.cy) < (l.h + c.h) / 2)
    if (!hit || c.rank === Infinity) labels.push(c)
  }

  return (
    <View style={[{width, height, backgroundColor: imagery ? '#20262C' : t.palette.contrast_25}, a.overflow_hidden]} {...RECORD_CONTENT}>
      {tiles.map(tile => (
        <Image
          key={`${tile.z}/${tile.x}/${tile.y}/${Math.round(tile.left)}`}
          source={{uri: tileUrl(tile.z, tile.x, tile.y)}}
          style={{position: 'absolute', left: Math.floor(tile.left), top: Math.floor(tile.top), width: Math.ceil(tile.size) + 1, height: Math.ceil(tile.size) + 1}}
          accessibilityIgnoresInvertColors
          {...RECORD_CONTENT}
        />
      ))}
      <Svg width={width} height={height} style={{position: 'absolute', left: 0, top: 0}}>
        {ordered.map(s => {
          const on = s.id === selected
          const press = (onPressShape ? {onPress: () => onPressShape(s.id)} : {}) as {}
          const stroke = on ? (imagery ? '#FFD84D' : t.palette.primary_700) : ink
          if (s.kind === 'polygon') {
            const path = s.coords.map(r => d(r, true)).join(' ')
            return (
              <G key={s.id} {...press}>
                <Path d={path} fill="none" stroke={casing} strokeWidth={on ? 6 : 4} strokeLinejoin="round" />
                <Path d={path} fill={s.fill ?? wash} fillOpacity={s.fill ? (imagery ? 0.82 : 1) : 1} fillRule="evenodd" stroke={stroke} strokeWidth={on ? 3 : 2} strokeLinejoin="round" />
              </G>
            )
          }
          if (s.kind === 'line') {
            return (
              <G key={s.id} {...press}>
                {s.coords.map((r, j) => (
                  <Path key={`c${j}`} d={d(r, false)} fill="none" stroke={casing} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
                ))}
                {s.coords.map((r, j) => (
                  <Path key={j} d={d(r, false)} fill="none" stroke={stroke} strokeWidth={on ? 4 : 3} strokeLinecap="round" strokeLinejoin="round" />
                ))}
              </G>
            )
          }
          const [x, y] = at(s.coords[0][0])
          return (
            <G key={s.id} {...press}>
              <Circle cx={x} cy={y} r={on ? 10 : 8} fill={s.fill ?? (imagery ? '#FFFFFF' : t.palette.primary_500)} stroke={imagery ? 'rgba(0,0,0,0.7)' : t.palette.white} strokeWidth={2} />
              {/* A larger invisible target, so a point is easy to press. */}
              <Circle cx={x} cy={y} r={18} fill="transparent" />
            </G>
          )
        })}
        {labels.map(l => (
          <G key={`l${l.id}`} pointerEvents="none">
            {l.name ? (
              <SvgText x={l.cx} y={l.cy + (l.value ? -3 : 4)} fontSize={11.5} fontWeight="600" {...text}>
                {l.name}
              </SvgText>
            ) : null}
            {l.value ? (
              <SvgText x={l.cx} y={l.cy + (l.name ? 12 : 5)} fontSize={l.name ? 11 : 12} fontWeight="700" {...text}>
                {l.value}
              </SvgText>
            ) : null}
          </G>
        ))}
      </Svg>
    </View>
  )
})

/** The imagery attribution, bottom right, as map libraries place it. */
export function MapAttribution({layer}: {layer: MapLayer}) {
  if (layer !== 'satellite') return null
  return (
    <View pointerEvents="none" style={[a.absolute, {right: 4, bottom: 4, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1}]}>
      <AttributionText>{IMAGERY.attribution}</AttributionText>
    </View>
  )
}
function AttributionText({children}: {children: string}) {
  return <Text style={[{fontSize: 9.5, lineHeight: 13, color: '#FFFFFF'}]}>{children}</Text>
}
