/**
 * Shows an image held in a record: a blob (`{$type: 'blob', ref: {$link}}`),
 * an `org.hypercerts.defs#smallImage` or `#largeImage` wrapping one, or an
 * `org.hypercerts.defs#uri`. Demo blobs are bundled, keyed by their CID.
 */
import {Image, type ImageStyle, type StyleProp} from 'react-native'

import {blobs} from '#/demo/blobs'

export type ImageRef = {kind: 'blob'; cid: string; mimeType?: string; size?: number} | {kind: 'uri'; uri: string}

export function imageOf(v: unknown): ImageRef | undefined {
  if (!v || typeof v !== 'object') return undefined
  const o = v as Record<string, any>
  if (o.$type === 'blob' && typeof o.ref?.$link === 'string') {
    return {kind: 'blob', cid: o.ref.$link, mimeType: o.mimeType, size: o.size}
  }
  if (o.image) return imageOf(o.image)
  if (typeof o.uri === 'string' && /^https?:\/\//.test(o.uri)) return {kind: 'uri', uri: o.uri}
  return undefined
}

export const blobDimensions = (img: ImageRef) => (img.kind === 'blob' ? blobs[img.cid] : undefined)

export function BlobImage({image, style, accessibilityLabel}: {image: ImageRef; style?: StyleProp<ImageStyle>; accessibilityLabel?: string}) {
  const source = image.kind === 'blob' ? blobs[image.cid]?.source : {uri: image.uri}
  if (!source) return null
  return (
    <Image
      source={source as never}
      style={style}
      resizeMode="cover"
      accessibilityIgnoresInvertColors
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
    />
  )
}
