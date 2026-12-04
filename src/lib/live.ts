import { parseISO } from "date-fns";
import { MAP_UNSUPPORTED } from "@/lib/map-texts";
import { stockholmDay, stockholmMidnight, stockholmWallClock } from "@/lib/stockholm";
import { isTimestamp } from "@/lib/timestamp";
import type { Location, Truck } from "@/lib/types";

// The `/api/live` response contract and the pure helpers the service, the route, the
// map hooks and the popup share (Phase 6 plan, "Functions and types"). No React, no env
// and no clock: every function that needs the time takes `now`.

export type TruckId = Truck["id"];

// Field types come from the row types by `Pick`, so a migration that changes a column
// changes these too. Plan #11: the service builds each entry field by field.
export type LiveEntry = Pick<
  Location,
  "id" | "latitude" | "longitude" | "label" | "starts_at" | "ends_at" | "updated_at"
> & {
  truck: Pick<Truck, "id" | "name" | "instagram_handle" | "cuisine_type">;
};

export type LiveResponse = { entries: LiveEntry[] };

export type MarkerEntry = { entry: LiveEntry; status: "open" | "later" };

export type MarkerDiff = {
  add: MarkerEntry[];
  update: MarkerEntry[];
  remove: TruckId[];
};

// `useLocations`' state: `loading` until the first request finishes, then `ok` after a
// good response and `failing` after a failed one.
export type FetchState = "loading" | "ok" | "failing";

// --- The guard the client applies to a 2xx body ---------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

// MapLibre's `LngLat` constructor throws outside ±90 latitude and doesn't check
// longitude (`maplibre-gl-shared-dev.mjs` 6.11.2), and the schema has no range CHECK
// (`0001_baseline.sql`). Longitude is bounded to ±180 here all the same. NaN and
// ±Infinity fail the comparison (pinned in `live.test.ts`).
function isCoordinate(value: unknown, limit: number): value is number {
  return typeof value === "number" && Math.abs(value) <= limit;
}

// Exported for the service to drop a row that fails it (plan #20): `isLiveResponse`
// rejects a whole body for one bad entry.
export function isLiveEntry(value: unknown): value is LiveEntry {
  if (!isRecord(value)) return false;
  const truck = value.truck;
  if (!isRecord(truck)) return false;
  return (
    typeof value.id === "string" &&
    typeof truck.id === "string" &&
    typeof truck.name === "string" &&
    isNullableString(truck.instagram_handle) &&
    isNullableString(truck.cuisine_type) &&
    isNullableString(value.label) &&
    isCoordinate(value.latitude, 90) &&
    isCoordinate(value.longitude, 180) &&
    isTimestamp(value.starts_at) &&
    isTimestamp(value.ends_at) &&
    isTimestamp(value.updated_at)
  );
}

// One bad entry fails the whole body: the hook then keeps its last good data (plan #16).
export function isLiveResponse(body: unknown): body is LiveResponse {
  return isRecord(body) && Array.isArray(body.entries) && body.entries.every(isLiveEntry);
}

// --- Timestamps ------------------------------------------------------------------

// Every timestamp string is read here, by `parseISO`, never by another parser: given the
// string, date-fns-tz 3.2.0's `formatInTimeZone` parsed `…T24:00:00+00:00` as that day's
// 00:00 UTC where `parseISO` reads the next day's (probed, PR #190 round 2). The guard refuses
// hour 24 as well.
function instant(timestamp: string): Date {
  return parseISO(timestamp);
}

function ms(timestamp: string): number {
  return instant(timestamp).getTime();
}

// For `truck-list.ts`' order by start time, so its timestamps are read here too.
export function startsAtMs(entry: LiveEntry): number {
  return ms(entry.starts_at);
}

// --- Which entries and markers show -------------------------------------------------

// Entries not yet ended that start before the next Stockholm midnight after `now`.
export function todaysEntries(entries: readonly LiveEntry[], now: Date): LiveEntry[] {
  const nextMidnight = stockholmMidnight(stockholmDay(now) + 1).getTime();
  return entries.filter(
    (entry) => ms(entry.ends_at) > now.getTime() && ms(entry.starts_at) < nextMidnight,
  );
}

// One marker per truck (plan #12), among today's entries: the entry open at `now`, else
// the earliest later one. It applies `todaysEntries` itself, because the response holds
// entries up to `now + 26 h` and tomorrow's lunch must not show as "Öppnar 11:00".
export function markerFor(entries: readonly LiveEntry[], now: Date): Map<TruckId, MarkerEntry> {
  const markers = new Map<TruckId, MarkerEntry>();
  const t = now.getTime();
  for (const entry of todaysEntries(entries, now)) {
    const starts = ms(entry.starts_at);
    const status = starts <= t ? "open" : "later";
    const current = markers.get(entry.truck.id);
    if (
      !current ||
      (status === "open" && current.status === "later") ||
      (status === current.status && starts < ms(current.entry.starts_at))
    ) {
      markers.set(entry.truck.id, { entry, status });
    }
  }
  return markers;
}

