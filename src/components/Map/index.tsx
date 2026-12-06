/**
 * Two components over MapCanvas:
 *
 * - MapPreview: still, fitted to its shapes, and one link to the full map.
 *   Used inside pages, where a map that grabs scrolling would get in the way.
 * - InteractiveMap: drag to pan, pinch (or ctrl/⌘ + wheel, or double click,
 *   or the buttons) to zoom, press a shape to select it.
 */
import {useEffect, useMemo, useRef, useState} from 'react'
import {type LayoutChangeEvent, PanResponder, Pressable, View} from 'react-native'

import {atoms as a, useTheme, web} from '#/alf'
import {Expand, Fit, Minus, Plus} from '#/components/icons'
import {Link} from '#/components/Link'
import {MapCanvas, MapAttribution, type MapLayer} from '#/components/Map/MapCanvas'
import {Text} from '#/components/Typography'
import {IS_WEB} from '#/env'
import {type MapShape} from '#/lib/geometry'
import {shapeAt} from '#/lib/hit'
import {fitView, type MapView, panBy, type Pos, zoomAt} from '#/lib/mercator'
import {IMAGERY} from '#/lib/tiles'
import {readNow, write} from '#/state/storage'

export {type MapLayer} from '#/components/Map/MapCanvas'
export {type MapShape} from '#/lib/geometry'

const LAYER_KEY = 'map.layer'
let layerChoice: MapLayer = readNow<MapLayer>(LAYER_KEY) ?? 'satellite'
const listeners = new Set<(l: MapLayer) => void>()

/** The chosen map layer, shared by every map and kept on the device. */
export function useMapLayer(): [MapLayer, (l: MapLayer) => void] {
  const [layer, setLayer] = useState(layerChoice)
  useEffect(() => {
    listeners.add(setLayer)
    return () => void listeners.delete(setLayer)
  }, [])
  return [
    layer,
    l => {
      layerChoice = l
      write(LAYER_KEY, l)
      listeners.forEach(f => f(l))
    },
  ]
}

const positions = (shapes: MapShape[]): Pos[] => shapes.flatMap(s => s.coords.flat())
const describe = (shapes: MapShape[]) =>
  `Map of ${shapes.length === 1 ? (shapes[0].label ?? '1 location') : `${shapes.length} locations`}${shapes.some(s => s.value) ? `: ${shapes.filter(s => s.value).map(s => `${s.label} ${s.value}`).join('; ')}` : ''}`

export function MapPreview({shapes, height = 220, to, selected}: {shapes: MapShape[]; height?: number; to?: string; selected?: string}) {
  const t = useTheme()
  const [layer] = useMapLayer()
  const [width, setWidth] = useState(0)
  const view = useMemo(() => fitView(positions(shapes), width || 300, height, 36, IMAGERY.maxZoom + 1), [shapes, width, height])
  if (!shapes.length) return null
  const map = (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))}
      accessibilityRole="image"
      accessibilityLabel={describe(shapes)}
      style={[a.w_full, a.rounded_md, a.overflow_hidden, a.border, t.atoms.border_contrast_low, {height}]}>
      {width > 0 && <MapCanvas view={view} width={width} height={height} shapes={shapes} layer={layer} selected={selected} />}
      <MapAttribution layer={layer} />
      {to && (
        <View pointerEvents="none" style={[a.absolute, a.rounded_full, a.align_center, a.justify_center, t.atoms.bg, t.atoms.shadow_sm, {top: 8, right: 8, width: 32, height: 32}]}>
          <Expand size="sm" style={t.atoms.text} />
        </View>
      )}
    </View>
  )
  return to ? (
    <Link to={to} label="Open the map">
      {map}
    </Link>
  ) : (
    map
  )
}

function MapButton({label, onPress, children}: {label: string; onPress: () => void; children: React.ReactNode}) {
  const t = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({hovered, pressed}: any) => [a.align_center, a.justify_center, {width: 36, height: 36}, (hovered || pressed) && t.atoms.bg_contrast_50]}>
      {children}
    </Pressable>
  )
}

