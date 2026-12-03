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
// `key` is one of `members`, unique among clusters since a truck is in one at most, and the
// key `diffClusters` matches a live icon by.
export type Cluster = { key: TruckId; members: TruckId[]; lngLat: [number, number] };

// What the map shows at one floored zoom: the trucks drawn on their own, as `markerFor` gives
// them, and the clusters, by key. Every truck of the input is in exactly one of the two.
export type ClusterLayout = {
  singles: ReadonlyMap<TruckId, MarkerEntry>;
  clusters: ReadonlyMap<TruckId, Cluster>;
};

type Group = { members: TruckId[]; sumX: number; sumY: number };

function byId(a: TruckId, b: TruckId): number {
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
// `keep` are the keys of the clusters shown now (`diffClusters`' `prev`): a cluster that holds
// one keeps it, the first in id order where it holds several, so an icon that gains or loses a
// member is updated in place, not rebuilt. Otherwise its key is its first member.
export function clusterMarkers(
  markers: ReadonlyMap<TruckId, MarkerEntry>,
  zoom: number,
  keep: Iterable<TruckId> = [],
): ClusterLayout {
  const z = Math.floor(zoom);
  if (z >= SPLIT_ZOOM) return { singles: new Map(markers), clusters: new Map() };

  const groups: Group[] = [...markers.keys()].sort(byId).map((truckId) => {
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
    groups[i] = { members: [...a.members, ...b.members].sort(byId), sumX: a.sumX + b.sumX, sumY: a.sumY + b.sumY };
    groups.splice(j, 1);
  }

  const kept = new Set(keep);
  const singles = new Map<TruckId, MarkerEntry>();
  const clusters = new Map<TruckId, Cluster>();
  for (const { members, sumX, sumY } of groups) {
    if (members.length === 1) {
      singles.set(members[0], markers.get(members[0])!);
      continue;
    }
    const key = members.find((truckId) => kept.has(truckId)) ?? members[0];
    const n = members.length;
    clusters.set(key, { key, members, lngLat: [lngOf(sumX / n), latOf(sumY / n)] });
  }
  return { singles, clusters };
}

export type ClusterDiff = { add: Cluster[]; update: Cluster[]; remove: TruckId[] };

// The single markers' plan is `planMarkers`' (`live.ts`), with #248's fan offsets and moves;
// the clusters', by key: a key only in `next` is added, one only in `prev` removed, and one in
// both updated if its members or position changed. A truck joining a cluster is removed from the
// singles and the cluster updated; one leaving it, added and the cluster updated or removed.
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
// "UI Rules"). `next` is grouped with `prev`'s keys kept (`clusterMarkers`' `keep`). `offsetOf`
// reads a live single marker's offset, as `planMarkers` takes it.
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