// The entry id, the position, the status, and the fields #182 lists as the popup's. A
// field the popup starts showing goes in here too, or an open popup keeps the old value.
function sameMarker(a: MarkerEntry, b: MarkerEntry): boolean {
  return (
    a.entry.id === b.entry.id &&
    a.entry.latitude === b.entry.latitude &&
    a.entry.longitude === b.entry.longitude &&
    a.status === b.status &&
    a.entry.label === b.entry.label &&
    a.entry.starts_at === b.entry.starts_at &&
    a.entry.ends_at === b.entry.ends_at &&
    a.entry.updated_at === b.entry.updated_at &&
    a.entry.truck.name === b.entry.truck.name &&
    a.entry.truck.cuisine_type === b.entry.truck.cuisine_type &&
    a.entry.truck.instagram_handle === b.entry.truck.instagram_handle
  );
}

// Whether two marker sets would draw the same: the same trucks, each `sameMarker`. A tick that
// changes no truck's status, and a poll that changes nothing, give `useLocations` an equal set,
// which it keeps as the one before, so `useMapLibre` doesn't regroup the map for it (IS #595).
export function sameMarkers(
  a: ReadonlyMap<TruckId, MarkerEntry>,
  b: ReadonlyMap<TruckId, MarkerEntry>,
): boolean {
  if (a.size !== b.size) return false;
  for (const [truckId, marker] of a) {
    const other = b.get(truckId);
    if (!other || !sameMarker(marker, other)) return false;
  }
  return true;
}

// What `useMapLibre` applies to its live markers, keyed by truck id (plan #14).
export function diffMarkers(
  prev: ReadonlyMap<TruckId, MarkerEntry>,
  next: ReadonlyMap<TruckId, MarkerEntry>,
): MarkerDiff {
  const diff: MarkerDiff = { add: [], update: [], remove: [] };
  for (const [truckId, marker] of next) {
    const old = prev.get(truckId);
    if (!old) diff.add.push(marker);
    else if (!sameMarker(old, marker)) diff.update.push(marker);
  }
  for (const truckId of prev.keys()) {
    if (!next.has(truckId)) diff.remove.push(truckId);
  }
  return diff;
}

// --- Markers that share a spot ----------------------------------------------------------

export type PixelOffset = [number, number];

// Neighbours in a fan are at least this far apart, centre to centre, after rounding: the
// marker's drawn size (`useMapLibre`'s `createMarkerElement`, which says it) and 2 px between
// them (the owner's choice, IS #248; the owner's call on IS #574 to keep the 2 px with the ring).
// The smallest radius is half of it, two trucks side by side, in whole pixels.
const FAN_SPACING = 22;
const FAN_MIN_RADIUS = Math.ceil(FAN_SPACING / 2);

// Half away from zero, after absorbing float error near .5: `Math.round` rounds -10.5 up to
// -10, and 21 sin(150°) is 10.500000000000007 where 21 sin(-30°) is -10.5, so a six-truck fan
// at radius 21, under the 20 px spacing of the time, came out 20 px apart on its right and 22 on
// its left (probed, round 3 on PR #436).
export function roundPx(value: number): number {
  return Math.sign(value) * Math.floor(Math.abs(value) + 0.5 + 1e-9) || 0;
}

// `n` whole-pixel points around the spot, mirror-symmetric about the vertical: two left and
// right; more on a circle from the top (-90°), clockwise on screen (y grows down).
function fanPoints(n: number, radius: number): PixelOffset[] {
  return Array.from({ length: n }, (_, i) => {
    const angle = n === 2 ? Math.PI * (i + 1) : -Math.PI / 2 + (2 * Math.PI * i) / n;
    return [roundPx(radius * Math.cos(angle)), roundPx(radius * Math.sin(angle))];
  });
}

// One collator: `localeCompare` builds one per call. Where an engine has no Swedish data it
// falls back to its default order (Ö sorting like O), a limit.
const SWEDISH = new Intl.Collator("sv");

// By truck name, Swedish alphabetical, ties by truck id, so two trucks never compare equal and
// a sort by it doesn't depend on the map's order. `fanOffsets` orders each spot by it
// (`live.test.ts`, "in name order whatever the map's order"); `truck-list.ts`' `listRows`
// breaks its ties with it.
export function compareTrucks(a: LiveEntry, b: LiveEntry): number {
  return (
    SWEDISH.compare(a.truck.name, b.truck.name) ||
    (a.truck.id < b.truck.id ? -1 : a.truck.id > b.truck.id ? 1 : 0)
  );
}

