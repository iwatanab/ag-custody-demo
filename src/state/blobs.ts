/**
 * Where a blob's bytes are found, by CID: the demo network's blobs, bundled
 * with the app (`src/demo/blobs.ts`, built by `npm run demo:build`), and the
 * blobs the signed-in account uploaded on this device, which the store
 * registers here as data URIs. Views ask for a blob's file through
 * `blobFile`; none of them reads the demo data directly.
 */
import {blobs} from '#/demo/blobs'

export type BlobFile = {source?: number; uri?: string; width?: number; height?: number}

/** Blobs uploaded on this device, by CID, as data URIs. */
export const localBlobs = new Map<string, {uri: string; width?: number; height?: number}>()

/** A blob's file and its pixel size, if this device has it. */
export function blobFile(cid: string): BlobFile | undefined {
  const demo = blobs[cid]
  if (demo) return demo
  const local = localBlobs.get(cid)
  return local ? {uri: local.uri, width: local.width, height: local.height} : undefined
}
