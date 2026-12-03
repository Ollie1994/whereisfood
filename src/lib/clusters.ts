import { planMarkers, type MarkerEntry, type MarkerPlan, type PixelOffset, type TruckId } from "@/lib/live";
import { latOf, lngOf, worldX, worldY } from "@/lib/mercator";

// Markers that crowd at city zoom, grouped into counted clusters (the Phase 11 plan's step 8,
// #15 and #20): pure, no MapLibre, so its tests cover it. Coordinates leave here in MapLibre's
// `[lng, lat]` order.

// From this zoom on, nothing groups: every truck has its own marker, and trucks at one spot keep
// #248's fan-out (#20), since they share coordinates and would never split by distance. No higher
// than the first view's cap, `FIRST_VIEW_MAX_ZOOM` (`clusters.test.ts` checks it), so a day with
// every truck at one spot opens fanned out. #573 tunes it in a browser (open decision 2).
export const SPLIT_ZOOM = 14;

// Below `SPLIT_ZOOM`, markers or clusters whose positions are closer than this, in screen pixels
// at the floored zoom, are grouped. Shown at a zoom up to a whole step above the floor, they are
// drawn up to twice as far apart. #573 tunes it (open decision 2).
export const CLUSTER_DISTANCE = 40;

// One counted icon. `members` are its trucks in truck id order, two or more; their count is its
// number. `lngLat` is their centroid in Mercator, so a pan or a zoom moves it with the map.
// `key` is what `diffClusters` matches a live icon by: unique among a layout's clusters, kept
// from the icon shown before where there is one (`clusterMarkers`), and never a truck id (a UUID,
// `0001_baseline.sql`), since it starts `cluster:`, so a marker and an icon can't share one.
export type ClusterKey = string;
export type Cluster = { key: ClusterKey; members: TruckId[]; lngLat: [number, number] };

// What the map shows at one floored zoom: the trucks drawn on their own, as `markerFor` gives
// them, and the clusters, by key. Every truck of the input is in exactly one of the two.
export type ClusterLayout = {
  singles: ReadonlyMap<TruckId, MarkerEntry>;
  clusters: ReadonlyMap<ClusterKey, Cluster>;
};

type Group = { members: TruckId[]; sumX: number; sumY: number };