export function InteractiveMap({
  shapes,
  height,
  selected,
  onSelect,
  focus,
}: {
  shapes: MapShape[]
  height: number
  selected?: string
  onSelect?: (id: string | undefined) => void
  /** Shape ids to fit to; all shapes when absent. */
  focus?: string[]
}) {
  const t = useTheme()
  const [layer, setLayer] = useMapLayer()
  const [width, setWidth] = useState(0)
  const [view, setView] = useState<MapView | null>(null)
  const fitted = useRef('')
  const fit = () => {
    const wanted = focus?.length ? shapes.filter(s => focus.includes(s.id)) : shapes
    return fitView(positions(wanted.length ? wanted : shapes), width, height, 44, IMAGERY.maxZoom + 1)
  }
  // Fit once the size is known, and again when the set of shapes changes.
  const key = `${width}x${height}:${shapes.map(s => s.id).join(',')}:${focus?.join(',') ?? ''}`
  useEffect(() => {
    if (!width || fitted.current === key) return
    fitted.current = key
    setView(fit())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, width])

  const node = useRef<any>(null)
  const live = useRef<{view: MapView | null; width: number; height: number}>({view, width, height})
  live.current = {view, width, height}
  const gesture = useRef<{start: MapView; distance: number; left: number; top: number} | null>(null)
  const tap = useRef<(x: number, y: number) => void>(() => {})
  tap.current = (x, y) => {
    if (!view || !onSelect) return
    const id = shapeAt(shapes, view, width, height, x, y)
    onSelect(id === selected ? undefined : id)
  }
  const spread = (touches: readonly {pageX: number; pageY: number}[]) => (touches.length >= 2 ? Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY) : 0)
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (e, g) => e.nativeEvent.touches.length >= 2 || Math.abs(g.dx) + Math.abs(g.dy) > 4,
        onPanResponderGrant: e => {
          if (!live.current.view) return
          const g = {start: live.current.view, distance: spread(e.nativeEvent.touches), left: 0, top: 0}
          gesture.current = g
          // Where the map sits on the page, to place a press on it.
          if (IS_WEB) {
            const r = (node.current as HTMLElement).getBoundingClientRect()
            g.left = r.left + window.scrollX
            g.top = r.top + window.scrollY
          } else {
            node.current?.measureInWindow((x: number, y: number) => {
              g.left = x
              g.top = y
            })
          }
        },
        onPanResponderMove: (e, g) => {
          const s = gesture.current
          if (!s) return
          const {width: w, height: h} = live.current
          const now = spread(e.nativeEvent.touches)
          if (now && !s.distance) s.distance = now
          const zoomed = now && s.distance ? zoomAt(s.start, Math.log2(now / s.distance), w, h) : s.start
          setView(panBy(zoomed, g.dx, g.dy))
        },
        onPanResponderRelease: (e, g) => {
          const s = gesture.current
          gesture.current = null
          // A press that did not move is a selection.
          if (s && Math.abs(g.dx) + Math.abs(g.dy) < 5) tap.current(e.nativeEvent.pageX - s.left, e.nativeEvent.pageY - s.top)
        },
        onPanResponderTerminate: () => (gesture.current = null),
        onPanResponderTerminationRequest: () => false,
      }),
    [],
  )

  // Web: pinch on a trackpad (a ctrl + wheel event) and ⌘/ctrl + wheel zoom
  // at the cursor; a plain wheel still scrolls the page. Double click zooms in.
  useEffect(() => {
    if (!IS_WEB) return
    const el = node.current as unknown as HTMLElement | null
    if (!el) return
    const local = (e: MouseEvent) => {
      const r = el.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top]
    }
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const [x, y] = local(e)
      setView(v => v && zoomAt(v, -e.deltaY * 0.01, live.current.width, live.current.height, x, y))
    }
    const dbl = (e: MouseEvent) => {
      const [x, y] = local(e)
      setView(v => v && zoomAt(v, 1, live.current.width, live.current.height, x, y))
    }
    el.addEventListener('wheel', wheel, {passive: false})
    el.addEventListener('dblclick', dbl)
    return () => {
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('dblclick', dbl)
    }
  }, [])

  const zoom = (delta: number) => setView(v => v && zoomAt(v, delta, width, height))
  const panel = [a.rounded_md, a.overflow_hidden, t.atoms.bg, t.atoms.shadow_md, a.border, t.atoms.border_contrast_low]

  return (
    <View
      ref={node}
      onLayout={(e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))}
      accessibilityLabel={describe(shapes)}
      style={[a.w_full, a.overflow_hidden, {height}, web({touchAction: 'none', cursor: 'grab', userSelect: 'none'})]}
      {...responder.panHandlers}>
      {view && width > 0 && (
        <MapCanvas view={view} width={width} height={height} shapes={shapes} layer={layer} selected={selected} />
      )}
      <MapAttribution layer={layer} />
      <View style={[a.absolute, panel, a.flex_row, {top: 10, left: 10, padding: 2, gap: 2}]} accessibilityRole="radiogroup" accessibilityLabel="Map layer">
        {(['satellite', 'plain'] as MapLayer[]).map(l => (
          <Pressable
            key={l}
            accessibilityRole="radio"
            aria-checked={layer === l}
            accessibilityLabel={l === 'satellite' ? 'Satellite' : 'Plain'}
            onPress={() => setLayer(l)}
            style={[a.rounded_sm, {paddingHorizontal: 10, paddingVertical: 6}, layer === l && t.atoms.bg_contrast_100]}>
            <Text style={[a.text_sm, layer === l ? a.font_semi_bold : [a.font_medium, t.atoms.text_contrast_medium]]}>{l === 'satellite' ? 'Satellite' : 'Plain'}</Text>
          </Pressable>
        ))}
      </View>
      <View style={[a.absolute, panel, {top: 10, right: 10}]}>
        <MapButton label="Zoom in" onPress={() => zoom(1)}>
          <Plus size="md" style={t.atoms.text} />
        </MapButton>
        <View style={[{height: 1}, t.atoms.bg_contrast_100]} />
        <MapButton label="Zoom out" onPress={() => zoom(-1)}>
          <Minus size="md" style={t.atoms.text} />
        </MapButton>
        <View style={[{height: 1}, t.atoms.bg_contrast_100]} />
        <MapButton label="Show every location" onPress={() => width && setView(fit())}>
          <Fit size="md" style={t.atoms.text} />
        </MapButton>
      </View>
    </View>
  )
}
