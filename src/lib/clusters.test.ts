import { describe, expect, it } from "vitest";
import { CLUSTER_DISTANCE, SPLIT_ZOOM, clusterMarkers, diffClusters, type ClusterLayout } from "@/lib/clusters";
import { FIRST_VIEW_MAX_ZOOM } from "@/lib/first-view";
import type { LiveEntry, MarkerEntry, PixelOffset } from "@/lib/live";

// Distances are set in screen pixels by Web Mercator in a 512 px world, its own formula here,
// not `mercator.ts`'.

const LAT = 57.7;
const LNG = 11.95;
// Degrees of longitude per screen pixel at zoom `z`.
const degPerPx = (z: number) => 360 / (512 * 2 ** z);
// A point `px` screen pixels east of (LAT, LNG) at zoom 13.
const east = (px: number) => LNG + px * degPerPx(13);

function marker(id: string, latitude: number, longitude: number, overrides: Partial<MarkerEntry> = {}): MarkerEntry {
  const entry: LiveEntry = {
    id: `${id}-entry`,
    truck: { id, name: `Bil ${id}`, instagram_handle: null, cuisine_type: null },
    latitude,
    longitude,
    label: null,
    starts_at: "2026-10-31T10:00:00+00:00",
    ends_at: "2026-10-31T13:00:00+00:00",
    updated_at: "2026-10-31T07:00:00+00:00",
  };
  return { entry, status: "open", ...overrides };
}
const markers = (...list: MarkerEntry[]) => new Map(list.map((m) => [m.entry.truck.id, m]));
const ids = (layout: ClusterLayout) => ({
  singles: [...layout.singles.keys()].sort(),
  clusters: [...layout.clusters.values()].map((c) => c.members),
});
// No live marker yet: the hook's `offsetOf` for a layout drawn from empty.
const none = (): PixelOffset | undefined => undefined;
const EMPTY: ClusterLayout = { singles: new Map(), clusters: new Map() };

const x0 = (lng: number) => ((lng + 180) / 360) * 512;
const y0 = (lat: number) => ((180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) / 360) * 512;

describe("the split zoom", () => {
  it("is no higher than the first view's cap, so a one-spot day opens fanned out", () => {
    expect(SPLIT_ZOOM).toBeLessThanOrEqual(FIRST_VIEW_MAX_ZOOM);
  });
});

