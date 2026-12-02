import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GOTHENBURG_BBOX } from "@/lib/geo";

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
async function load(tilesUrl = "https://tiles.example/gothenburg.pmtiles") {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_PMTILES_URL", tilesUrl);
  const maplibregl = await import("maplibre-gl");
  const setup = await import("@/lib/map-setup");
  return { maplibregl, ...setup };
}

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
  beforeEach(() => {
    state.mapError = null;
    state.options = null;
    state.calls = [];
    state.controls = [];
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("gives MapLibre's UI strings in Swedish", async () => {
    const { createBaseMap } = await load();
    createBaseMap({} as HTMLElement);
    expect(state.options).toMatchObject({
      locale: {
        "Map.Title": "Karta",
        "AttributionControl.ToggleAttribution": "Visa eller dölj källor",
        "Marker.Title": "Nål",
        "NavigationControl.ZoomIn": "Zooma in",
        "NavigationControl.ZoomOut": "Zooma ut",
      },
    });
  });

  it("holds the map to mapBounds() with drag rotation and touch pitch off", async () => {
    const { createBaseMap, mapBounds } = await load();
    createBaseMap({} as HTMLElement);
    expect(state.options).toMatchObject({
      maxBounds: mapBounds(),
      dragRotate: false,
      touchPitch: false,
    });
  });

  it("turns touch and keyboard rotation off on the built map", async () => {
    const { createBaseMap } = await load();
    createBaseMap({} as HTMLElement);
    expect(state.calls).toEqual(["touchZoomRotate", "keyboard"]);
  });

  it("adds no control without the option (the picker)", async () => {
    const { createBaseMap } = await load();
    createBaseMap({} as HTMLElement);
    createBaseMap({} as HTMLElement, { center: [11.9, 57.7], zoom: 15 });
    expect(state.controls).toEqual([]);
  });

  it("adds the zoom control with no compass when asked (the public map)", async () => {
    const { createBaseMap, maplibregl } = await load();
    createBaseMap({} as HTMLElement, undefined, { zoomControl: true });
    expect(state.controls).toHaveLength(1);
    expect(state.controls[0]).toBeInstanceOf(maplibregl.NavigationControl);
    expect(state.controls[0]).toMatchObject({ options: { showCompass: false } });
  });
});

describe("createBaseMap", () => {
  beforeEach(() => {
    state.mapError = null;
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns the map when MapLibre builds one", async () => {
    const { createBaseMap, maplibregl } = await load();
    expect(createBaseMap({} as HTMLElement)).toBeInstanceOf(maplibregl.Map);
  });

  it("returns NO_WEBGL2 when MapLibre throws GPUInitializationError", async () => {
    const { createBaseMap, maplibregl, NO_WEBGL2 } = await load();
    state.mapError = new maplibregl.GPUInitializationError({}, null);
    expect(createBaseMap({} as HTMLElement)).toBe(NO_WEBGL2);
  });

  it("throws any other error on", async () => {
    const { createBaseMap } = await load();
    state.mapError = new TypeError("a defect");
    expect(() => createBaseMap({} as HTMLElement)).toThrow("a defect");
  });

  it("returns null with no tiles URL, building no map", async () => {
    const { createBaseMap } = await load("");
    state.mapError = new TypeError("not reached");
    expect(createBaseMap({} as HTMLElement)).toBeNull();
  });
});
