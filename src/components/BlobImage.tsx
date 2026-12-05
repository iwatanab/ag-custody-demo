/**
 * Shows an image held in a record: a blob (`{$type: 'blob', ref: {$link}}`),
 * an `org.hypercerts.defs#smallImage` or `#largeImage` wrapping one, or an
 * `org.hypercerts.defs#uri`. Demo blobs are bundled, keyed by their CID;
 * blobs the signed-in account uploads are registered here by the store.
 */
import {RECORD_CONTENT} from '#/alf/tones'
import {Image, type ImageStyle, type StyleProp} from 'react-native'

import {blobs} from '#/demo/blobs'
import {thumbnailRatio} from '#/lib/images'

/** Blobs uploaded on this device, by CID, as data URIs. */
export const localBlobs = new Map<string, {uri: string; width?: number; height?: number}>()

export type ImageRef = {kind: 'blob'; cid: string; mimeType?: string; size?: number} | {kind: 'uri'; uri: string}

export function imageOf(v: unknown): ImageRef | undefined {
  if (!v || typeof v !== 'object') return undefined
  const o = v as Record<string, any>
  if (o.$type === 'blob' && typeof o.ref?.$link === 'string') {
    return {kind: 'blob', cid: o.ref.$link, mimeType: o.mimeType, size: o.size}
  }
  if (o.image) return imageOf(o.image)
  if (o.blob && String(o.blob.mimeType ?? '').startsWith('image/')) return imageOf(o.blob)
  if (typeof o.uri === 'string' && /^https?:\/\//.test(o.uri)) return {kind: 'uri', uri: o.uri}
  return undefined
}

export const blobDimensions = (img: ImageRef) => (img.kind === 'blob' ? (blobs[img.cid] ?? localBlobs.get(img.cid)) : undefined)

/** A thumbnail `height` tall in the image's own shape (see `thumbnailRatio`). */
export const thumbnailSize = (img: ImageRef, height: number, fallback = 1.5) => ({width: Math.round(height * thumbnailRatio(blobDimensions(img), fallback)), height})

export function BlobImage({image, style, accessibilityLabel}: {image: ImageRef; style?: StyleProp<ImageStyle>; accessibilityLabel?: string}) {
  const local = image.kind === 'blob' ? localBlobs.get(image.cid) : undefined
  const source = image.kind === 'blob' ? (blobs[image.cid]?.source ?? (local ? {uri: local.uri} : undefined)) : {uri: image.uri}
  if (!source) return null
  return (
    <Image
      source={source as never}
      style={style}
      resizeMode="cover"
      accessibilityIgnoresInvertColors
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      {...RECORD_CONTENT}
    />
  )
}
