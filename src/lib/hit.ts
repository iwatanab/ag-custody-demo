/** Which shape a press on the map lands on. Pure, with tests. */
import {type MapView, type Pos, toScreen, toWorld} from '#/lib/mercator'

type Shape = {id: string; kind: 'point' | 'line' | 'polygon'; coords: Pos[][]}

const inRing = (x: number, y: number, ring: Pos[]) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
const toSegment = (x: number, y: number, [x1, y1]: Pos, [x2, y2]: Pos) => {
  const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2
  const f = l2 ? Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / l2)) : 0
  return Math.hypot(x - (x1 + f * (x2 - x1)), y - (y1 + f * (y2 - y1)))
}

/** The id of the shape at screen point (x, y): points first, then lines, then the smallest polygon. */
export function shapeAt(shapes: Shape[], view: MapView, width: number, height: number, x: number, y: number): string | undefined {
  const at = (p: Pos) => toScreen(view, width, height, toWorld(p))
  let best: {id: string; rank: number} | undefined
  const offer = (id: string, rank: number) => {
    if (!best || rank < best.rank) best = {id, rank}
  }
  for (const s of shapes) {
    const rings = s.coords.map(r => r.map(at))
    if (s.kind === 'point') {
      const d = Math.hypot(x - rings[0][0][0], y - rings[0][0][1])
      if (d <= 20) offer(s.id, d - 1e9)
    } else if (s.kind === 'line') {
      for (const r of rings) for (let i = 1; i < r.length; i++) if (toSegment(x, y, r[i - 1], r[i]) <= 10) offer(s.id, -1e6)
    } else if (rings[0] && inRing(x, y, rings[0]) && !rings.slice(1).some(h => inRing(x, y, h))) {
      const xs = rings[0].map(p => p[0])
      const ys = rings[0].map(p => p[1])
      offer(s.id, (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)))
    }
  }
  return best?.id
}
