import { describe, expect, it } from "vitest";
import { FIRST_VIEW_MAX_ZOOM, firstView, type Padding } from "@/lib/first-view";
import { GOTHENBURG_VIEW, type View } from "@/lib/map-view";
import { GOTHENBURG_BBOX } from "@/lib/geo";
import type { LiveEntry, MarkerEntry } from "@/lib/live";

// Each case projects the markers back to the screen with the view `firstView` gives, by Web
// Mercator in a 512 px world, and checks where they land.

const PHONE = { width: 360, height: 584 };
const CHROME: Padding = { top: 80, right: 16, bottom: 120, left: 16 };
const RADIUS = 9;

function marker(id: string, latitude: number, longitude: number): MarkerEntry {
  const entry: LiveEntry = {
    id: `${id}-entry`,
    truck: { id, name: id, instagram_handle: null, cuisine_type: null },
    latitude,
    longitude,
    label: null,
    starts_at: "2026-10-31T10:00:00+00:00",
    ends_at: "2026-10-31T13:00:00+00:00",
    updated_at: "2026-10-31T07:00:00+00:00",
  };
  return { entry, status: "open" };
}
const markers = (...list: MarkerEntry[]) => new Map(list.map((m) => [m.entry.truck.id, m]));

const x0 = (lng: number) => ((lng + 180) / 360) * 512;
const y0 = (lat: number) => ((180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) / 360) * 512;
function screen(view: View, viewport: { width: number; height: number }, lat: number, lng: number): [number, number] {
  const scale = 2 ** view.zoom;
  return [
    (x0(lng) - x0(view.center[0])) * scale + viewport.width / 2,
    (y0(lat) - y0(view.center[1])) * scale + viewport.height / 2,
  ];
}

const JARNTORGET = [57.6997, 11.9515] as const;

describe("firstView", () => {
  it("opens on Göteborg at zoom 13 with no marker", () => {
    expect(firstView(new Map(), PHONE, CHROME)).toEqual(GOTHENBURG_VIEW);
    expect(GOTHENBURG_VIEW.zoom).toBe(13);
  });

  it("opens one marker at the cap, in the middle of the padded area", () => {
    const view = firstView(markers(marker("a", ...JARNTORGET)), PHONE, CHROME);
    expect(view.zoom).toBe(FIRST_VIEW_MAX_ZOOM);
    const [x, y] = screen(view, PHONE, ...JARNTORGET);
    // Padded: 16 + 9 a side; 80 + 9 at the top, 120 + 9 at the bottom.
    expect(x).toBeCloseTo((16 + 9 + (360 - 16 - 9)) / 2, 6);
    expect(y).toBeCloseTo((80 + 9 + (584 - 120 - 9)) / 2, 6);
  });

  it("opens one spot, and two trucks metres apart, at the cap, never closer", () => {
    const spot = firstView(markers(marker("a", ...JARNTORGET), marker("b", ...JARNTORGET)), PHONE, CHROME);
    expect(spot.zoom).toBe(FIRST_VIEW_MAX_ZOOM);
    const near = firstView(markers(marker("a", ...JARNTORGET), marker("b", 57.69975, 11.95155)), PHONE, CHROME);
    expect(near.zoom).toBe(FIRST_VIEW_MAX_ZOOM);
  });

  it("fits trucks across the city inside the padding, the fan's offset and the marker's radius", () => {
    const list = [
      marker("a", ...JARNTORGET),
      marker("b", ...JARNTORGET), // a spot of two: fanned 10 px left and right (`fanOffsets`)
      marker("c", 57.7072, 11.9671),
      marker("d", 57.65, 11.91),
      marker("e", 57.75, 12.03),
    ];
    const view = firstView(markers(...list), PHONE, CHROME);
    expect(view.zoom).toBeLessThan(FIRST_VIEW_MAX_ZOOM);
    const fan = 10;
    const edges: number[] = [];
    for (const { entry } of list) {
      const [x, y] = screen(view, PHONE, entry.latitude, entry.longitude);
      edges.push(
        x - (CHROME.left + fan + RADIUS),
        PHONE.width - CHROME.right - fan - RADIUS - x,
        y - (CHROME.top + fan + RADIUS),
        PHONE.height - CHROME.bottom - fan - RADIUS - y,
      );
    }
    // Every marker inside; the fit touches the padding on at least one side.
    expect(Math.min(...edges)).toBeGreaterThan(-1e-6);
    expect(Math.min(...edges)).toBeLessThan(1e-6);
  });

  it("keeps the view inside the box for a marker near its edge, as MapLibre's constraint would", () => {
    // Centred, the marker would put the box's north edge 88 px below the screen's top.
    const view = firstView(markers(marker("n", 57.849, 11.97)), PHONE, CHROME);
    const [, north] = screen(view, PHONE, GOTHENBURG_BBOX.north, 11.97);
    expect(north).toBeCloseTo(0, 6);
  });

  it("on a screen wider than the box, opens where the box fills it, centred on the markers as far as it can", () => {
    const wide = { width: 2560, height: 1000 };
    const view = firstView(
      markers(marker("w", 57.7, GOTHENBURG_BBOX.west), marker("e", 57.7, GOTHENBURG_BBOX.east)),
      wide,
      CHROME,
    );
    // The fit would show past the box: the zoom is the one at which the box spans the width.
    const [west] = screen(view, wide, 57.7, GOTHENBURG_BBOX.west);
    const [east, y] = screen(view, wide, 57.7, GOTHENBURG_BBOX.east);
    expect(west).toBeCloseTo(0, 6);
    expect(east).toBeCloseTo(wide.width, 6);
    // Across, the box decides; down, the markers sit in the padded area's middle.
    expect(y).toBeCloseTo((80 + 9 + (1000 - 120 - 9)) / 2, 6);
    // The view stays inside the box: its top and bottom edges within the box's.
    const [, top] = screen(view, wide, GOTHENBURG_BBOX.north, 12);
    const [, bottom] = screen(view, wide, GOTHENBURG_BBOX.south, 12);
    expect(top).toBeLessThanOrEqual(1e-6);
    expect(bottom).toBeGreaterThanOrEqual(wide.height - 1e-6);
  });
});