describe("clusterMarkers", () => {
  it("leaves markers far apart single", () => {
    const layout = clusterMarkers(markers(marker("a", LAT, east(0)), marker("b", LAT, east(100))), 13);
    expect(ids(layout)).toEqual({ singles: ["a", "b"], clusters: [] });
  });

  it("groups crowded markers below the split zoom, with their count, centroid and members", () => {
    const a = marker("a", LAT, east(0));
    const b = marker("b", LAT, east(20));
    const layout = clusterMarkers(markers(b, a), 13);
    expect(layout.singles.size).toBe(0);
    const [cluster] = [...layout.clusters.values()];
    expect(layout.clusters.size).toBe(1);
    expect(cluster.members).toEqual(["a", "b"]);
    expect(cluster.members.length).toBe(2);
    expect(cluster.key).toBe("a");
    expect(cluster.lngLat[0]).toBeCloseTo(east(10), 10);
    expect(cluster.lngLat[1]).toBeCloseTo(LAT, 10);
  });

  it("groups by the screen distance at the floored zoom: 12.1 and 12.9 alike", () => {
    // 60 px apart at zoom 13, so 30 at 12: grouped at 12.x, not at 13.
    const list = markers(marker("a", LAT, east(0)), marker("b", LAT, east(60)));
    expect(clusterMarkers(list, 12.1)).toEqual(clusterMarkers(list, 12.9));
    expect(clusterMarkers(list, 12.9).clusters.size).toBe(1);
    expect(clusterMarkers(list, 13).clusters.size).toBe(0);
  });

  it("groups nothing at and above the split zoom, trucks at one spot included", () => {
    const list = markers(marker("a", LAT, LNG), marker("b", LAT, LNG), marker("c", LAT, LNG + 1e-5));
    for (const zoom of [SPLIT_ZOOM, SPLIT_ZOOM + 0.5, SPLIT_ZOOM + 4]) {
      expect(ids(clusterMarkers(list, zoom))).toEqual({ singles: ["a", "b", "c"], clusters: [] });
    }
    expect(ids(clusterMarkers(list, SPLIT_ZOOM - 0.01))).toEqual({ singles: [], clusters: [["a", "b", "c"]] });
  });

  it("keeps a single's entry as given", () => {
    const a = marker("a", LAT, east(0));
    expect(clusterMarkers(markers(a), 13).singles.get("a")).toBe(a);
    expect(clusterMarkers(markers(a), SPLIT_ZOOM).singles.get("a")).toBe(a);
  });

  it("merges the closest pair first, then measures from the cluster's centroid", () => {
    // a and b, 30 px apart, merge before b and c, 32 px; their centroid is then 47 px from c,
    // past the distance.
    const layout = clusterMarkers(markers(marker("a", LAT, east(0)), marker("b", LAT, east(30)), marker("c", LAT, east(62))), 13);
    expect(ids(layout)).toEqual({ singles: ["c"], clusters: [["a", "b"]] });
    // b and c, 10 px apart, merge first; a, 32 px from b, is then 37 px from their centroid.
    const tight = clusterMarkers(markers(marker("a", LAT, east(0)), marker("b", LAT, east(32)), marker("c", LAT, east(42))), 13);
    expect(ids(tight)).toEqual({ singles: [], clusters: [["a", "b", "c"]] });
  });

  // Longitudes whose Mercator x is exact in floating point: −180 + m · 45 / 2^14 projects to
  // m / 256 world pixels, so a step of `m` is 2^z / 256 screen pixels at zoom `z`, exactly, and
  // distances can tie.
  const exact = (m: number) => -180 + ((69887 + m) * 45) / 16384;

  it("leaves markers exactly the distance apart single", () => {
    // 5 steps at zoom 11: 5 · 2048 / 256 = 40 px.
    const list = markers(marker("a", LAT, exact(0)), marker("b", LAT, exact(5)));
    expect(ids(clusterMarkers(list, 11))).toEqual({ singles: ["a", "b"], clusters: [] });
    expect(ids(clusterMarkers(list, 10))).toEqual({ singles: [], clusters: [["a", "b"]] });
  });

  it("breaks a tie by id order, whatever the map's order", () => {
    // p between q and r, 32 px from each at zoom 13: p and q merge, their centroid is 48 px from
    // r. In the map's order, r and p would be the first tied pair.
    const p = marker("p", LAT, exact(0));
    const q = marker("q", LAT, exact(-1));
    const r = marker("r", LAT, exact(1));
    for (const list of [markers(p, q, r), markers(r, q, p)]) {
      expect(ids(clusterMarkers(list, 13))).toEqual({ singles: ["r"], clusters: [["p", "q"]] });
    }
  });

  it("groups the same input the same way, whatever the map's order", () => {
    const list = Array.from({ length: 12 }, (_, i) => marker(`t${i}`, LAT + (i % 3) * 0.0004, east(i * 13)));
    const one = clusterMarkers(markers(...list), 12);
    expect(clusterMarkers(markers(...[...list].reverse()), 12)).toEqual(one);
    expect(clusterMarkers(markers(...list), 12)).toEqual(one);
  });

  it("puts every truck in exactly one element, none drawn closer than the distance, and trucks at one spot together", () => {
    // A fixed scatter over a few kilometres, by a small linear congruential generator.
    let seed = 7;
    const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const list = Array.from({ length: 60 }, (_, i) => marker(`t${String(i).padStart(2, "0")}`, LAT + next() * 0.03, LNG + next() * 0.06));
    list.push(marker("s1", LAT + 0.01, LNG + 0.01), marker("s2", LAT + 0.01, LNG + 0.01));
    for (const zoom of [10, 11, 12, 13]) {
      const layout = clusterMarkers(markers(...list), zoom);
      const placed = [...layout.singles.keys(), ...[...layout.clusters.values()].flatMap((c) => c.members)].sort();
      expect(placed).toEqual(list.map((m) => m.entry.truck.id).sort());
      const at = [
        ...[...layout.singles.values()].map(({ entry }) => [entry.longitude, entry.latitude]),
        ...[...layout.clusters.values()].map((c) => c.lngLat),
      ];
      for (let i = 0; i < at.length; i++) {
        for (let j = i + 1; j < at.length; j++) {
          const d = Math.hypot(x0(at[i][0]) - x0(at[j][0]), y0(at[i][1]) - y0(at[j][1])) * 2 ** zoom;
          expect(d).toBeGreaterThanOrEqual(CLUSTER_DISTANCE - 1e-6);
        }
      }
      expect([...layout.clusters.values()].some((c) => c.members.includes("s1") && c.members.includes("s2"))).toBe(true);
      // So no single below the split zoom is fanned.
      for (const [, offset] of diffClusters(EMPTY, layout, none).markers.add) expect(offset).toEqual([0, 0]);
    }
  });

  it("keeps a shown cluster's key, the first in id order where it holds several", () => {
    const list = markers(marker("b", LAT, east(0)), marker("c", LAT, east(10)), marker("a", LAT, east(20)));
    expect([...clusterMarkers(list, 13).clusters.keys()]).toEqual(["a"]);
    expect([...clusterMarkers(list, 13, ["c"]).clusters.keys()]).toEqual(["c"]);
    expect([...clusterMarkers(list, 13, ["c", "b"]).clusters.keys()]).toEqual(["b"]);
    // A key no longer in any cluster is dropped.
    expect([...clusterMarkers(list, 13, ["z"]).clusters.keys()]).toEqual(["a"]);
  });
});

