import {
  compareTrucks,
  hoursText,
  startsAtMs,
  statusText,
  type MarkerEntry,
  type TruckId,
} from "@/lib/live";

// The truck list on `/karta` (the Phase 11 plan's #14, step 5): pure, no React. Its rows come
// from `markerFor`'s map, so each row shows the same entry as the truck's marker: the open one,
// else the next one today. No location goes into the order (the plan's #11, D2).

export type ListRow = {
  truckId: TruckId;
  name: string;
  // The entry's `label`, the place's name, or null where the entry has none.
  place: string | null;
  // `hoursText`, as the popup shows it: "11:00–14:00".
  time: string;
  // `statusText`: "Öppet nu" or "Öppnar 17:00".
  status: string;
  instagram: string | null;
};

// One row per truck: the open ones first, then by start time, ties by `compareTrucks`, which
// never ties two trucks, so the rows don't depend on the map's order (`truck-list.test.ts`,
// "gives the same rows whatever order the entries come in", through `markerFor`).
export function listRows(markers: ReadonlyMap<TruckId, MarkerEntry>, now: Date): ListRow[] {
  return [...markers.values()]
    .sort(
      (a, b) =>
        (a.status === "open" ? 0 : 1) - (b.status === "open" ? 0 : 1) ||
        startsAtMs(a.entry) - startsAtMs(b.entry) ||
        compareTrucks(a.entry, b.entry),
    )
    .map((marker) => ({
      truckId: marker.entry.truck.id,
      name: marker.entry.truck.name,
      place: marker.entry.label,
      time: hoursText(marker.entry, now),
      status: statusText(marker),
      instagram: marker.entry.truck.instagram_handle,
    }));
}
