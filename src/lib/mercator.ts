// Web Mercator in MapLibre's 512 px world, a point's pixel position at zoom 0: MapLibre 6.11.2's
// `mercatorXfromLng` and `mercatorYfromLat` (`maplibre-gl-shared-dev.mjs`, line 9275) times its
// `worldSize`, `_tileSize` 512 × 2^zoom (`maplibre-gl-dev.mjs`, lines 9893 and 10054). At zoom
// `z`, a distance here is `2 ** z` times as many screen pixels, wherever the map is panned.
// `first-view.ts` and `clusters.ts` share it.

export const TILE = 512;

export function worldX(lng: number): number {
  return ((lng + 180) / 360) * TILE;
}

export function worldY(lat: number): number {
  return ((180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) / 360) * TILE;
}

export function lngOf(x: number): number {
  return (x / TILE) * 360 - 180;
}

export function latOf(y: number): number {
  return (360 / Math.PI) * Math.atan(Math.exp(((180 - (y / TILE) * 360) * Math.PI) / 180)) - 90;
}
