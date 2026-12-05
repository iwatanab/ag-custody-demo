/**
 * How wide a thumbnail is for its height, so that it keeps the image's own
 * shape and shows the whole image (a wide logo, a square avatar): from half to
 * three times as wide as tall, or `fallback` when the image's size is unknown.
 */
export function thumbnailRatio(size: {width?: number; height?: number} | undefined, fallback: number): number {
  return size?.width && size?.height ? Math.min(Math.max(size.width / size.height, 0.5), 3) : fallback
}
