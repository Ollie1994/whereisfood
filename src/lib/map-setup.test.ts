import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { namedFlavor } from "@protomaps/basemaps";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GOTHENBURG_BBOX } from "@/lib/geo";
import { MAP_LOCALE } from "@/lib/map-texts";

// `createBaseMap` with MapLibre mocked: the unit project runs in Node, where MapLibre can't
// build a map. `mapError` is what the mocked constructor throws (its catch, IS #246); the
// rest records what `createBaseMap` asked of the map (the bounds and rotation, IS #564).
const state = vi.hoisted(() => ({
  mapError: null as Error | null,
  options: null as Record<string, unknown> | null,
  calls: [] as string[],
  controls: [] as unknown[],
}));

vi.mock("maplibre-gl", () => {
  class GPUInitializationError extends Error {}
  class NavigationControl {
    constructor(readonly options: unknown) {}
  }
  class Map {
    touchZoomRotate = { disableRotation: () => state.calls.push("touchZoomRotate") };
    keyboard = { disableRotation: () => state.calls.push("keyboard") };
    constructor(options: Record<string, unknown>) {
      if (state.mapError) throw state.mapError;
      state.options = options;
    }
    addControl(control: unknown) {
      state.controls.push(control);
    }
  }
  return {
    GPUInitializationError,
    Map,
    NavigationControl,
    getVersion: () => "0.0.0",
    setWorkerUrl: () => {},
    addProtocol: () => {},
  };
});

// `PMTILES_URL` is read when the module loads, so each test loads it afresh.
// A container with the one property `createBaseMap` touches itself.
function container(): HTMLElement {
  return { style: {} } as HTMLElement;
}

async function load(tilesUrl = "https://tiles.example/gothenburg.pmtiles") {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_PMTILES_URL", tilesUrl);
  const maplibregl = await import("maplibre-gl");
  const setup = await import("@/lib/map-setup");
  return { maplibregl, ...setup };
}

// One reset for every test, so none depends on the order they run in.
beforeEach(() => {
  state.mapError = null;
  state.options = null;
  state.calls = [];
  state.controls = [];
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("mapBounds", () => {
  it("gives GOTHENBURG_BBOX as [[west, south], [east, north]], longitude first", async () => {
    const { mapBounds } = await load();
    expect(mapBounds()).toEqual([
      [11.6, 57.5],
      [12.2, 57.85],
    ]);
    const { west, south, east, north } = GOTHENBURG_BBOX;
    expect(mapBounds()).toEqual([
      [west, south],
      [east, north],
    ]);
  });
});

describe("createBaseMap's bounds, rotation and zoom control", () => {
  it("holds the map to mapBounds() with drag rotation and touch pitch off", async () => {
    const { createBaseMap, mapBounds } = await load();
    createBaseMap(container());
    expect(state.options).toMatchObject({
      maxBounds: mapBounds(),
      dragRotate: false,
      touchPitch: false,
    });
  });

  it("turns touch and keyboard rotation off on the built map", async () => {
    const { createBaseMap } = await load();
    createBaseMap(container());
    expect(state.calls).toEqual(["touchZoomRotate", "keyboard"]);
  });

  it("adds no control without the option (the picker)", async () => {
    const { createBaseMap } = await load();
    createBaseMap(container());
    createBaseMap(container(), { center: [11.9, 57.7], zoom: 15 });
    expect(state.controls).toEqual([]);
  });

  it("adds the zoom control with no compass when asked (the public map)", async () => {
    const { createBaseMap, maplibregl } = await load();
    createBaseMap(container(), undefined, { zoomControl: true });
    expect(state.controls).toHaveLength(1);
    expect(state.controls[0]).toBeInstanceOf(maplibregl.NavigationControl);
    expect(state.controls[0]).toMatchObject({ options: { showCompass: false } });
  });
});

describe("createBaseMap's Swedish UI strings", () => {
  it("passes MAP_LOCALE as MapLibre's locale", async () => {
    const { createBaseMap } = await load();
    createBaseMap(container());
    // The exact set: a key added to or dropped from `MAP_LOCALE` is a change to this test.
    expect(state.options?.locale).toEqual({
      "Map.Title": "Karta",
      "AttributionControl.ToggleAttribution": "Visa eller dölj källor",
      "Marker.Title": "Nål",
      "NavigationControl.ZoomIn": "Zooma in",
      "NavigationControl.ZoomOut": "Zooma ut",
    });
  });

  // `locale` is typed `Record<string, string>` and MapLibre doesn't export its keys, so a
  // misspelled or renamed key would silently stay English: each is looked up as `"<key>":` in
  // the build the app imports (the package's `.` export, `dist/maplibre-gl.mjs`), found from
  // this file, not the working directory.
  it("uses only keys the installed MapLibre's shipped build defines", () => {
    const shipped = readFileSync(
      fileURLToPath(new URL("../../node_modules/maplibre-gl/dist/maplibre-gl.mjs", import.meta.url)),
      "utf8",
    );
    expect(shipped).toContain(`"NavigationControl.ZoomIn":`);
    for (const key of Object.keys(MAP_LOCALE)) expect(shipped, key).toContain(`"${key}":`);
  });
});

describe("createBaseMap", () => {
  // Open decision 5 (#566): the land colour shows before MapLibre's first frame too.
  it("paints the container in the basemap's background colour", async () => {
    const { createBaseMap } = await load();
    const { BASEMAP_BACKGROUND } = await import("@/lib/basemap");
    const el = container();
    createBaseMap(el);
    expect(el.style.backgroundColor).toBe(BASEMAP_BACKGROUND);
    expect(BASEMAP_BACKGROUND).toBe(namedFlavor("light").earth);
  });

  it("returns the map when MapLibre builds one", async () => {
    const { createBaseMap, maplibregl } = await load();
    expect(createBaseMap(container())).toBeInstanceOf(maplibregl.Map);
  });

  it("returns NO_WEBGL2 when MapLibre throws GPUInitializationError", async () => {
    const { createBaseMap, maplibregl, NO_WEBGL2 } = await load();
    state.mapError = new maplibregl.GPUInitializationError({}, null);
    expect(createBaseMap(container())).toBe(NO_WEBGL2);
  });

  it("throws any other error on", async () => {
    const { createBaseMap } = await load();
    state.mapError = new TypeError("a defect");
    expect(() => createBaseMap(container())).toThrow("a defect");
  });

  it("returns null with no tiles URL, building no map", async () => {
    const { createBaseMap } = await load("");
    state.mapError = new TypeError("not reached");
    expect(createBaseMap(container())).toBeNull();
  });
});
