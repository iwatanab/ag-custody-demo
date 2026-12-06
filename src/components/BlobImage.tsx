/**
 * Shows an image held in a record: a blob (`{$type: 'blob', ref: {$link}}`),
 * an `org.hypercerts.defs#smallImage` or `#largeImage` wrapping one, or an
 * `org.hypercerts.defs#uri`. A blob's file comes from `src/state/blobs.ts`.
 */
import {Image, type ImageStyle, type StyleProp} from 'react-native'

import {RECORD_CONTENT} from '#/alf/tones'
import {thumbnailRatio} from '#/lib/images'
import {blobFile} from '#/state/blobs'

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

export const blobDimensions = (img: ImageRef) => (img.kind === 'blob' ? blobFile(img.cid) : undefined)

/** A thumbnail `height` tall in the image's own shape (see `thumbnailRatio`). */
export const thumbnailSize = (img: ImageRef, height: number, fallback = 1.5) => ({width: Math.round(height * thumbnailRatio(blobDimensions(img), fallback)), height})

export function BlobImage({image, style, accessibilityLabel}: {image: ImageRef; style?: StyleProp<ImageStyle>; accessibilityLabel?: string}) {
  const file = image.kind === 'blob' ? blobFile(image.cid) : undefined
  const source = image.kind === 'blob' ? (file?.source ?? (file?.uri ? {uri: file.uri} : undefined)) : {uri: image.uri}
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