function closestPair(points: readonly PixelOffset[]): number {
  let closest = Infinity;
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      closest = Math.min(closest, Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]));
    }
  }
  return closest;
}

// The owner's choice on IS #248: markers whose entries have exactly the same coordinates
// (a known spot from `spots.ts` gives every truck there the same pair) are drawn apart on
// screen, each at its real coordinates with a pixel offset. Ordered by `compareTrucks`, so a
// spot's places don't depend on the map's order. The radius is the smallest from
// `FAN_MIN_RADIUS` up, in whole pixels, at which the rounded points keep `FAN_SPACING`. The
// search starts where that can first happen: `roundPx` moves a coordinate at most 0.5 px plus
// its 1e-9 epsilon, so a point at most a hair over √2/2 px and a pair a hair over √2 px, and
// below `(FAN_SPACING - √2 - 1e-6) / (2 sin(π/n))` neighbours are too close however they
// round. A truck alone gets [0, 0].
export function fanOffsets(markers: ReadonlyMap<TruckId, MarkerEntry>): Map<TruckId, PixelOffset> {
  const spots = new Map<string, LiveEntry[]>();
  for (const { entry } of markers.values()) {
    const key = `${entry.latitude} ${entry.longitude}`;
    const group = spots.get(key);
    if (group) group.push(entry);
    else spots.set(key, [entry]);
  }
  const offsets = new Map<TruckId, PixelOffset>();
  for (const group of spots.values()) {
    group.sort(compareTrucks);
    const n = group.length;
    if (n === 1) {
      offsets.set(group[0].truck.id, [0, 0]);
      continue;
    }
    let radius = Math.max(FAN_MIN_RADIUS, Math.ceil((FAN_SPACING - Math.SQRT2 - 1e-6) / (2 * Math.sin(Math.PI / n))));
    let points = fanPoints(n, radius);
    while (closestPair(points) < FAN_SPACING) points = fanPoints(n, ++radius);
    group.forEach((entry, i) => offsets.set(entry.truck.id, points[i]));
  }
  return offsets;
}

// The trucks in both `prev` and `next` whose offset changed. A truck only in `next` is new,
// and its marker is built with its offset.
export function changedOffsets(
  prev: ReadonlyMap<TruckId, PixelOffset>,
  next: ReadonlyMap<TruckId, PixelOffset>,
): [TruckId, PixelOffset][] {
  const changed: [TruckId, PixelOffset][] = [];
  for (const [truckId, offset] of next) {
    const before = prev.get(truckId);
    if (before && (before[0] !== offset[0] || before[1] !== offset[1])) changed.push([truckId, offset]);
  }
  return changed;
}

export type MarkerPlan = Omit<MarkerDiff, "add"> & {
  // Each new truck's marker entry and its offset.
  add: [MarkerEntry, PixelOffset][];
  // The live markers to move: their offset now (`offsetOf`) differs from their new one.
  move: [TruckId, PixelOffset][];
};

// What `useMapLibre` applies in one commit. `offsetOf` reads a live marker's offset as
// MapLibre holds it. A fan's offsets follow its trucks' coordinates and names, which only
// an add, update or remove changes, so they are recomputed, and live offsets read, only
// then (and on any update, a status change included, whose offsets come out the same); a
// tick alone moves nothing. A truck joining or leaving a spot, moving, or a rename that
// re-sorts a spot moves the others there.
export function planMarkers(
  prev: ReadonlyMap<TruckId, MarkerEntry>,
  next: ReadonlyMap<TruckId, MarkerEntry>,
  offsetOf: (truckId: TruckId) => PixelOffset | undefined,
): MarkerPlan {
  const { add, update, remove } = diffMarkers(prev, next);
  if (!add.length && !update.length && !remove.length) return { add: [], update, remove, move: [] };
  const offsets = fanOffsets(next);
  const current = new Map<TruckId, PixelOffset>();
  for (const truckId of next.keys()) {
    const offset = offsetOf(truckId);
    if (offset) current.set(truckId, offset);
  }
  return {
    // `fanOffsets` keys every truck of `next`, the added ones included.
    add: add.map((marker): [MarkerEntry, PixelOffset] => [marker, offsets.get(marker.entry.truck.id)!]),
    update,
    remove,
    move: changedOffsets(current, offsets),
  };
}

// --- Popup text ------------------------------------------------------------------------

// Stockholm wall time through `stockholm.ts`'s `Intl` reading, not date-fns-tz 3.2.0's
// `formatInTimeZone`, which was an hour late for a Stockholm wall time inside the host's own
// DST gap: 2026-03-08 01:30Z read "03:30" on a New York host (IS #239; `live.test.ts`'s
// host-zone cases).
function clock(date: Date): string {
  return stockholmWallClock(date).time;
}