describe("diffClusters", () => {
  const near = () => [marker("a", LAT, east(0)), marker("b", LAT, east(10))];
  const far = () => marker("c", LAT, east(200));
  // A layout drawn, then the next one grouped with its keys, as the hook does.
  const step = (prev: ClusterLayout, list: MarkerEntry[], zoom: number) => {
    const next = clusterMarkers(markers(...list), zoom, prev.clusters.keys());
    return { next, plan: diffClusters(prev, next, (id) => (prev.singles.has(id) ? [0, 0] : undefined)) };
  };

  it("draws everything from empty: singles with their offsets, clusters added", () => {
    const layout = clusterMarkers(markers(...near(), far()), 13);
    const plan = diffClusters(EMPTY, layout, none);
    expect(plan.markers.add.map(([m, offset]) => [m.entry.truck.id, offset])).toEqual([["c", [0, 0]]]);
    expect(plan.clusters.add.map((c) => c.members)).toEqual([["a", "b"]]);
  });

  it("is empty on an unchanged poll", () => {
    const shown = clusterMarkers(markers(...near(), far()), 13);
    const { plan } = step(shown, [...near(), far()], 13);
    expect(plan).toEqual({ markers: { add: [], update: [], remove: [], move: [] }, clusters: { add: [], update: [], remove: [] } });
  });

  it("changes only a single's marker when that truck changes", () => {
    const shown = clusterMarkers(markers(...near(), far()), 13);
    const { plan } = step(shown, [...near(), { ...far(), status: "later" }], 13);
    expect(plan.markers.update.map((m) => m.entry.truck.id)).toEqual(["c"]);
    expect(plan.markers.add).toEqual([]);
    expect(plan.markers.remove).toEqual([]);
    expect(plan.clusters).toEqual({ add: [], update: [], remove: [] });
  });

  it("changes only its cluster when a clustered truck moves, and nothing for one that changes in place", () => {
    const shown = clusterMarkers(markers(...near(), far()), 13);
    const moved = step(shown, [marker("a", LAT, east(0)), marker("b", LAT, east(12)), far()], 13).plan;
    expect(moved.clusters.update.map((c) => c.key)).toEqual(["a"]);
    expect(moved.clusters.add).toEqual([]);
    expect(moved.clusters.remove).toEqual([]);
    expect(moved.markers).toEqual({ add: [], update: [], remove: [], move: [] });
    // A clustered truck's status shows on no icon.
    const later = step(shown, [near()[0], { ...near()[1], status: "later" }, far()], 13).plan;
    expect(later.clusters).toEqual({ add: [], update: [], remove: [] });
  });

  it("updates a cluster gaining a member, its key kept though the newcomer sorts first", () => {
    const shown = clusterMarkers(markers(...near(), far()), 13);
    const { plan } = step(shown, [...near(), far(), marker("0", LAT, east(5))], 13);
    expect(plan.clusters.update.map((c) => [c.key, c.members])).toEqual([["a", ["0", "a", "b"]]]);
    expect(plan.clusters.add).toEqual([]);
    expect(plan.clusters.remove).toEqual([]);
    expect(plan.markers).toEqual({ add: [], update: [], remove: [], move: [] });
  });

  it("updates a cluster losing a member and draws the one that left on its own", () => {
    const three = [...near(), marker("d", LAT, east(5)), far()];
    const shown = clusterMarkers(markers(...three), 13);
    const { plan } = step(shown, [...near(), marker("d", LAT, east(100)), far()], 13);
    expect(plan.clusters.update.map((c) => [c.key, c.members])).toEqual([["a", ["a", "b"]]]);
    expect(plan.markers.add.map(([m, offset]) => [m.entry.truck.id, offset])).toEqual([["d", [0, 0]]]);
    expect(plan.markers.remove).toEqual([]);
  });

  it("removes a cluster left with one truck, drawing it as a marker, and builds one when a single joins another", () => {
    const shown = clusterMarkers(markers(...near(), far()), 13);
    const split = step(shown, [near()[0], marker("b", LAT, east(100)), far()], 13).plan;
    expect(split.clusters).toEqual({ add: [], update: [], remove: ["a"] });
    expect(split.markers.add.map(([m]) => m.entry.truck.id).sort()).toEqual(["a", "b"]);
    const joined = step(shown, [...near(), marker("c", LAT, east(220)), marker("e", LAT, east(225))], 13).plan;
    expect(joined.clusters.add.map((c) => [c.key, c.members])).toEqual([["c", ["c", "e"]]]);
    expect(joined.markers.remove).toEqual(["c"]);
  });

  it("removes the second key when two clusters merge, keeping the first's icon", () => {
    // Two clusters 50 px apart at 13 merge at 12, 25 px apart.
    const list = [marker("a", LAT, east(0)), marker("b", LAT, east(10)), marker("c", LAT, east(60)), marker("d", LAT, east(70))];
    const shown = clusterMarkers(markers(...list), 13);
    expect([...shown.clusters.keys()]).toEqual(["a", "c"]);
    const { plan } = step(shown, list, 12);
    expect(plan.clusters.update.map((c) => [c.key, c.members])).toEqual([["a", ["a", "b", "c", "d"]]]);
    expect(plan.clusters.remove).toEqual(["c"]);
    expect(plan.clusters.add).toEqual([]);
  });

  it("splits a spot's cluster at the split zoom into fanned markers", () => {
    const spot = [marker("a", LAT, LNG), marker("b", LAT, LNG)];
    const shown = clusterMarkers(markers(...spot), SPLIT_ZOOM - 1);
    const { plan } = step(shown, spot, SPLIT_ZOOM);
    expect(plan.clusters.remove).toEqual(["a"]);
    // `fanOffsets`, by name: "Bil a" left, "Bil b" right.
    expect(plan.markers.add.map(([m, offset]) => [m.entry.truck.id, offset])).toEqual([
      ["a", [-10, 0]],
      ["b", [10, 0]],
    ]);
  });

  it("keeps today's fan for markers on their own: a truck joining a spot from the split zoom moves the one there", () => {
    const shown = clusterMarkers(markers(marker("t", LAT, LNG)), SPLIT_ZOOM);
    const next = clusterMarkers(markers(marker("t", LAT, LNG), marker("u", LAT, LNG)), SPLIT_ZOOM, shown.clusters.keys());
    const plan = diffClusters(shown, next, (id) => (id === "t" ? [0, 0] : undefined));
    expect(plan.markers.add.map(([m, offset]) => [m.entry.truck.id, offset])).toEqual([["u", [10, 0]]]);
    expect(plan.markers.move).toEqual([["t", [-10, 0]]]);
  });
});
