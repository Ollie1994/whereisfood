import { GOTHENBURG_BBOX } from "@/lib/geo";
import { fanOffsets, type MarkerEntry, type TruckId } from "@/lib/live";
import { GOTHENBURG_VIEW, type View } from "@/lib/map-view";

// The view `/karta` opens on (the Phase 11 plan's step 7): pure, no MapLibre, so its tests
// cover it. Coordinates leave here in MapLibre's `[lng, lat]` order, for `jumpTo`.

export type Padding = { top: number; right: number; bottom: number; left: number };

// The zoom cap (open decision 3, the owner's call on #571, after trying 15 in the browser): a fit
// never opens closer, so one marker, one spot or two trucks metres apart open at 14, about
// 920 m across at 360 px, the district around the truck. #573's split zoom stays at or below it.
export const FIRST_VIEW_MAX_ZOOM = 14;

// What `MapClient` lays over the map's box, for `firstView` to keep markers clear of, at a root
// font of `rem` px: Tailwind's spacing is in rem, so the toggle and notices grow with the browser's
// font size, while MapLibre's zoom buttons are in px. At the top, the notices' start, 5 rem
// (`top-20`), and at least the zoom buttons' 68 px (maplibre-gl.css: a 10 px margin, two 29 px
// buttons); at the bottom, the "Karta | Lista" toggle's top: 3.5 rem but never under 56 px
// (`bottom-[max(3.5rem,56px)]`, for the attribution, `MapModeToggle`), 2.75 rem
// buttons (`min-h-11`), 0.25 rem of padding (`p-1`) and a 1 px border, top and bottom
// (`MapTruckList.test.tsx` pins them); 1 rem a side, the notices' margin (`inset-x-4`). At 16 px:
// 80, 110 and 16. The header is a bar above the box, not over it (#567). A limit: a notice that
// shows later (a failed poll) lies from 5 rem down and can cover a marker near the top; taps pass
// through it (`pointer-events-none`).
export function firstViewChrome(rem: number): Padding {
  return { top: Math.max(5 * rem, 68), right: rem, bottom: Math.max(3.5 * rem, 56) + 3.25 * rem + 2, left: rem };
}

// Half the 18 px marker (`useMapLibre`'s `createMarkerElement`), so a marker's edge, not only
// its centre, stays inside the padding.
const MARKER_RADIUS = 9;

// Web Mercator in MapLibre's 512 px world, a point's pixel position at zoom 0: MapLibre 6.11.2's
// `mercatorXfromLng` and `mercatorYfromLat` (`maplibre-gl-shared-dev.mjs`, line 9275) times its
// `worldSize`, `_tileSize` 512 × 2^zoom (`maplibre-gl-dev.mjs`, lines 9893 and 10054).
const TILE = 512;
function worldX(lng: number): number {
  return ((lng + 180) / 360) * TILE;
}
function worldY(lat: number): number {
  return ((180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) / 360) * TILE;
}
function lngOf(x: number): number {
  return (x / TILE) * 360 - 180;
}
function latOf(y: number): number {
  return (360 / Math.PI) * Math.atan(Math.exp(((180 - (y / TILE) * 360) * Math.PI) / 180)) - 90;
}

// Keeps a view's centre, in one axis, where the box fills the viewport: centred on the box
// when the box is no wider than the viewport, else no nearer its edge than half the viewport.
function clampAxis(centre: number, boxMin: number, boxMax: number, viewport: number): number {
  if (boxMax - boxMin <= viewport) return (boxMin + boxMax) / 2;
  return Math.min(Math.max(centre, boxMin + viewport / 2), boxMax - viewport / 2);
}

// Fitted to today's markers inside the viewport less `chrome` (`firstViewChrome`), less the
// largest fan offset (#248) and the marker's radius on every side; never closer than
// `FIRST_VIEW_MAX_ZOOM`. Where `maxBounds` (`GOTHENBURG_BBOX`, #564) needs a closer zoom than that,
// so the box fills the viewport across and down, it opens at that zoom, centred on the markers as
// far as the box lets it, the centre kept where MapLibre's constraint would keep it (the plan's
// #16). That happens on any screen once the markers spread far, the sooner the more the screen's
// shape differs from the box's (about 1.09 times as tall as wide, in pixels): at 360 × 584 in
// portrait, past about 58 % of the box's width or 64 % of its height (what the padded area fits at
// that zoom; the whole view shows about 67 % across). A limit: a marker can then sit past the
// padding or the edge (`first-view.test.ts`, the portrait and wide cases).
export function firstView(
  markers: ReadonlyMap<TruckId, MarkerEntry>,
  viewport: { width: number; height: number },
  chrome: Padding,
): View {
  // A copy: `GOTHENBURG_VIEW` is also `createBaseMap`'s default, for both maps.
  if (markers.size === 0) return { center: [...GOTHENBURG_VIEW.center], zoom: GOTHENBURG_VIEW.zoom };

  let fan = 0;
  for (const [x, y] of fanOffsets(markers).values()) fan = Math.max(fan, Math.abs(x), Math.abs(y));
  const pad = fan + MARKER_RADIUS;
  const top = chrome.top + pad;
  const right = chrome.right + pad;
  const bottom = chrome.bottom + pad;
  const left = chrome.left + pad;

  const xs = [...markers.values()].map(({ entry }) => worldX(entry.longitude));
  const ys = [...markers.values()].map(({ entry }) => worldY(entry.latitude));
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];

  // A span of 0 (one marker, one spot) fits at any zoom: the cap decides.
  const availWidth = Math.max(viewport.width - left - right, 1);
  const availHeight = Math.max(viewport.height - top - bottom, 1);
  const fit = Math.min(
    maxX > minX ? Math.log2(availWidth / (maxX - minX)) : Infinity,
    maxY > minY ? Math.log2(availHeight / (maxY - minY)) : Infinity,
  );
  const boxMinX = worldX(GOTHENBURG_BBOX.west);
  const boxMaxX = worldX(GOTHENBURG_BBOX.east);
  const boxMinY = worldY(GOTHENBURG_BBOX.north);
  const boxMaxY = worldY(GOTHENBURG_BBOX.south);
  const fill = Math.max(Math.log2(viewport.width / (boxMaxX - boxMinX)), Math.log2(viewport.height / (boxMaxY - boxMinY)));
  const zoom = Math.max(Math.min(fit, FIRST_VIEW_MAX_ZOOM), fill);

  // In pixels at `zoom`: the markers' middle lands in the middle of the padded area, which sits
  // (left - right) / 2 and (top - bottom) / 2 off the viewport's centre.
  const scale = 2 ** zoom;
  const centreX = clampAxis(((minX + maxX) / 2) * scale - (left - right) / 2, boxMinX * scale, boxMaxX * scale, viewport.width);
  const centreY = clampAxis(((minY + maxY) / 2) * scale - (top - bottom) / 2, boxMinY * scale, boxMaxY * scale, viewport.height);
  return { center: [lngOf(centreX / scale), latOf(centreY / scale)], zoom };
}