// Index = ISO weekday - 1 (Monday first), and month - 1.
const WEEKDAYS = ["måndags", "tisdags", "onsdags", "torsdags", "fredags", "lördags", "söndags"];
const MONTHS = ["jan", "feb", "mars", "apr", "maj", "juni", "juli", "aug", "sep", "okt", "nov", "dec"];

// The weekday of Stockholm day `day` (`stockholmDay`'s count): day 0, 1970-01-01, was a
// Thursday.
function weekday(day: number): string {
  return WEEKDAYS[(((day + 3) % 7) + 7) % 7];
}

// "24 okt" in Stockholm, with the year when it isn't `now`'s: "20 dec 2025".
// The day and month are read from the end of `stockholmWallClock`'s date, not by splitting
// on "-", which a year before 1 also holds ("-0001-12-31").
function shortDate(date: Date, now: Date): string {
  const wall = stockholmWallClock(date).date;
  const year = wall.slice(0, -6);
  const text = `${Number(wall.slice(-2))} ${MONTHS[Number(wall.slice(-5, -3)) - 1]}`;
  return year === stockholmWallClock(now).date.slice(0, -6) ? text : `${text} ${year}`;
}

// The word for Stockholm day `day` (the day of `date`), seen from `today`, `now`'s.
function dayWord(day: number, today: number, date: Date, now: Date): string {
  if (day === today) return "idag";
  if (day === today - 1) return "igår";
  if (day === today + 1) return "imorgon";
  return shortDate(date, now);
}

// Plan #21: the start's day is named when it isn't today, and the end's day when it
// differs from the start's: "11:00–14:00", "23:00–02:00 imorgon", "igår 20:00–12:00
// idag". An end at exactly midnight is "24:00" on the day before ("20:00–24:00",
// "20:00–24:00 imorgon"). Only exactly: rounding an end within midnight's minute moved
// its day too, so an entry open at 00:00:10 until 00:00:30 read as ended yesterday.
export function hoursText(entry: LiveEntry, now: Date): string {
  const today = stockholmDay(now);
  const start = instant(entry.starts_at);
  const end = instant(entry.ends_at);
  const startDay = stockholmDay(start);
  const atMidnight = stockholmMidnight(stockholmDay(end)).getTime() === end.getTime();
  const closing = atMidnight ? new Date(end.getTime() - 1) : end;
  const closingDay = stockholmDay(closing);
  const endClock = atMidnight ? "24:00" : clock(end);
  const from =
    startDay === today ? clock(start) : `${dayWord(startDay, today, start, now)} ${clock(start)}`;
  const to =
    closingDay === startDay ? endClock : `${endClock} ${dayWord(closingDay, today, closing, now)}`;
  return `${from}–${to}`;
}

// The handle as the popup and the list show and link it: a stored leading "@" stripped, and
// null for none, an empty string or "@" alone (`live.test.ts`).
export function instagramHandle(stored: string | null): string | null {
  return stored?.replace(/^@/, "") || null;
}

export function statusText(marker: MarkerEntry): string {
  return marker.status === "open" ? "Öppet nu" : `Öppnar ${clock(instant(marker.entry.starts_at))}`;
}

// By Stockholm calendar days between `updated_at` and `now` (plan, open decision 5).
export function freshnessText(updatedAt: string, now: Date): string {
  const at = instant(updatedAt);
  const atDay = stockholmDay(at);
  const days = stockholmDay(now) - atDay;
  const time = clock(at);
  if (days <= 0) return `Uppdaterad ${time}`;
  if (days === 1) return `Uppdaterad igår ${time}`;
  if (days < 7) {
    return `Uppdaterad i ${weekday(atDay)} ${time}`;
  }
  return `Uppdaterad ${shortDate(at, now)} ${time}`;
}

// --- The map's notice -----------------------------------------------------------------

// Plan, open decisions 6 and 7. Nothing before the first response: an empty map then
// isn't "no trucks". While polls fail the markers stay (plan #16), so with none showing
// the notice says nothing could be fetched, and with some it says they may be old.
// `mapFailed` comes first, over every fetch state (`live.test.ts`, the "map failed" cases).
export function noticeText(fetchState: FetchState, markerCount: number, mapFailed = false): string | null {
  if (mapFailed) return MAP_UNSUPPORTED;
  if (fetchState === "failing") {
    return markerCount === 0 ? "Kunde inte hämta foodtruckar. Försöker igen…" : "Kunde inte uppdatera";
  }
  // True both on a day with nothing entered and in the evening once every entry has ended:
  // `/api/live` and `todaysEntries` drop ended entries, so the two look alike here (the
  // Phase 11 plan's #21; `live.test.ts`, the evening case).
  if (fetchState === "ok" && markerCount === 0) return "Inga foodtruckar på kartan just nu";
  return null;
}
