/**
 * A squarified treemap (Bruls, Huizing and van Wijk, 2000): lays out weighted
 * items as rectangles whose areas are proportional to the weights, keeping
 * each rectangle as close to square as it can. Pure, with tests.
 */
export type Rect = {x: number; y: number; w: number; h: number}

export function squarify<T>(items: {item: T; weight: number}[], box: Rect): (Rect & {item: T})[] {
  const positive = items.filter(i => i.weight > 0).sort((a, b) => b.weight - a.weight)
  const total = positive.reduce((s, i) => s + i.weight, 0)
  if (!positive.length || total <= 0) return []
  const scale = (box.w * box.h) / total
  const areas = positive.map(i => ({item: i.item, area: i.weight * scale}))
  const out: (Rect & {item: T})[] = []
  let rest = {...box}
  let row: typeof areas = []

  const worst = (r: typeof areas, side: number) => {
    const sum = r.reduce((s, x) => s + x.area, 0)
    const max = Math.max(...r.map(x => x.area))
    const min = Math.min(...r.map(x => x.area))
    return Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min))
  }
  const layout = (r: typeof areas) => {
    const sum = r.reduce((s, x) => s + x.area, 0)
    if (rest.w >= rest.h) {
      const w = sum / rest.h
      let y = rest.y
      for (const x of r) {
        const h = x.area / w
        out.push({item: x.item, x: rest.x, y, w, h})
        y += h
      }
      rest = {x: rest.x + w, y: rest.y, w: rest.w - w, h: rest.h}
    } else {
      const h = sum / rest.w
      let x0 = rest.x
      for (const x of r) {
        const w = x.area / h
        out.push({item: x.item, x: x0, y: rest.y, w, h})
        x0 += w
      }
      rest = {x: rest.x, y: rest.y + h, w: rest.w, h: rest.h - h}
    }
  }

  for (const a of areas) {
    const side = Math.min(rest.w, rest.h)
    if (!row.length || worst([...row, a], side) <= worst(row, side)) {
      row.push(a)
    } else {
      layout(row)
      row = [a]
    }
  }
  if (row.length) layout(row)
  return out
}
