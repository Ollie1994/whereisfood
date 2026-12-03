import { describe, expect, it } from "vitest";
import { markerFor, type LiveEntry, type MarkerEntry } from "@/lib/live";
import { directionsUrl, listNoticeText, listRows } from "@/lib/truck-list";

// Timestamps are written with their Stockholm offset (+01:00 CET on 2026-10-31, after the
// 10-25 DST change) so a case reads in local time.

const at = (iso: string) => new Date(iso);
const NOON = at("2026-10-31T12:00:00+01:00");

// One entry for truck `id`, today, from `start` to `end` Stockholm time ("HH:MM").
function entry(id: string, name: string, start: string, end: string, overrides: Partial<LiveEntry> = {}): LiveEntry {
  return {
    id: `${id}-${start}`,
    truck: { id, name, instagram_handle: `${id}-ig`, cuisine_type: null },
    latitude: 57.6997,
    longitude: 11.9515,
    label: "Järntorget",
    starts_at: `2026-10-31T${start}:00+01:00`,
    ends_at: `2026-10-31T${end}:00+01:00`,
    updated_at: "2026-10-31T08:00:00+01:00",
    ...overrides,
  };
}

const names = (entries: LiveEntry[], now = NOON) => listRows(markerFor(entries, now), now).map((r) => r.name);

describe("listRows", () => {
  it("gives no rows for an empty day", () => {
    expect(listRows(new Map(), NOON)).toEqual([]);
  });

  // Through `markerFor`, every open truck starts before every later one, so this can't tell the
  // status key from start time: the next test checks that key alone.
  it("orders the open trucks and the later ones by start time", () => {
    const entries = [
      entry("d", "Korvkiosken", "17:00", "20:00"),
      entry("c", "Apa", "13:00", "16:00"),
      entry("b", "Burgarbilen", "11:30", "15:00"),
      entry("a", "Tacobilen", "10:00", "14:00"),
    ];
    expect(names(entries)).toEqual(["Tacobilen", "Burgarbilen", "Apa", "Korvkiosken"]);
  });

  it("orders by status before start time, whatever map it is given", () => {
    // `markerFor` never gives this map: its open entries start at or before `now`, its later
    // ones after. Built by hand so the status key alone decides.
    const markers = new Map<string, MarkerEntry>([
      ["l", { entry: entry("l", "Later", "09:00", "20:00"), status: "later" }],
      ["o", { entry: entry("o", "Open", "10:00", "20:00"), status: "open" }],
    ]);
    expect(listRows(markers, NOON).map((r) => r.name)).toEqual(["Open", "Later"]);
  });

  it("breaks a tie in start time by Swedish alphabetical order, Å, Ä and Ö after Z", () => {
    const entries = [
      entry("t1", "Ölbilen", "13:00", "16:00"),
      entry("t2", "Ärtan", "13:00", "16:00"),
      entry("t3", "Zebra", "13:00", "16:00"),
      entry("t4", "Åbilen", "13:00", "16:00"),
      entry("t5", "Apa", "13:00", "16:00"),
    ];
    expect(names(entries)).toEqual(["Apa", "Zebra", "Åbilen", "Ärtan", "Ölbilen"]);
  });

  it("breaks a tie in name by truck id", () => {
    const rows = listRows(
      markerFor([entry("b", "Samma", "13:00", "16:00"), entry("a", "Samma", "13:00", "16:00")], NOON),
      NOON,
    );
    expect(rows.map((r) => r.truckId)).toEqual(["a", "b"]);
  });

  it("gives the same rows whatever order the entries come in", () => {
    const entries = [
      entry("a", "Samma", "11:00", "14:00"),
      entry("b", "Samma", "11:00", "14:00"),
      entry("c", "Apa", "11:00", "14:00"),
      entry("d", "Apa", "13:00", "16:00"),
    ];
    const forward = listRows(markerFor(entries, NOON), NOON);
    expect(listRows(markerFor([...entries].reverse(), NOON), NOON)).toEqual(forward);
    expect(forward.map((r) => r.truckId)).toEqual(["c", "a", "b", "d"]);
  });

  it("gives one row for a truck with two entries today, showing the entry its marker shows", () => {
    const entries = [entry("a", "Tacobilen", "17:00", "20:00"), entry("a", "Tacobilen", "11:00", "13:00")];
    const row = (now: Date) => {
      const rows = listRows(markerFor(entries, now), now);
      expect(rows).toHaveLength(1);
      return [rows[0].time, rows[0].status];
    };
    // Before both: the earlier one. While it is open: that one. After it ends: the evening's.
    expect(row(at("2026-10-31T09:00:00+01:00"))).toEqual(["11:00–13:00", "Öppnar 11:00"]);
    expect(row(at("2026-10-31T12:00:00+01:00"))).toEqual(["11:00–13:00", "Öppet nu"]);
    expect(row(at("2026-10-31T14:00:00+01:00"))).toEqual(["17:00–20:00", "Öppnar 17:00"]);
  });

  it("fills each row from its marker's entry", () => {
    const entries = [
      entry("a", "Tacobilen", "10:00", "14:00"),
      entry("b", "Korvkiosken", "17:00", "20:00", { label: null, latitude: 57.7072, longitude: 11.9671 }),
    ];
    entries[0].truck.instagram_handle = "@a-ig";
    entries[1].truck.instagram_handle = null;
    expect(listRows(markerFor(entries, NOON), NOON)).toEqual([
      {
        truckId: "a",
        name: "Tacobilen",
        place: "Järntorget",
        time: "10:00–14:00",
        status: "Öppet nu",
        open: true,
        instagram: "a-ig",
        directions: "https://www.google.com/maps/dir/?api=1&destination=57.6997,11.9515",
      },
      {
        truckId: "b",
        name: "Korvkiosken",
        place: null,
        time: "17:00–20:00",
        status: "Öppnar 17:00",
        open: false,
        instagram: null,
        directions: "https://www.google.com/maps/dir/?api=1&destination=57.7072,11.9671",
      },
    ]);
  });
});

describe("directionsUrl", () => {
  it("gives Google Maps' universal directions link, latitude then longitude, unrounded", () => {
    // Järntorget's spot, and a longitude with more decimals than the latitude.
    expect(directionsUrl(57.6997, 11.9515)).toBe("https://www.google.com/maps/dir/?api=1&destination=57.6997,11.9515");
    expect(directionsUrl(57.7, 11.973456789)).toBe("https://www.google.com/maps/dir/?api=1&destination=57.7,11.973456789");
  });
});

describe("listNoticeText", () => {
  it.each([
    ["loading", 0, null],
    ["ok", 0, "Inga foodtruckar i listan just nu"],
    ["ok", 2, null],
    ["failing", 0, "Kunde inte hämta foodtruckar. Försöker igen…"],
    ["failing", 2, "Kunde inte uppdatera"],
  ] as const)("%s with %d rows says %j", (fetchState, rows, text) => {
    expect(listNoticeText(fetchState, rows)).toBe(text);
  });
});
