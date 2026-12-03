import { describe, expect, it } from "vitest";
import { CLUSTER_ICON_SIZE } from "@/lib/clusters";
import { FIRST_VIEW_MAX_ZOOM, elementPadding, firstView, firstViewChrome } from "@/lib/first-view";
import { GOTHENBURG_VIEW, type View } from "@/lib/map-view";
import { GOTHENBURG_BBOX } from "@/lib/geo";
import type { LiveEntry, MarkerEntry } from "@/lib/live";

// Each case projects the markers back to the screen with the view `firstView` gives, by Web
// Mercator in a 512 px world, and checks where they land.

const PHONE = { width: 360, height: 584 };
// The padding the hook passes, so the case that ships is the one tested.
const CHROME = firstViewChrome(16);
// Half the cluster icon, the larger element.
const RADIUS = CLUSTER_ICON_SIZE / 2;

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

describe("firstViewChrome", () => {
  it("is 80, 110 and 16 at a 16 px root font", () => {
    expect(firstViewChrome(16)).toEqual({ top: 80, right: 16, bottom: 110, left: 16 });
  });

  it("grows with the root font, as the toggle and notices do, but the 2 px of border", () => {
    // At 20 px ("Large" in Chrome): the toggle's top 70 + 55 + 10 + 2 = 137 px up.
    expect(firstViewChrome(20)).toEqual({ top: 100, right: 20, bottom: 137, left: 20 });
  });

  it("keeps the top clear of the zoom buttons' fixed 68 px at a small root font", () => {
    expect(firstViewChrome(12).top).toBe(68);
    // And the toggle's 56 px floor (`bottom-[max(3.5rem,56px)]`): 56 + 39 + 2.
    expect(firstViewChrome(12).bottom).toBe(97);
  });
});

describe("elementPadding", () => {
  it("adds half the cluster icon on every side, and the largest fan offset", () => {
    const one = elementPadding(CHROME, markers(marker("a", ...JARNTORGET)));
    expect(one).toEqual({ top: CHROME.top + 16, right: CHROME.right + 16, bottom: CHROME.bottom + 16, left: CHROME.left + 16 });
    // Two at one spot fan 10 px left and right (`fanOffsets`).
    const pair = elementPadding(CHROME, markers(marker("a", ...JARNTORGET), marker("b", ...JARNTORGET)));
    expect(pair.top).toBe(CHROME.top + 26);
  });
});

describe("firstView", () => {
  it("opens on Göteborg at zoom 13 with no marker", () => {
    const empty = firstView(new Map(), PHONE, CHROME);
    expect(empty).toEqual(GOTHENBURG_VIEW);
    // A copy, so changing it can't move `createBaseMap`'s default.
    expect(empty).not.toBe(GOTHENBURG_VIEW);
    expect(empty.center).not.toBe(GOTHENBURG_VIEW.center);
    expect(GOTHENBURG_VIEW.zoom).toBe(13);
  });

  it("opens one marker at the cap, in the middle of the padded area", () => {
    const view = firstView(markers(marker("a", ...JARNTORGET)), PHONE, CHROME);
    expect(view.zoom).toBe(FIRST_VIEW_MAX_ZOOM);
    const [x, y] = screen(view, PHONE, ...JARNTORGET);
    // In the middle of the chrome's area: the padding added to it is the same on every side.
    expect(x).toBeCloseTo((CHROME.left + RADIUS + (PHONE.width - CHROME.right - RADIUS)) / 2, 6);
    expect(y).toBeCloseTo((CHROME.top + RADIUS + (PHONE.height - CHROME.bottom - RADIUS)) / 2, 6);
  });

  it("opens one spot, and two trucks metres apart, at the cap, never closer", () => {
    const spot = firstView(markers(marker("a", ...JARNTORGET), marker("b", ...JARNTORGET)), PHONE, CHROME);
    expect(spot.zoom).toBe(FIRST_VIEW_MAX_ZOOM);
    const near = firstView(markers(marker("a", ...JARNTORGET), marker("b", 57.69975, 11.95155)), PHONE, CHROME);
    expect(near.zoom).toBe(FIRST_VIEW_MAX_ZOOM);
  });

  it("fits trucks across the city inside the padding, the fan's offset and an element's radius", () => {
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
    // Centred, the marker would put the box's north edge below the screen's top.
    const view = firstView(markers(marker("n", 57.849, 11.97)), PHONE, CHROME);
    const [, north] = screen(view, PHONE, GOTHENBURG_BBOX.north, 11.97);
    expect(north).toBeCloseTo(0, 6);
  });

  it("in portrait, opens where the box fills the height when the markers spread past what that shows across", () => {
    // About 83 % of the box's width apart, past the 55 % the padded area of a 360 × 584 view fits at the
    // fill zoom.
    const view = firstView(markers(marker("w", 57.7, 11.65), marker("e", 57.7, 12.15)), PHONE, CHROME);
    const [, north] = screen(view, PHONE, GOTHENBURG_BBOX.north, 11.97);
    const [, south] = screen(view, PHONE, GOTHENBURG_BBOX.south, 11.97);
    expect(north).toBeCloseTo(0, 6);
    expect(south).toBeCloseTo(PHONE.height, 6);
    // The stated limit: both markers past the screen's edges.
    const [west] = screen(view, PHONE, 57.7, 11.65);
    const [east] = screen(view, PHONE, 57.7, 12.15);
    expect(west).toBeLessThan(0);
    expect(east).toBeGreaterThan(PHONE.width);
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
    expect(y).toBeCloseTo((CHROME.top + RADIUS + (wide.height - CHROME.bottom - RADIUS)) / 2, 6);
    // The view stays inside the box: its top and bottom edges within the box's.
    const [, top] = screen(view, wide, GOTHENBURG_BBOX.north, 12);
    const [, bottom] = screen(view, wide, GOTHENBURG_BBOX.south, 12);
    expect(top).toBeLessThanOrEqual(1e-6);
    expect(bottom).toBeGreaterThanOrEqual(wide.height - 1e-6);
  });
});