// By UTF-16 code unit, for truck ids and keys: no locale, so the order is the same everywhere.
function byCodeUnit(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// The markers at `zoom`, floored, so a pinch across 12.1 to 12.9 regroups nothing. At or above
// `SPLIT_ZOOM`, all single. Below it, grouped by centroid: the closest pair of groups closer than
// `CLUSTER_DISTANCE` merges into one at their members' mean position, until no pair is, so at the
// floored zoom no two of its icons and markers are closer than that. The input is taken in truck
// id order and a tie goes to the pair found first in it, so the same markers group the same way
// whatever the map's order. Trucks at one spot are 0 px apart, so they always merge below the
// split zoom; a single below it never shares its coordinates, and `fanOffsets` gives it [0, 0].
// A limit: the cost is cubic in the trucks. Timed at zoom 10 under Vitest on the developer's
// machine, trucks scattered over about 11 × 12 km (the PR for #572): under 1 ms at 30, 5 ms at
// 100, 33 ms at 200 and 270 ms at 400; a phone is not timed.
//
// `shown` are the clusters shown now (`diffClusters`' `prev`). Each new cluster takes the key of
// the shown one it shares the most trucks with, each key going once: the pairs sharing most first,
// a tie to the new cluster first in the groups' order, then the key first by `byCodeUnit`. So
// an icon that gains or loses a member, the truck it was keyed by included, is updated in place,
// not rebuilt, and an icon is never moved to a group it shares no truck with. It can move to one
// it shares a single truck with, where that truck went, when no other group takes its key
// (`clusters.test.ts`). A cluster sharing none, or whose shown ones went to others, gets
// `cluster:` and its first member, numbered `#2`, `#3`… past any key shown. Two new ones can't
// collide: a truck is in one cluster at most, and `trucks.id` is a `uuid` (`0001_baseline.sql`),
// which holds no `#`. A limit: the keys are handed out greedily, most shared first, so a group can
// take a key another needed while a second key was free for it, by a tie or by sharing more with
// it; that other then gets a new key, an icon rebuilt that a best matching would have kept (rounds
// 2 and 3 of the PR for #572).
export function clusterMarkers(
  markers: ReadonlyMap<TruckId, MarkerEntry>,
  zoom: number,
  shown: Iterable<Cluster> = [],
): ClusterLayout {
  const z = Math.floor(zoom);
  const ids = [...markers.keys()].sort(byCodeUnit);
  if (z >= SPLIT_ZOOM) return { singles: new Map(ids.map((truckId) => [truckId, markers.get(truckId)!])), clusters: new Map() };

  const groups: Group[] = ids.map((truckId) => {
    const { entry } = markers.get(truckId)!;
    return { members: [truckId], sumX: worldX(entry.longitude), sumY: worldY(entry.latitude) };
  });
  const scale = 2 ** z;
  for (;;) {
    let best: [number, number] | null = null;
    let closest = CLUSTER_DISTANCE;
    for (let i = 0; i < groups.length; i++) {
      const a = groups[i];
      for (let j = i + 1; j < groups.length; j++) {
        const b = groups[j];
        const d = Math.hypot(
          (a.sumX / a.members.length - b.sumX / b.members.length) * scale,
          (a.sumY / a.members.length - b.sumY / b.members.length) * scale,
        );
        if (d < closest) {
          closest = d;
          best = [i, j];
        }
      }
    }
    if (!best) break;
    const [i, j] = best;
    const [a, b] = [groups[i], groups[j]];
    groups[i] = { members: [...a.members, ...b.members].sort(byCodeUnit), sumX: a.sumX + b.sumX, sumY: a.sumY + b.sumY };
    groups.splice(j, 1);
  }

  const singles = new Map<TruckId, MarkerEntry>();
  const many = groups.filter(({ members }) => {
    if (members.length > 1) return true;
    singles.set(members[0], markers.get(members[0])!);
    return false;
  });
  const keys = clusterKeys(many, shown);
  const clusters = new Map<ClusterKey, Cluster>();
  // The position from the members in id order, not the merges' running sums: float addition
  // depends on its order, so the same trucks at the same places give the same `lngLat`, bit for
  // bit, which `diffClusters` compares with `===`.
  many.forEach(({ members }, i) => {
    let x = 0;
    let y = 0;
    for (const truckId of members) {
      const { entry } = markers.get(truckId)!;
      x += worldX(entry.longitude);
      y += worldY(entry.latitude);
    }
    const n = members.length;
    clusters.set(keys[i], { key: keys[i], members, lngLat: [lngOf(x / n), latOf(y / n)] });
  });
  return { singles, clusters };
}

// The key of each of `groups`, by `clusterMarkers`' rule for `shown`.
function clusterKeys(groups: readonly Group[], shown: Iterable<Cluster>): ClusterKey[] {
  const shownOf = new Map<TruckId, ClusterKey>();
  const taken = new Set<ClusterKey>();
  for (const { key, members } of shown) {
    taken.add(key);
    for (const truckId of members) shownOf.set(truckId, key);
  }
  const pairs: { group: number; key: ClusterKey; shared: number }[] = [];
  groups.forEach(({ members }, group) => {
    const shared = new Map<ClusterKey, number>();
    for (const truckId of members) {
      const key = shownOf.get(truckId);
      if (key !== undefined) shared.set(key, (shared.get(key) ?? 0) + 1);
    }
    for (const [key, count] of shared) pairs.push({ group, key, shared: count });
  });
  pairs.sort((a, b) => b.shared - a.shared || a.group - b.group || byCodeUnit(a.key, b.key));
  const keys: (ClusterKey | undefined)[] = groups.map(() => undefined);
  const given = new Set<ClusterKey>();
  for (const { group, key } of pairs) {
    if (keys[group] === undefined && !given.has(key)) {
      keys[group] = key;
      given.add(key);
    }
  }
  return groups.map(({ members }, group) => {
    const kept = keys[group];
    if (kept !== undefined) return kept;
    let key = `cluster:${members[0]}`;
    for (let n = 2; taken.has(key); n++) key = `cluster:${members[0]}#${n}`;
    return key;
  });
}

export type ClusterDiff = { add: Cluster[]; update: Cluster[]; remove: ClusterKey[] };

// The single markers' plan is `planMarkers`' (`live.ts`), with #248's fan offsets and moves;
// the clusters', by key: a key only in `next` is added, one only in `prev` removed, and one in
// both updated if its members or position changed. A truck joining a cluster is removed from the
// singles and its cluster updated or added; one leaving it, added and the cluster updated or
// removed.
export type ClusterPlan = { markers: MarkerPlan; clusters: ClusterDiff };

function sameCluster(a: Cluster, b: Cluster): boolean {
  return (
    a.lngLat[0] === b.lngLat[0] &&
    a.lngLat[1] === b.lngLat[1] &&
    a.members.length === b.members.length &&
    a.members.every((truckId, i) => truckId === b.members[i])
  );
}

// What the map applies to go from `prev` to `next`, so only changed elements update (`CLAUDE.md`,
// "UI Rules"). `next` is grouped with `prev.clusters.values()` as `clusterMarkers`' `shown`.
// `offsetOf` reads a live single marker's offset, as `planMarkers` takes it.
export function diffClusters(
  prev: ClusterLayout,
  next: ClusterLayout,
  offsetOf: (truckId: TruckId) => PixelOffset | undefined,
): ClusterPlan {
  const clusters: ClusterDiff = { add: [], update: [], remove: [] };
  for (const [key, cluster] of next.clusters) {
    const old = prev.clusters.get(key);
    if (!old) clusters.add.push(cluster);
    else if (!sameCluster(old, cluster)) clusters.update.push(cluster);
  }
  for (const key of prev.clusters.keys()) {
    if (!next.clusters.has(key)) clusters.remove.push(key);
  }
  return { markers: planMarkers(prev.singles, next.singles, offsetOf), clusters };
}
