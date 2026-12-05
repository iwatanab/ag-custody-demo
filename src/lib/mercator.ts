/**
 * Web Mercator, as slippy-map tiles use it. World coordinates run 0..1 on
 * both axes, with (0, 0) at the top-left corner. Pure, with tests.
 */
export type Pos = [number, number]
export type MapView = {cx: number; cy: number; zoom: number}
export const TILE = 256
const MAX_LAT = 85.05112878

export function toWorld([lon, lat]: Pos): Pos {
  const phi = (Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * Math.PI) / 180
  return [(lon + 180) / 360, (1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2]
}

export function fromWorld([x, y]: Pos): Pos {
  return [x * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI]
}

/** World size in pixels at a zoom. */
export const worldSize = (zoom: number) => TILE * Math.pow(2, zoom)

/** A world position on a screen of the given size. */
export function toScreen(view: MapView, width: number, height: number, [wx, wy]: Pos): Pos {
  const s = worldSize(view.zoom)
  return [(wx - view.cx) * s + width / 2, (wy - view.cy) * s + height / 2]
}

/** The view that shows every position with `pad` pixels around them. */
export function fitView(positions: Pos[], width: number, height: number, pad = 32, maxZoom = 16): MapView {
  if (!positions.length) return {cx: 0.5, cy: 0.5, zoom: 1}
  const ws = positions.map(toWorld)
  const xs = ws.map(p => p[0])
  const ys = ws.map(p => p[1])
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const spanX = maxX - minX
  const spanY = maxY - minY
  const w = Math.max(width - pad * 2, 1)
  const h = Math.max(height - pad * 2, 1)
  const zoom = spanX === 0 && spanY === 0 ? Math.min(maxZoom, 15) : Math.min(maxZoom, Math.log2(Math.min(w / (spanX || 1e-12), h / (spanY || 1e-12)) / TILE))
  return {cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, zoom: Math.max(0, zoom)}
}

/** Zooms by `delta` levels, keeping the screen point (px, py) over the same place. */
export function zoomAt(view: MapView, delta: number, width: number, height: number, px = width / 2, py = height / 2, min = 1, max = 18): MapView {
  const zoom = Math.max(min, Math.min(max, view.zoom + delta))
  const before = worldSize(view.zoom)
  const after = worldSize(zoom)
  const wx = view.cx + (px - width / 2) / before
  const wy = view.cy + (py - height / 2) / before
  return clampView({cx: wx - (px - width / 2) / after, cy: wy - (py - height / 2) / after, zoom})
}

export function panBy(view: MapView, dx: number, dy: number): MapView {
  const s = worldSize(view.zoom)
  return clampView({...view, cx: view.cx - dx / s, cy: view.cy - dy / s})
}

export const clampView = (v: MapView): MapView => ({...v, cx: ((v.cx % 1) + 1) % 1, cy: Math.max(0, Math.min(1, v.cy))})

export type TileAt = {z: number; x: number; y: number; left: number; top: number; size: number}

/** The tiles that cover a screen, drawn from the nearest whole zoom up to `maxTileZoom`. */
export function tilesFor(view: MapView, width: number, height: number, maxTileZoom: number): TileAt[] {
  const z = Math.max(0, Math.min(maxTileZoom, Math.round(view.zoom)))
  const n = Math.pow(2, z)
  const size = worldSize(view.zoom) / n
  const x0 = Math.floor(view.cx * n - width / 2 / size)
  const x1 = Math.floor(view.cx * n + width / 2 / size)
  const y0 = Math.max(0, Math.floor(view.cy * n - height / 2 / size))
  const y1 = Math.min(n - 1, Math.floor(view.cy * n + height / 2 / size))
  const out: TileAt[] = []
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > 80) return out
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++)
      out.push({z, x: ((x % n) + n) % n, y, left: (x / n - view.cx) * worldSize(view.zoom) + width / 2, top: (y / n - view.cy) * worldSize(view.zoom) + height / 2, size})
  return out
}
