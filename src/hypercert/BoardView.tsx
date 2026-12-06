/**
 * A hyperboard (`org.hyperboards.board`) drawn as the documentation describes
 * one: a treemap of the subject's contributors, sized by their weights, with
 * the board's own `config` (colours, image shape, aspect ratio) and each
 * contributor's `contributorConfigs` entry taken into account.
 */
import {FIXED, RECORD_CONTENT} from '#/alf/tones'
import {useState} from 'react'
import {type LayoutChangeEvent, View} from 'react-native'

import {atoms as a, useTheme} from '#/alf'
import {Avatar} from '#/components/Avatar'
import {BlobImage, imageOf} from '#/components/BlobImage'
import {Text} from '#/components/Typography'
import {resolveContributors} from '#/hypercert/Contributors'
import {isStrongRef} from '#/lib/at'
import {squarify} from '#/lib/treemap'
import {type Store, useStore} from '#/state/store'

type V = Record<string, any>
type Tile = {key: string; name: string; image?: unknown; weight: number}

/** Contributors of the board's subject: an activity claim, or a collection's activity claims weighted by item. */
export function boardTiles(board: V, store: Store): Tile[] {
  const subject = isStrongRef(board.subject) ? store.get(board.subject.uri) : undefined
  if (!subject) return []
  const parts: {contributors: V[]; scale: number}[] = []
  if (subject.value.$type === 'org.hypercerts.claim.activity') {
    parts.push({contributors: subject.value.contributors ?? [], scale: 1})
  } else if (subject.value.$type === 'org.hypercerts.collection') {
    const items = (subject.value.items ?? []) as V[]
    const total = items.reduce((s, i) => s + (Number(i.itemWeight) || 1), 0)
    for (const i of items) {
      const r = isStrongRef(i.itemIdentifier) ? store.get(i.itemIdentifier.uri) : undefined
      if (r?.value.$type === 'org.hypercerts.claim.activity') {
        parts.push({contributors: r.value.contributors ?? [], scale: (Number(i.itemWeight) || 1) / total})
      }
    }
  }
  const tiles = new Map<string, Tile>()
  for (const p of parts) {
    for (const c of resolveContributors(p.contributors, store)) {
      const key = c.colorKey
      const prev = tiles.get(key)
      const weight = (c.share || 1 / Math.max(p.contributors.length, 1)) * p.scale
      tiles.set(key, {key, name: c.name, image: c.image, weight: (prev?.weight ?? 0) + weight})
    }
  }
  // A contributorConfigs entry names a contributor by record or inline identity.
  for (const cfg of (board.contributorConfigs ?? []) as V[]) {
    const id = cfg.contributor
    const key = isStrongRef(id) ? (store.get(id.uri)?.value.identifier ?? id.uri) : id?.identity
    const tile = key ? tiles.get(key) : undefined
    if (!tile) continue
    if (cfg.override || !tile.name) tile.name = cfg.displayName ?? tile.name
    else if (cfg.displayName && !tile.name) tile.name = cfg.displayName
    if (cfg.image && (cfg.override || !tile.image)) tile.image = cfg.image
  }
  return [...tiles.values()]
}

const RATIOS: Record<string, number> = {'16:9': 16 / 9, '4:3': 4 / 3, '1:1': 1}

export function BoardPreview({board}: {board: V}) {
  const t = useTheme()
  const store = useStore()
  const [width, setWidth] = useState(0)
  const cfg = (board.config ?? {}) as V
  const ratio = RATIOS[cfg.aspectRatio] ?? 16 / 9
  const height = width / ratio
  const tiles = boardTiles(board, store)
  const rects = width ? squarify(tiles.map(tile => ({item: tile, weight: tile.weight})), {x: 0, y: 0, w: width, h: height}) : []
  const bgImage = imageOf(cfg.backgroundImage)
  const border = cfg.borderColor ?? t.palette.contrast_300
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="image"
      accessibilityLabel={`Board of ${tiles.length} contributors`}
      // The board record sets these colours; they are content, not theme.
      {...RECORD_CONTENT}
      style={[a.w_full, a.rounded_md, a.overflow_hidden, a.border, {aspectRatio: ratio, borderColor: border, backgroundColor: cfg.backgroundColor ?? t.palette.contrast_25}]}>
      {bgImage && cfg.backgroundType !== 'iframe' ? (
        <View style={[a.absolute, a.inset_0, {opacity: (cfg.backgroundOpacity ?? 100) / 100}]}>
          <BlobImage image={bgImage} style={{width: '100%', height: '100%'}} />
        </View>
      ) : null}
      {rects.map(r => {
        const small = Math.min(r.w, r.h)
        const avatar = Math.max(Math.min(small * 0.42, 72), 20)
        return (
          <View
            key={r.item.key}
            style={[
              a.absolute,
              a.align_center,
              a.justify_center,
              a.gap_xs,
              {left: r.x, top: r.y, width: r.w, height: r.h, borderWidth: 1, borderColor: border, padding: 6},
            ]}>
            <View style={[cfg.grayscaleImages && {opacity: 0.85}]}>
              <Avatar image={r.item.image} size={avatar} shape={cfg.imageShape === 'square' ? 'record' : 'account'} colorKey={r.item.key} name={r.item.name} />
            </View>
            {small > 70 && (
              <View style={[a.rounded_sm, a.px_xs, {backgroundColor: FIXED.board.plate}]}>
                <Text style={[a.text_xs, a.font_semi_bold, a.text_center, {color: FIXED.board.ink}]} numberOfLines={2}>
                  {r.item.name}
                </Text>
              </View>
            )}
          </View>
        )
      })}
    </View>
  )
}
