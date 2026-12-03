import {
  compareTrucks,
  hoursText,
  instagramHandle,
  noticeText,
  startsAtMs,
  statusText,
  type FetchState,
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
  // `statusText`: "Öppet nu" or "Öppnar 17:00"; `open` for the row's look, as the popup's.
  status: string;
  open: boolean;
  // `instagramHandle`, as the popup links it: no leading "@", null for none.
  instagram: string | null;
  // `directionsUrl` to the entry's place, as the popup links it.
  directions: string;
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
      open: marker.status === "open",
      instagram: instagramHandle(marker.entry.truck.instagram_handle),
      directions: directionsUrl(marker.entry.latitude, marker.entry.longitude),
    }));
}

// Google Maps' universal directions link to the coordinates (the plan's #19): it opens the Maps
// app on a phone, or the web. The destination is latitude, then longitude, as given; the app
// reads no location, and the visitor's app routes from where they are (#11, D2). JavaScript
// prints a non-zero magnitude below 1e-6, or 1e21 and up, in exponent form (`1e-7`), not the
// decimal the URL was written for: no app write gets there, each held to `GOTHENBURG_BBOX`
// (`geo.ts`' `isInGothenburg`, which `validators/location.ts` applies), though a row written
// by hand could, the schema having no range CHECK (`live.ts`).
export function directionsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
}

// The owner's text for a list with no row (open decision 6, on #569): the map's empty-day text
// (the plan's #21) with "i listan" for "på kartan", true on the same two days.
export const LIST_EMPTY = "Inga foodtruckar i listan just nu";

// The list's notice: `noticeText`'s, the failure texts included, so a failed poll keeps the
// rows and says so as the map does (open decision 6, on #569), but its own empty text, and
// never the map's no-WebGL2 text, since the list needs no map.
export function listNoticeText(fetchState: FetchState, rowCount: number): string | null {
  if (fetchState === "ok" && rowCount === 0) return LIST_EMPTY;
  return noticeText(fetchState, rowCount);
}
