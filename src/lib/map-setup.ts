// Namespace import: MapLibre 6 is ESM-only and has no default export.
import * as maplibregl from "maplibre-gl";
import { Protocol } from "pmtiles";
import { BASEMAP_BACKGROUND, BASEMAP_SOURCE, SPRITE_URL, basemapLayers } from "@/lib/basemap";
import { GOTHENBURG_BBOX } from "@/lib/geo";
import { MAP_LOCALE } from "@/lib/map-texts";
import { workerUrl } from "@/lib/maplibre-worker.mjs";

// The basemap's setup, shared by the public map (`useMapLibre`) and the admin's place picker
// (`usePickerMap`), apart from either, so the picker's lazily loaded chunk doesn't carry the
// public map's code. Browser-only: it registers MapLibre's worker and protocol.

const GOTHENBURG: [number, number] = [11.9746, 57.7089];
const PMTILES_URL = process.env.NEXT_PUBLIC_PMTILES_URL;

// Registered once on the client, lazily in the first `createBaseMap` (never on the server):
// the `pmtiles://` protocol, and MapLibre 6's worker URL.
//
// The worker is a separate file in v6, and it imports a shared chunk. Both are served
// from `public/maplibre/<version>/`, copied from node_modules by
// `scripts/copy-maplibre-worker.mjs`. Where, why versioned, and why MapLibre's
// documented Turbopack form does NOT work here: `src/lib/maplibre-worker.mjs`.
let mapLibreInitialised = false;

// What `createBaseMap` returns when the browser gives MapLibre no WebGL2 context.
export const NO_WEBGL2 = "no-webgl2";

type View = { center: [number, number]; zoom: number };

// `GOTHENBURG_BBOX` in MapLibre's `[[west, south], [east, north]]` order, for `maxBounds`.
// `geo.ts` stays latitude-first; the conversion is here, at the map boundary. The tiles are
// cut to the same box (`SETUP.md`, "2. Get the map tiles"; IS #563), so a map held to it
// draws to every edge (the Phase 11 plan's #16).
export function mapBounds(): [[number, number], [number, number]] {
  const { west, south, east, north } = GOTHENBURG_BBOX;
  return [
    [west, south],
    [east, north],
  ];
}

// The basemap on `container`, opening on `view` (Gothenburg at zoom 13 by default); null
// with no tiles URL; `NO_WEBGL2` when the browser can't draw it. Call it from an effect:
// the registration above is client-only. Held to `mapBounds()`, with rotation and pitch off
// (the plan's #17); `zoomControl` adds MapLibre's zoom buttons, without a compass.
export function createBaseMap(
  container: HTMLElement,
  view: View = { center: GOTHENBURG, zoom: 13 },
  { zoomControl = false }: { zoomControl?: boolean } = {},
): maplibregl.Map | typeof NO_WEBGL2 | null {
  if (!PMTILES_URL) return null;

  if (!mapLibreInitialised) {
    maplibregl.setWorkerUrl(workerUrl(maplibregl.getVersion()));
    maplibregl.addProtocol("pmtiles", new Protocol().tile);
    mapLibreInitialised = true;
  }

  // The style's background colour, also behind the canvas before its first frame, where the
  // page's own backdrop showed (`basemap.ts`' `BASEMAP_BACKGROUND`).
  container.style.backgroundColor = BASEMAP_BACKGROUND;

  // MapLibre's constructor throws `GPUInitializationError` when the browser gives it no
  // WebGL2 context (`_setupPainter`, maplibre-gl-dev.mjs 6.11.2), after cleaning up its
  // container. Any other error is a defect, not the browser's, and is thrown on.
  let map: maplibregl.Map;
  try {
    map = new maplibregl.Map({
      container,
      center: view.center,
      zoom: view.zoom,
      // A limit: a pin near any edge can be partly cut off in the picker: its default
      // marker is drawn around the pin's point, partly past it on every side, and the view
      // can't pass the edge.
      // A wider box for the view alone is the second copy the plan's #16 rejects.
      maxBounds: mapBounds(),
      locale: MAP_LOCALE,
      // Right-drag and Ctrl+drag: `dragRotate` holds both mouse rotate and mouse pitch.
      dragRotate: false,
      touchPitch: false,
      style: {
        version: 8,
        glyphs:
          "https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf",
        sprite: SPRITE_URL,
        sources: {
          [BASEMAP_SOURCE]: {
            type: "vector",
            url: `pmtiles://${PMTILES_URL}`,
            attribution:
              '<a href="https://protomaps.com">Protomaps</a> © <a href="https://openstreetmap.org">OpenStreetMap</a>',
          },
        },
        layers: basemapLayers(),
      },
    });
  } catch (error) {
    if (error instanceof maplibregl.GPUInitializationError) return NO_WEBGL2;
    throw error;
  }

  // No constructor option turns these off. The keyboard's also stops Shift+Up/Down's pitch:
  // `KeyboardHandler` zeroes both `bearingDir` and `pitchDir` while rotation is disabled
  // (maplibre-gl-dev.mjs 6.11.2, around line 21802).
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  if (zoomControl) map.addControl(new maplibregl.NavigationControl({ showCompass: false }));
  return map;
}
