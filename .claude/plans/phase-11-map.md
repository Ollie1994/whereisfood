# Phase 11 — Map

**Planned:** 2026-12-01 · **Status:** planned

**Source:** `project-context.md` Part 2 ("Phase map", its Phase 11 row; "Read path"; "Principles
and risks"), Part 3's "Decisions carried forward" (the twelve rows marked **between phases** that
name no phase or name this one: IS #264, IS #525 (D2), (D3), (D4), IS #523, IS #527, IS #540,
IS #542, IS #493, IS #549, IS #551 (D1) and IS #551 (Phase 11), taken up by #1–#12), the scope
draft `.claude/drafts/phases-11-14-scope.md` ("Phase 11 · Map", which the IS #551 (Phase 11) row
points to), and the `/create-milestone` conversation of 2026-12-01. The rows marked for Phases 12,
13 and 14 are those phases' plans' (`CLAUDE.md`, "Process Log"). Where this plan and
`project-context.md` disagree, **this plan wins** until the reconciliation (step 12).

**Purpose of the phase:** the public map ready for the public, while the soft-launch gate still
hides it. In this plan's reading it needs little from the owner, more than #11's "browser checks
and the palette's look": the browser checks, the palette's look (open decision 5), step 1's R2
upload and production look (Prerequisites), a dependency call if step 8 chooses one (open
decision 1), and step 10's checkpoint. So it runs while the owner tells and enters the first trucks and notes what is
slow, which Phase 12 is scoped from.

---

## Goal

`/karta` is ready for the public, still behind the gate: in Väm's palette, with clustered markers
and a list of today's trucks, a header linking `/om` and `/integritet`, tiles cut again that the
map can't leave, a first view on today's trucks and the accessibility pass done, all checked in a
browser on the local stack and on `dev`'s preview.

Done is the checkpoint on `dev`'s preview (step 10, #13). Production gets the phase by a release
when the owner chooses (`RUNBOOK.md`, "A release"), not as a step of it, but for step 1's tiles:
R2's one object serves production too, so the new file is live there at its upload (#13).

---

## Prerequisites

- Node and npm in the ranges `package.json`'s `devEngines` admits (`CLAUDE.md`, "Dependencies");
  Docker running, for local Supabase and the integration tests.
- The `pmtiles` CLI, and access to the Cloudflare dashboard for the R2 upload (step 1); a browser
  signed in to production's `/admin` at `aal2`, for step 1's look at production's `/karta`.
- The owner's phone with the authenticator app, for the browser checks signed in at `aal2`
  (`CLAUDE.md`, "The soft-launch gate": signed out, `/karta` only redirects).

---

## Out of Scope

| Item | Where it goes |
|---|---|
| "Nearest first" and any browser location on the public map | Out (#11, D2); a later issue if visitors ask |
| A second marker style for "opens later today" | Out (`transition.md` §0); a text in the popup or the list is fine |
| Faster entry: #256's time pickers, "same as last week", fewer taps, #529 | Phase 12 (IS #551 (Phase 12)) |
| Custom domains, HSTS, link previews, `robots` and a sitemap, the uptime monitor, the create-next-app files | Phase 13 (IS #551 (Phase 13)) |
| Removing the gate, restoring the smoke check, Supabase Pro, Vercel Pro, the acquisition plan | Phase 14 (IS #551 (Phase 14)) |
| Analytics of any kind | Out (the draft's Q2) |
| GeoJSON clustering, or any change to the rule that markers are HTML elements | Out; "Scaling limits"' further fix, only if HTML clustering isn't enough |
| Fetching only the visible area | Later, when entries grow ("Scaling limits") |
| The admin screens beyond the picker's bounds (their look, new features) | Phase 12 or later |
| A release to production | The owner's call, outside the phase (#13) |
| #522, the README's screenshots | Right after Phase 11, standalone (the draft) |
| #416, #406, #308, #241 | Standalone, outside any phase |
| Telling and entering trucks | Runs alongside; gates nothing |

---

## Files

New files are marked **new**; each `src/lib` module gets its co-located test.

**The map**
- `src/lib/geo.ts`: unchanged; `GOTHENBURG_BBOX` stays the box's one copy, latitude-first, since
  its header keeps MapLibre's `[lng, lat]` order at the map boundary.
- `src/lib/map-setup.ts` (+ `map-setup.test.ts`): `mapBounds()`, the box in MapLibre's order;
  `createBaseMap` with `maxBounds` and rotation and pitch off, shared by the public map and the
  picker; the zoom control on the public map only.
- `src/hooks/useMapLibre.tsx`: clusters drawn and updated, the first view, `focusTruck` for the list.
- `src/hooks/usePickerMap.ts`: the bounds and rotation off, through `createBaseMap`; no zoom
  control, since the admin screens are out of scope beyond the bounds.
- **new** `src/lib/clusters.ts` (+ test): the grouping and its diff, pure.
- **new** `src/lib/mercator.ts` (+ test): Web Mercator's pixel position, moved out of
  `first-view.ts` for `clusters.ts` to share (as built, #572).
- **new** `src/lib/first-view.ts` (+ test): the fitted view, its fallback and zoom cap, pure.

**The list and the header**
- **new** `src/lib/truck-list.ts` (+ test): `listRows`, `directionsUrl`.
- **new** `src/components/Map/MapTruckList.tsx`, **new** `src/components/Map/MapHeader.tsx`,
  **new** `src/components/Map/MapModeToggle.tsx` (the toggle, out of the header: the owner's call
  on #569).
- **new** `src/hooks/useMapMode.ts`: the "Karta / Lista" toggle's state.
- `src/components/Map/MapClient.tsx`, `src/components/Map/MapView.tsx`: the layout.

**Popups, texts and palette**
- `src/components/Map/TruckPopup.tsx`: the palette, the close button, "Vägbeskrivning".
- `src/components/Map/styles.ts`, `src/app/globals.css`: Väm's tokens on the map, the popups and
  MapLibre's controls.
- `src/lib/live.ts` (+ `live.test.ts`), `src/hooks/useLocations.ts` (its comment quoting the
  text): "Inga foodtruckar på kartan just nu" (#21), which stays in `live.ts`'s `noticeText` (step 2), and
  `live.ts`'s `planMarkers` and #248's fan-out, which step 8 extends or replaces (#20; extended,
  unchanged, #572), and a
  truck comparator (Swedish name, then id) exported for `fanOffsets` and `listRows` (step 5). The public
  map's new Swedish texts go beside the code that shows them; `src/lib/map-texts.ts` keeps only
  text both maps show (its header).

**The page**
- `src/app/karta/page.tsx`: unchanged. The header lives in `MapClient`, not the page: the page's
  removal list tells the full launch to put `MapPage` "back to `return <MapClient />`", which
  would drop a header rendered there. The gate's lines and markers stay as they are (`CLAUDE.md`,
  "The soft-launch gate").

**Tiles**
- The tile file, cut again: `public/gothenburg.pmtiles` (gitignored) and the object on R2.
- `SETUP.md` ("Get the map tiles": the size; "Map tiles on R2"), `RUNBOOK.md` ("Refreshing the map
  tiles"), only where the re-cut shows them stale.

**Rules and dependencies**
- `CLAUDE.md`: the UI rule's "one marker each", amended in step 8's PR (#15).
- `package.json`, `package-lock.json`: `supercluster`, only if step 8 chooses it (open decision 1;
  not chosen, #572).

**Process**
- This plan; `CLAUDE.md`'s bold line; `.claude/process-log.md`; at the reconciliation,
  `project-context.md` and README's status parts.

---

## Functions and components

**Pure logic, `src/lib` (no React, no MapLibre; unit-tested)**

| Function | Does |
|---|---|
| `clusterMarkers(markers, zoom)` (`clusters.ts`) | Groups today's markers that crowd at that zoom, by screen distance, which depends on the zoom alone (so a pan needs no recompute), taking the floored integer zoom so a pinch doesn't regroup every frame: single markers and clusters, each cluster with its count, position and members (as built, #572: `clusterMarkers(markers, zoom, shown)`, our own grouping, the closest pair of groups merging by centroid until none is closer than `CLUSTER_DISTANCE`, below `SPLIT_ZOOM` only; a cluster's count is its members' length; `shown`, the clusters shown, gives each new cluster the key of the shown one it shares most trucks with, so an icon gaining or losing a member, the truck it was keyed by included, is updated, not rebuilt, but where the keys' greedy handout gives its key to another group (a stated limit); a new key starts `cluster:`, never a truck id; cubic in the trucks, timed in the code) |
| `diffClusters(prev, next)` (`clusters.ts`) | What to add, move or remove, so only changed elements update (`CLAUDE.md`, "UI Rules"); it extends `live.ts`'s `planMarkers` (with `diffMarkers` and #248's `fanOffsets`, `changedOffsets`), or replaces it, decided at step 8's start, never a second copy of it (as built, #572: extends it, `diffClusters(prev, next, offsetOf)` giving the trucks drawn on their own to `planMarkers`, unchanged, and diffing the clusters by key) |
| `firstView(markers, padding)` (`first-view.ts`; as built, #571: `firstView(markers, viewport, chrome)`, the fan offset and the marker's radius added inside; the cluster icon's, 16 px, since PR #588) | The bounds to open on: fitted to today's markers, with the padding passed in (the header's and the status notice's measured heights, the toggle's floating over the map's bottom since #569, and #248's largest fan offset; as built, #571: `firstViewChrome(rem)`, in rem as the toggle and notices are, at the root font when it applies, for the zoom buttons and the toggle (a notice showing later, from 80 px down, can cover a marker near the top: a stated limit), the header being a bar above the map, not over it), so its tests cover it; Göteborg at zoom 13 with none; where `maxBounds` forces a closer zoom than the fit (a screen wider than the box: a desktop, a landscape phone), centred on the markers at that zoom, and a marker past the edge then is a stated limit; the zoom cap on every fit (`fitBounds`' `maxZoom`), so one marker, one spot or two trucks metres apart all open at it at most. Applied once, on the first good `/api/live` answer once the map is visible (as built, #571: on that answer even while the list shows, since the map keeps its size under it, #569), and only if no visitor gesture has moved it yet (a move event carrying `originalEvent`; a `resize()`, `focusTruck`'s `jumpTo` (#584) or `maxBounds`' constraint doesn't count) and `focusTruck` hasn't positioned it; never on a later poll (as built, #571: in the animation frame after that answer, so a drag or wheel whose `movestart` comes a frame late still counts) |
| `listRows(markers, now)` (`truck-list.ts`) | One row per truck, from `markerFor`'s map, so each row shows the same entry as its marker (the open one, else the next today): name, place, time text, status, Instagram link, and the directions URL (#570); the open ones first, then by start time, ties by Swedish collation of the name, then truck id, by one comparator `live.ts` exports and both `fanOffsets` and `listRows` use (today `fanOffsets`' inline sort on the module's private `SWEDISH` collator), so rows don't swap between polls |
| `directionsUrl(lat, lng)` (`truck-list.ts`) | Google Maps' universal directions link to the coordinates (#19) |
| `noticeText` (`live.ts`, changed) | "Inga foodtruckar på kartan just nu" with no marker to show: nothing entered today, or every entry today already ended (#21) |

**Map setup (`map-setup.ts`, the map boundary):** `mapBounds()` gives `GOTHENBURG_BBOX` as
`[[west, south], [east, north]]` for `maxBounds`, so `geo.ts` stays latitude-first. `createBaseMap`
(changed) adds `maxBounds` and turns `dragRotate`, `touchPitch`, the touch rotation and the
keyboard's rotation and pitch (`keyboard.disableRotation()`, which in MapLibre 6.11.2 also stops
Shift+Up/Down's pitch) off, for both maps. An option of `createBaseMap`'s, set by `useMapLibre`
alone, adds MapLibre's zoom control without a compass to the public map, in step 1, so steps 3 and
4 style it and place the header around it; the picker leaves it unset.

**Hooks (state and effects, `CLAUDE.md`, "UI Rules")**

| Hook | Does |
|---|---|
| `useMapLibre` (changed) | Draws clusters and markers from `clusterMarkers`, updates them through `diffClusters` on `zoomend` (or a change in the floored zoom) and on new data, opens on `firstView`, exposes `focusTruck(id)`. When a truck's marker merges into a cluster, its open popup closes, and keyboard focus moves to the cluster icon only if it was on that marker or inside its popup, as today's remove path does (as built, #573: `applyLayout` regroups on new data and on the map's `zoom` and `resize` events when the floored zoom changes, once per whole zoom crossed, a touch gesture's zoom at the `moveend` after which the map stops moving, so no zoom regroup removes an element mid-pinch (new data still can, a stated limit); a click that ends a drag on a marker or icon is no tap (`onTap`); focus on an icon that goes moves to what now shows its first truck still in the data, a marker or another cluster's icon, and to the canvas where nothing does) |
| `useMapMode` (new) | The "Karta / Lista" toggle, with focus handled on switching |

**Components (render only)**

| Component | Renders |
|---|---|
| `MapHeader` (new) | Väm's name, links to `/om` and `/integritet` (the toggle moved out: the bar has no room for it at 360 px, the owner's call on #569) |
| `MapModeToggle` (new) | The "Karta \| Lista" pill, floating at the bottom centre over the map and the list (the owner's call on #569) |
| `MapTruckList` (new) | `listRows` as a list; a tap switches to the map and calls `focusTruck` |
| The cluster icon (new; an HTML element built in `useMapLibre`, as markers are today) | A round counted icon with a Swedish accessible name ("3 foodtruckar"; as built, #574: "3 foodtruckar, zooma in") (as built, #573: an ink disc, the card's white count, a saffron ring, 32 px, the owner's call; a tap or Enter eases to where its trucks fit inside `firstViewChrome` and `elementPadding`, as the first view pads, at least to the next whole zoom and at most to the split zoom) |
| `TruckPopup` (changed) | The palette, the fixed close button, "Vägbeskrivning" |
| `MapClient` (changed) | Header, toggle, map and list |

No API, service, db or migration changes: the map reads `/api/live` as it does today.

---

## Steps

Each step is an issue, a branch off `dev` and a PR into `dev`, with `CLAUDE.md`'s review rounds.
Each step that changes the map gets the browser check of `CLAUDE.md`'s "Testing" at phone width,
signed in at `aal2`: basemap, markers, a popup. Every step after step 1 comes after it, inside its
bounds. Step 2 needs only step 1. Step 4 needs step 3 (built in the palette, #18). Step 5 needs 3 and 4; step 6 needs step 5 (it adds to
`truck-list.ts` and `MapTruckList.tsx`); step 7 needs step 5 (its first view yields to
`focusTruck` and waits for the list's hidden map); step 8 needs steps 5 (`focusTruck`) and 7 (the
zoom cap its split zoom stays under); steps 9 and 10 need every feature, step 8 included. The order
below avoids restyling and rework (#18).

0. **This plan.** The plan file, and `CLAUDE.md`'s bold "Current phase plan" line naming it, where
   between phases it reads `none (the last one: .claude/plans/phase-10-launch.md)`. Only that line
   of the header changes.

**A. The map's ground**

1. **Tiles and bounds** (`map-setup.ts` `mapBounds` and `createBaseMap`, `usePickerMap.ts`,
   `useMapLibre.tsx` for the zoom control's option;
   the tile file). Cut the tiles again to `GOTHENBURG_BBOX` from a current Protomaps build by
   `RUNBOOK.md`'s "Refreshing the map tiles" (open decision 7), all of its steps: keep the file
   production serves, check the new file's header and look at it locally, upload it to R2 under the
   same name with the `curl` checks, and look at production's `/karta`, since the upload is live
   there at once (#13); if it draws wrong, the kept file goes back. `createBaseMap` takes
   `maxBounds` from `mapBounds()` (#16) and turns rotation and pitch off (#17), for both maps, and
   the public map gets its zoom control now, so steps 3 and 4 style and place around it. `SETUP.md` and `RUNBOOK.md` corrected where the re-cut shows
   them stale. First, so every later step is checked inside the final bounds; production draws the
   archipelago and Amundön (`project-context.md`, "Map tiles") from the upload, and is held to the
   box from the next release.
2. **The empty-day text** (`live.ts` `noticeText`, `live.test.ts`, `useLocations.ts`'s comment):
   "Inga foodtruckar på kartan just nu", true both on a day nothing is entered and in the evening
   once every entry has ended, which `/api/live` no longer returns (#21); and `noticeText`'s
   failure text with no marker, "Kunde inte hämta foodtrucks. Försöker igen…", becomes "Kunde inte
   hämta foodtruckar. Försöker igen…", so the notices use one plural (#21).

**B. The map's look and frame**

3. **Väm's palette** (`styles.ts`, `globals.css`, `TruckPopup.tsx`, the notices): Väm's tokens on
   the popups, notices and MapLibre's controls, and the popup's close button fixed, checked in a
   browser first. How far it goes is open decision 5. Before the header, list and clusters, so they
   are built in it.
4. **The header** (`MapHeader.tsx`, `MapClient.tsx`): Väm's name, links to `/om` and
   `/integritet`, and the toggle's place, rendered in `MapClient`, never in `karta/page.tsx`, whose
   gate removal returns the page to `<MapClient />` alone. Its shape is open decision 4, placed so
   it doesn't cover step 1's zoom control or the notices. As built (#569): the toggle isn't in
   the header, which has no room for it at 360 px; it floats over the views (`MapModeToggle`).

**C. Finding a truck**

5. **The list** (`truck-list.ts` `listRows`, `MapTruckList.tsx`, `useMapMode.ts`, `useMapLibre`'s
   `focusTruck`): a "Karta / Lista" toggle on `/karta`, all of today's trucks, the open ones first,
   then by start time (#14), one row per truck with the same entry as its marker; a row's tap shows
   the truck on the map with its popup open. The map stays mounted while the list shows, and is
   resized when shown again, before `focusTruck` or the first view act on it (a hidden container
   measures 0×0). As built (#569): hidden by `invisible` and `inert` instead, so it keeps its size
   and nothing resizes it. Its empty and failed states are open decision 6. Step 8 extends
   `focusTruck` for a clustered truck.
6. **"Vägbeskrivning"** (`truck-list.ts` `directionsUrl`, `TruckPopup.tsx`, `MapTruckList.tsx`): the
   link in the popup and each row (#19), with `rel="noopener noreferrer"` as the Instagram link
   has, so the site's `Referrer-Policy` sends Google no origin.
7. **The first view** (`first-view.ts` `firstView`, `useMapLibre`): `/karta` opens fitted to today's
   markers, padded for the header, the notice, the toggle (#569) and the fan's offset (as built, #571: the
   header is above the map, so not padded, nor the notice, which can cover a marker near the top), on Göteborg at zoom 13 with
   none, and never closer than the zoom cap (open decision 3), on any fit, applied once on the first good answer once the map is visible, only if no visitor
   gesture has moved it and no `focusTruck` has placed it (a resize or a programmatic move isn't a
   gesture), and never on a later poll, so a visitor's pan or zoom stays. Before clustering, so clusters are tuned against the view people open on.

**D. Crowding**

8. **Clustering, #435** (`clusters.ts` `clusterMarkers` and `diffClusters`, the cluster icon,
   `useMapLibre` and its `focusTruck`, `live.ts`'s `planMarkers` and fan-out; `CLAUDE.md`'s UI
   rule): the grouping chosen at the step's start (open decision 1), tuned in the browser (open
   decision 2) with several made-up trucks on the local stack, only changed elements updated;
   clusters form only below a fixed split zoom, and from it on every truck has its own marker,
   trucks at one spot keeping #248's fan-out (#20); a list tap on a clustered truck zooms to the
   split zoom and opens its popup; the split zoom is no higher than the first view's zoom cap, so
   a day with every truck at one spot opens fanned out, not on a cluster; clusters recomputed on
   `zoomend` or a change in the floored zoom, not every frame of a pinch; an open popup whose
   marker merges into a cluster closes, and keyboard focus moves to the cluster icon only if it
   was on that marker or inside its popup;
   `CLAUDE.md`'s "one marker each" amended in the same PR (#15). Last of the features: the largest
   and riskiest; it needs steps 5 and 7, and steps 9 and 10 wait on it.

**E. Finishing**

9. **The accessibility pass, with zoom buttons** (every component above, and step 1's zoom
   control, made keyboard-usable and named here): keyboard reach and use of every control, the toggle, the rows, the markers and the
   clusters; a Swedish accessible name on each; focus between map and list; text contrast at WCAG
   AA; the findings and their fixes recorded in the PR. After every feature, since it audits them.
10. **The checkpoint** on `dev`'s preview: the owner checks the phase on the phone, signed in at
    `aal2`, against the acceptance criteria, with the made-up trucks of open decision 8 for
    clustering, the list and the first view. Its result is recorded on its issue. Done (#13).

**Closing**

11. **The Phase 11 retrospective** (`.claude/process-log.md`, "How to use it"): its range starts at
    row 962, the row after the Phase 10 retrospective's range (793–961). Blocked by every other
    planned issue; its follow-ups block step 12.
12. **The reconciliation of `project-context.md`**, blocked by step 11 and its follow-ups. It
    replaces the twelve between-phases markers this plan takes up with #1–#12 (the IS #551 (Phase
    11) row's "the 'open now' list view" with #14's list, and its empty-day text with #21's);
    rewrites Part 1 for the map as built
    ("What runs", "Map tiles": the new file's bounds, the old file's paragraph gone; "Modules kept
    on purpose"' `live.ts` row, for what step 8 does to `diffMarkers` and `planMarkers`; "Folder
    structure", for `clusters.ts`, `first-view.ts`, `truck-list.ts`, `useMapMode.ts`,
    `MapTruckList.tsx` and `MapHeader.tsx`), the Roadmap
    and the Phase map's Phase 11 row, "Scaling limits"' HTML-marker line, Part 2's "Read path"
    client items ("One marker per truck", the marker diffing) for clusters, its item 2's
    quoted empty-day and failure texts and its item 6's popup contents ("Vägbeskrivning", the close button), Part 3's "Map behaviour" (Göteborg at zoom 13, now the empty day's view)
    and "Hooks" (`useMapMode`, and `useMapLibre`'s description, which gains clusters, the first
    view and `focusTruck`), and the
    "Phase 6 #12, #14…" carried-forward row's "one marker per truck", which #15 amends; carries forward each
    decision that outlives the phase (#15's rule is in `CLAUDE.md` from step 8, with #20, which
    qualifies it; #16, #17, #19, #21);
    brings README's status parts in line; and sets `CLAUDE.md`'s bold line to `none (the last one:
    .claude/plans/phase-11-map.md)`.

---

## Rationale

### #1 — README shows off the project and holds no how-to (IS #264)

The local and hosted setup is `SETUP.md`'s, and operating it `RUNBOOK.md`'s (the owner's call,
2026-11-24). README's status parts are its status banner, its "Project status" table and the
phase sentence in "How it works", which step 12 brings in line. Rule text: `CLAUDE.md`, "Doc
changes" ("What goes where").

### #2 — At 50% of a free limit, an issue decides (IS #525 (D2))

At 50% of any Supabase or Vercel limit, an issue decides between reducing the usage and the paid
plan, one issue per figure; Supabase's half ends with Pro in Phase 14 (the owner's calls on #525).
The weekly routine reads the figures (`RUNBOOK.md`, "The weekly routine", step 3). Step 1's larger
tile file is R2's, not Vercel's, so it moves no Vercel figure.

### #3 — The domains renew automatically (IS #525 (D3))

At Oderland, with the invoice paid by hand once a year (the owner's call). `RUNBOOK.md`,
"Renewing the domains". Unused until Phase 13.

### #4 — The tiles are looked at once a year (IS #525 (D4))

With the domains (the owner's call). Step 1's re-cut follows the same steps (`RUNBOOK.md`,
"Refreshing the map tiles"); the yearly look stays.

### #5 — The daily routine is written before real use (IS #523)

From the admin screens as they are, so it can be followed from the first truck; #529 revises it
after real mornings, in Phase 12 (the owner's call). `RUNBOOK.md`, "The daily routine".

### #6 — The weekly routine reads the request inboxes (IS #527)

At most 7 days after the last run: the removal mailbox, the app's Instagram DMs and the step-3
accounts' inboxes, so a request is seen inside the month `/integritet` promises; a truck told
outside Instagram keeps only its channel's kind on the list of trucks told; a mail is sent from
the removal mailbox, a contact form that can't take it as its reply address isn't used, and each
other kind is sent from one account of the owner's with two-factor by authenticator app or
passkey and no SMS method or recovery phone, so never by SMS or a call (the owner's calls on #525,
#527 and PR #531; the IS #527 row holds the full text).
`RUNBOOK.md`, "The weekly routine", step 4, and "Telling a new truck".

### #7 — No list of trucks not yet told (IS #540)

A truck is told and entered the same day its posts are read, so the message is its notice at the
first contact (GDPR art. 14(3)(b)); nothing read is kept past that day (the owner's calls on PR
#541). Rule text: `CLAUDE.md`, "Trucks not yet told". It governs the trucks entered alongside this
phase.

### #8 — The list of trucks told holds the handle (IS #542)

Name, Instagram handle, date told and, for a truck told outside Instagram, the channel's kind; a
line is found by its handle (the owner's calls on PR #543). `RUNBOOK.md`, "Telling a new truck"
("The two private lists") and "Other requests".

### #9 — What goes into `main` (IS #493)

Only `dev` (a release), a `probe/…` branch closed unmerged, or a production vulnerability's fix
from a branch off `main`, read before the merge (the owner's call: a written rule, since rulesets
can't restrict a PR's source branch). Rule text: `CLAUDE.md`, "Testing" ("Which branches go into
`main`"). A release of this phase follows it (#13).

### #10 — The place picker's spots are the city's places (IS #549)

The city's permitted places for mobile street food, from Göteborgs Stad's open WFS, plus two
recurring spots on private land, replacing the 16 OpenStreetMap guesses (the owner's calls on
#549). `src/lib/spots.ts`'s header. Step 1's bounds and re-cut keep every spot on a drawn map:
Amundön (57.5944 N) lies south of today's file's zoom-14 tiles.

### #11 — Four phases before the Owners phase, the map first (IS #551 (D1))

11 · Map → 12 · Data entry → 13 · Prep → 14 · Full launch (the owner's call, 2026-12-01). The map
first, since it needs nothing from the owner but browser checks and the palette's look; Data entry
second, scoped from the owner's notes on real mornings during this phase. "Nearest first" is out
(D2): the list reads no browser location, so `/integritet` gains no personal data. The detail is
the draft.

### #12 — Phase 11's scope (IS #551 (Phase 11))

The draft's "Phase 11 · Map", as steps 1–9 hold it: the palette, clustering over HTML markers, the
list, the accessibility pass with zoom buttons, the empty-day text (Q1; the text the owner
settled on round 1 of PR #558, "Inga foodtruckar inlagda idag", #21 replaces), the tiles cut again and the map held to
them, the header, rotation and pitch off, "Vägbeskrivning", and the fitted first view. Kept out: a
second marker style for "opens later today" (`transition.md` §0). #14 amends the row's "open now"
list.

### #13 — Done is checked on the local stack and `dev`'s preview

The owner's answer of 2026-12-01: each step's browser check runs locally (`CLAUDE.md`, "Where an
issue's browser checks run"), and step 10's checkpoint on `dev`'s preview. Production gets the
phase by a release when the owner chooses, by `RUNBOOK.md`'s "A release". **The one exception is
step 1's tiles** (the owner's call on round 1 of PR #562): R2's single `gothenburg.pmtiles` object
serves previews and production (`project-context.md`, "Map tiles"), so the new file is live in
production at its upload. Step 1 follows "Refreshing the map tiles" in full, its look at
production's `/karta` and its way back included. The new file's box contains the old one's, so it
covers all of its area and adds the archipelago and Amundön at zoom 14; a current build can still
draw differently (`RUNBOOK.md`, "Refreshing the map tiles", step 3), so step 1 looks at production
after the upload, and the kept file is the way back (the wording the owner approved on round 2 of
PR #562). **Not chosen for the tiles:** a second
object under a new name for the preview until a release, which needs a second
`NEXT_PUBLIC_PMTILES_URL` per environment and a switch at the release. **Not chosen:** a release
as the last step, which would tie the phase's end to a release and production's `/karta` is gated,
so only the owner would see it there either way.

### #14 — The list is a toggle on `/karta`, all of today's trucks

A "Karta / Lista" toggle on the same page and URL, listing every truck with an entry today, the
open ones first, then by start time (the owner's call, 2026-12-01). It amends the draft's D2
wording, "'open now' only": a visitor sees what opens later today too. D2's point holds, since the
order needs no location. **Not chosen:** a page of its own (a second URL and its own gate site);
open trucks only (a truck opening at 16:00 is missing at lunch).

### #15 — `CLAUDE.md`'s marker rule is amended for clustering

"Only trucks with an entry today appear on the map, one marker each" becomes, in step 8's PR, one
marker each **or one counted cluster icon where they crowd at city zoom**. Markers stay HTML
elements, and only changed ones update; clusters are computed in `src/lib`, not by MapLibre's
GeoJSON source. **Not chosen:** GeoJSON clustering, which drops HTML markers and the rule with them
(out of scope, the further fix in "Scaling limits").

### #16 — The tiles and `maxBounds` are both `GOTHENBURG_BBOX`

One constant decides what can be entered (the validators, the picker), what is drawn and where the
map goes, so no pin can sit on grey. MapLibre 6.11.2's `defaultConstrain` zooms in and re-centres
until the bounds fill the viewport across and down, so each screen shape gets its own minimum zoom
(the draft). **Not chosen:** a separate, tighter view box, a second copy to drift from the first.

### #17 — Rotation and pitch are off on both maps

A flat city map: a two-finger twist rotates it by accident, with no compass to reset it (nothing in
`src/` sets `dragRotate`, `touchPitch` or `pitch` today, read 2026-12-01). The keyboard too: MapLibre
6.11.2's `KeyboardHandler` turns the map on Shift+Left/Right and tilts it on Shift+Up/Down until
`keyboard.disableRotation()` (`node_modules/maplibre-gl/dist/maplibre-gl-dev.mjs`, 6.11.2, around
line 21802), and step 9 makes the keyboard a way
to move the map. **Not chosen:** a compass button to reset.

### #18 — The order of steps

Tiles and bounds first, so everything after is checked inside them and production's grey edges are
fixed soonest; the palette before the header, list and clusters, so they are built in it; the
header before the list, whose toggle sits in it (as planned; it floats over the views instead,
the owner's call on #569); the first view before clustering, which is tuned
against it and sets the cap the split zoom stays under; clustering last of the features, the
largest, after the list's `focusTruck`, which it extends for a clustered truck; the accessibility
pass after every feature, clustering included, since it audits them.

### #19 — "Vägbeskrivning" uses Google Maps' universal directions link

`https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>` opens the Maps app on Android and
iOS, or the web. It is the visitor's tap: the app reads no location and, with the link's
`rel="noopener noreferrer"` (as the Instagram link has; the site's `Referrer-Policy` is
`strict-origin-when-cross-origin`, `csp.ts`), sends Google not even the site's origin, so #11's D2
holds. **Not chosen:** Apple Maps on iOS and Google elsewhere, which needs device detection.

### #20 — Clusters split from a fixed zoom; above it, #248's fan-out

Every truck at a known spot has the same coordinates (`spots.ts`), so a grouping by screen distance
would hold them in one cluster at every zoom, and they would never split. So clusters form only
below a fixed split zoom (its value is open decision 2); from it on, every truck has its own marker,
and trucks at one spot keep #248's fan-out (`live.ts`'s `fanOffsets`). A list tap on a clustered
truck zooms to the split zoom and opens its popup. The cluster code extends `planMarkers` or
replaces it, never a copy (round 1 of PR #562; the owner's yes, 2026-12-01). **Not chosen:** a cluster that lists its trucks on a
tap instead of splitting, which leaves the co-located case to a list at every zoom.

**A limit** (round 3 of PR #562): `fanOffsets` fans only identical coordinates (an exact
latitude-longitude key), so two trucks pinned by map tap a few metres apart, from the split zoom
on, are neither clustered nor fanned and can overlap. Step 8's browser check tries such a pair;
whether the fan also groups markers by screen distance is open decision 2.

### #21 — The empty-day text is "Inga foodtruckar på kartan just nu"

The owner's call on round 3 of PR #562, replacing Q1's "Inga foodtruckar inlagda idag" (#12).
`noticeText` shows its text when `markerFor` gives no marker. `/api/live` returns only entries
that haven't ended (`findLocationsOverlapping`'s `ends_at > from`), and the client's
`todaysEntries` drops each one as it ends, on every 30-second tick (`live.ts`), so the map can't
tell a day with nothing entered from an evening after the last entry ended; "inlagda idag" would
be false at 19:30 on a day three trucks were entered. The new text is true in both cases and still
doesn't claim no truck is out, Q1's point. **Not chosen:** keeping "inlagda idag" and keeping the
day's ended entries, in `/api/live` and through `todaysEntries` both, an API, service, client and
test change this plan keeps out.

The same notice region's failure text, "Kunde inte hämta foodtrucks. Försöker igen…", becomes
"Kunde inte hämta foodtruckar. Försöker igen…" in step 2, so the two notices use one plural (the
owner's call on round 6 of PR #562).

---

## Acceptance Criteria

- [ ] **Step 0:** the plan file exists, and `CLAUDE.md`'s bold line names it.
- [ ] **Tiles and bounds:** the tile file's header reads 11.6–12.2 E, 57.5–57.85 N, locally and on
  R2; production's `/karta` was looked at after the upload, signed in at `aal2`, and draws the
  archipelago; on the preview, zooming and panning can't show grey at any edge, at phone width and on a wide
  desktop; Amundön is drawn at zoom 14 and up; the picker can't be panned past the box.
- [ ] **Rotation and pitch:** a two-finger twist, a two-finger drag up or down, a right-drag and
  Shift+arrow keys neither rotate nor tilt either map; the picker has no zoom control.
- [ ] **Empty-day text:** with no marker to show, both with no entry today and after the day's last
  entry has ended, `/karta` says "Inga foodtruckar på kartan just nu"; `live.test.ts` tests the
  evening case through `todaysEntries` and `markerFor` (every entry ended gives no marker, so the
  text), not only `noticeText`, which sees both cases as 0; `useLocations.ts`'s comment says the
  same text; a failed first fetch says "Kunde inte hämta foodtruckar. Försöker igen…".
- [ ] **Palette:** the map's popups, controls, notices and cluster icon use Väm's tokens: no
  Tailwind default colour class (`gray-*`, `blue-*`, `green-*`, plain `bg-white` and the like) and
  no hard-coded hex colour outside the tokens is left in `src/components/Map/`,
  `src/hooks/useMapLibre.tsx`, or the rules step 3 adds to `globals.css` for MapLibre's controls
  (today's offenders, by `grep -n`: `TruckPopup.tsx`'s `bg-white`, `text-gray-*`, `text-green-700`
  and `text-blue-600`; `styles.ts`' `MAP_NOTICE`, `bg-white` and `text-gray-900`; `useMapLibre.tsx`'s
  `MARKER_COLOR` and `#ffffff`), but for the markers' own colours if open decision 5 keeps them;
  the popups, notices and controls checked in both the light and dark colour schemes; the close button is a normal-sized button, checked in a
  browser.
- [ ] **Header:** `/karta` shows Väm's name and links to `/om` and `/integritet` at phone width,
  without covering the zoom control or the notices; it is rendered in `MapClient`, and
  `karta/page.tsx` still returns `<MapClient />` alone.
- [ ] **List:** the toggle switches map and list; the list shows all of today's trucks, the open
  ones first, then by start time, one row per truck showing the same entry as its marker; a row's
  tap shows the truck on the map with its popup open; `listRows` is unit-tested for the order,
  ties, an empty day and a truck with two entries today.
- [ ] **Vägbeskrivning:** the popup and each row link to Google Maps' directions to the truck's
  coordinates, in a new tab, with `rel="noopener noreferrer"`.
- [ ] **First view:** `/karta` opens fitted to today's markers; with none, on Göteborg at zoom 13;
  with one marker, one spot or two trucks metres apart, at the zoom cap, never closer; padded so no
  marker sits under the header, the notice (as built, #571: a notice showing later can) or the toggle (#569), or past the edge at phone width in portrait (where `maxBounds`
  forces a closer zoom, on a wider screen, centred on the markers instead, the limit stated; as
  built, #571: in portrait too, for markers spread past about 58 % of the box's width or 64 % of its
  height at 360 × 584; 55 % and 62 % since PR #588 pads for the cluster icon);
  `firstView` is unit-tested for each, the padding included; neither a later
  poll nor a first good answer that comes after a visitor's gesture moved the map, or after a list
  tap placed it, moves the view, while a resize (since #569 none on switching back) doesn't count as a
  move; after step 8, a day with every truck at one
  spot opens on its fanned-out markers, not a cluster.
- [ ] **Clustering:** at city zoom, crowding trucks show as one counted icon that splits as you zoom
  in, trucks at one spot included (from the split zoom on they show fanned out, #20); a list tap on
  a clustered truck zooms in and opens its popup; a poll that changes one truck updates only the
  affected elements, by a unit test of `diffClusters`; a pinch doesn't regroup every frame; an open
  popup whose marker merges into a cluster closes, focus moving to the cluster icon only if it was
  on that marker or in its popup;
  `CLAUDE.md`'s marker rule is amended in the same PR; checked in a browser with several made-up
  trucks on the local stack.
- [ ] **Accessibility and zoom buttons:** every control, the toggle, the rows, the markers and the
  clusters are reachable and usable by keyboard and have a Swedish accessible name; the zoom
  buttons work; focus moves sensibly between map and list; text contrast meets WCAG AA; the
  findings are recorded in the step's PR.
- [ ] **Every map change:** checked in a real browser at phone width per `CLAUDE.md`'s "Testing"
  (basemap, markers, a popup), since green gates don't show the map renders.
- [ ] **The checkpoint:** the owner checks `dev`'s preview on the phone, signed in at `aal2`, and
  confirms every item above, recorded on step 10's issue.
- [ ] The closing steps (11, 12) are done: the retrospective, then the reconciliation.

---

## Open Decisions

1. **Clustering's grouping** (step 8): `supercluster` or our own screen-distance grouping. Leaning:
   our own, since a few dozen markers need no library and there is no dependency to audit; if
   `supercluster`, adding it is the owner's call (`CLAUDE.md`, "Dependencies"). Settled: our own,
   the owner's call on #572.
2. **Cluster tuning** (step 8): the pixel distance that groups markers and the split zoom from which
   they always split (#20), no higher than open decision 3's zoom cap; a tap on a cluster zooms in
   towards it; and whether #248's fan-out also groups markers a few metres apart, by screen
   distance, from the split zoom on (#20's limit). #572 starts them at 40 px and zoom 14
   (`clusters.ts`' `CLUSTER_DISTANCE` and `SPLIT_ZOOM`), for #573 to tune. Settled: 40 px and 14,
   and the fan only for identical coordinates, #20's limit kept, the owner's calls on #573.
3. **The first view's zoom cap** (step 7): the value, tuned in a browser; something like 14, where
   a district still shows. Step 8's split zoom is set no higher, so a one-spot day opens fanned out.
   Settled: 14 (`first-view.ts`' `FIRST_VIEW_MAX_ZOOM`), the owner's call on #571 after trying 15.
4. **The header's shape** (step 4): a slim bar above the map, which takes height, or an overlay on
   the map's top edge, which keeps the map but mustn't cover the notices or controls.
5. **How far the palette goes** (step 3): the popups, controls and notices for sure; the markers'
   colour too, or today's; the basemap's colours are Protomaps' "light" flavour, and restyling
   them is a bigger choice. And dark mode: Väm's tokens switch under `prefers-color-scheme: dark`
   (`globals.css`), while the basemap stays light, so whether the popups, notices and controls
   follow the dark tokens or stay light on the map.
6. **The list's empty and failed states** (step 5): what it says with no row: #21's
   "Inga foodtruckar på kartan just nu" says "på kartan" on a screen with no map, so the list
   likely needs its own wording, the owner's to approve as #21's was; and when a poll fails (the map keeps its last good markers, Phase 6
   #16; the list likely the same).
7. **The tiles' build** (step 1): which Protomaps daily build. The new file's size is read after
   the extract: the boxes' areas give at most about 2.8× today's 11,577,272 bytes (roughly 33 MB),
   an upper guess, since most of the added area is sea and archipelago, with less data per tile.
   It is read in ranges, so a visit's cost should barely move, checked after the upload.
8. **The checkpoint's made-up trucks** (step 10): how many and where, on the local stack for
   clustering's check, and on the preview's own test data for the owner's.
