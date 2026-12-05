/**
 * Where the map's imagery comes from. The default is the U.S. Geological
 * Survey's public orthoimagery cache: no key, worldwide at coarse zooms, and
 * about one metre per pixel across the United States up to zoom 16. Set
 * EXPO_PUBLIC_IMAGERY_URL (with {z}, {x}, {y}), EXPO_PUBLIC_IMAGERY_MAX_ZOOM
 * and EXPO_PUBLIC_IMAGERY_ATTRIBUTION to use another provider.
 */
export const IMAGERY = {
  url: process.env.EXPO_PUBLIC_IMAGERY_URL ?? 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}',
  maxZoom: Number(process.env.EXPO_PUBLIC_IMAGERY_MAX_ZOOM ?? 16),
  attribution: process.env.EXPO_PUBLIC_IMAGERY_ATTRIBUTION ?? 'USGS The National Map: Orthoimagery',
}

export const tileUrl = (z: number, x: number, y: number) => IMAGERY.url.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y))
