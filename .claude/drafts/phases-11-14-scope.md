# Phases 11–14 scope: Map, Data entry, Prep, Full launch

**Status: input for the Phase 11, 12, 13 and 14 plans; its decisions hold through
`project-context.md`'s rows, not as rules of this file.** Written 2026-12-01 between phases
and reviewed in #551's PR, it takes effect when #552 writes its decisions into
`project-context.md` as `**between phases**` rows (`CLAUDE.md`'s "Between phases, with no
current plan") and renumbers the full launch from Phase 11 to 14. Until #552 merges, every
other doc's "Phase 11" means the full launch. This draft stays the detail those rows point to;
where a row or the Phase map summarises it, a difference between the two is a stale hit to
fix by the sweep, not a choice between them. A row that doesn't match this draft when #552
writes it is a transcription error, fixed in #552's PR. Once #552 merges, `project-context.md`
is current and wins (`CLAUDE.md`'s header), and a decision the owner changes later goes into a
new row by `CLAUDE.md`'s procedure, not into this draft.

Every question (Q1–Q5) was put to the owner on 2026-12-01 and decided then. Where Claude
recommended an option, the owner chose it, Q3 after asking whether Vercel Pro already alerts
(it doesn't on its own: Q3). Every phase also carries its step 0, its retrospective and its
reconciliation of `project-context.md`, not repeated below.

## Decisions

| # | Decision |
|---|---|
| D1 | The work before the Owners phase is four phases: **11 · Map → 12 · Data entry → 13 · Prep → 14 · Full launch**. Map first, since it needs nothing from the owner but browser checks and the palette's look; Data entry second, since it is scoped from the owner's notes on real mornings, which build up while Phase 11 runs. Prep is the full launch's infrastructure, done behind the gate so a mistake reaches only the admin; Phase 14 keeps the switch itself. Amends the IS #373 (Phase 11) row, which made the full launch Phase 11; #552 replaces that row. Cost accepted: three more plans, retrospectives and reconciliations, against one winter milestone before a spring launch |
| D2 | **"Nearest first" is out.** Phase 11's list view is "open now" only and reads no browser location, so `/integritet` gains no new personal data. A later issue can take it up if visitors ask |
| D3 | **Two issues:** #551 writes and settles this draft; #552, blocked by it, carries it into the docs, the renumbering included (as #278 and #279 did for the Phase 8–10 draft) |
| D4 | **This draft lives in `.claude/drafts/`**, tracked, next to `phases-8-10-scope.md` |

---

## Phase 11 · Map

The public map ready for the public. Nothing here needs the owner but browser checks and the
calls a plan puts to them. Sizes are first guesses for `/create-milestone`; the plan can merge
or split them. The browser checks need several made-up trucks on the local stack: clustering
and the list don't show with a handful of real ones.

- **Väm's palette on the map and popups** (Medium): the public pages' shell has it
  (`PublicShell`), the map and popups don't. The popup's close button, seen rendering as a tall
  box, is checked in a browser first. Markers stay HTML elements and update without redrawing
  the map (`CLAUDE.md`, "UI Rules").
- **#435, clustering** (Large): trucks that crowd at city zoom grouped into one counted icon,
  splitting as you zoom in, over #248's fan-out. Markers are HTML elements by rule, so
  MapLibre's built-in clustering doesn't fit as is: the clusters are computed (supercluster,
  for example), still updating only the markers that change.
- **A list view, "open now"** (Medium): no location (D2).
- **An accessibility pass on `/karta`** (Medium), with **zoom buttons**: there is no zoom
  control today, so no zoom without a wheel or a pinch.
- **The empty-day text** (Small, Q1): "Inga foodtruckar inlagda idag" in place of "Inga
  foodtrucks idag" (`src/lib/live.ts`'s `noticeText`), which is false on a day the owner
  enters nothing and the trucks are out.
- **The map held to the tiles** (Medium): MapLibre's `maxBounds`, from `GOTHENBURG_BBOX`, on
  the public map and the admin's picker, so one constant decides what can be entered, what is
  drawn and where the map goes. In 6.11.2, `defaultConstrain` zooms in and re-centres until
  the bounds fill the viewport across and down, so each screen shape gets its own minimum
  zoom. **The tiles are cut again first:** the header of the tile file, local and
  production's on R2 (the same 11,577,272 bytes, uploaded 2026-11-02), reads 11.78–12.15 E,
  57.6–57.8 N, while `GOTHENBURG_BBOX` and `SETUP.md`'s extract command say 11.6–12.2 E,
  57.5–57.85 N. An extract keeps every whole tile touching its box, so the drawn edge depends
  on the zoom. Computed from the header, the zoom-14 tiles end at 11.7773 E, 12.1509 E,
  57.5983 N and 57.8097 N, all inside the box, so the map is grey near every side of it when
  zoomed in: west of 11.7773 E from zoom 11, in the archipelago, and the spot Amundön
  (57.5944 N) drawn to zoom 13 and grey from 14. The picker admits pins where no map is drawn. The re-cut follows `RUNBOOK.md`'s "Refreshing the map tiles". The docs'
  claim that the deployed file was cut from `geo.ts`'s box has its process-log row and its
  correction in `project-context.md`'s "Map tiles" from #551's PR.
- **A slim header on `/karta`** (Small to Medium): Väm's name and links to `/om` and
  `/integritet`. `src/app/karta/page.tsx` renders only `MapClient`, so the map links to
  neither; after the full launch it is the page most visitors land on.
- **Rotation and pitch off** (Small): nothing in `src/` sets `dragRotate`, `touchPitch` or
  `pitch`, so MapLibre's defaults let a two-finger twist rotate the map, with no compass to
  reset it.
- **"Vägbeskrivning" in the popup** (Small): a link handing the truck's coordinates to a maps
  app. `TruckPopup.tsx` links only to Instagram. The app reads no location, so D2 holds.
- **The first view on today's trucks** (Small): fitted to today's markers in place of
  Göteborg at zoom 13 (`src/lib/map-setup.ts`'s default view). With no marker it keeps that
  default, and with one marker, or several at one spot, the fit is capped at a zoom that
  still shows the district around it.

**Kept out:** a second marker style for "opens later today", which would re-add the grey
markers `transition.md` §0 removed. A text in the popup is fine.

**From the owner:** the browser checks; the palette's look.

## Phase 12 · Data entry

Faster entry on the phone, which the coverage target depends on. **Scoped from the owner's
notes on real mornings in production during Phase 11**, so the candidates below are where to
look, and the plan's step 0 replaces them with what the notes show. Those mornings need trucks
told and entered while Phase 11 runs (`RUNBOOK.md`, "Telling a new truck"); `project-context.md`'s
"What runs" records production holding none (2026-11-23). If step 0 finds no notes, the candidates stand as they are, and each
issue times its own change first, as #256 does.

- **#256, faster time pickers** (Medium). Phase 7's walkthrough (#232) timed 14 s, 22 s and
  38 s per update against `project-context.md`'s "under ~10 seconds"; a normal morning update
  and the checklist's ✓ weren't timed. The issue times them first.
- **"Same as last week"** (Medium to Large): an entry copied from the checklist's look-back in
  one tap. A service function, the overlap's 409 shown in the UI, and tests.
- **Fewer taps from the checklist to a saved entry** (Medium).
- **#529, the daily routine revised** (Small), from the same notes; a pain point in the app
  gets its own issue.
- **A timed walkthrough on the owner's phone at the end** (Small), measured as Phase 7's, to
  show whether a normal update gets under 10 s.

**From the owner:** the notes on real mornings, before the plan; the walkthrough.

## Phase 13 · Prep

The full launch's infrastructure and readiness, **behind the gate**, so a wrong CORS rule (a
blank map) or a wrong Auth URL (no login link) reaches only the admin, with weeks to notice.
It starts **right after Phase 12, with no trigger** (Q5): none of it needs the coverage
target, and Phase 14 is then ready the day the target holds.

- **The app's custom domain on Vercel, and Supabase Auth's Site and Redirect URLs** (Medium).
  The domains are bought (`vararmaten.se`, `varärmaten.se`, IS #452); which one the app
  serves, and whether the other redirects, is the plan's call. The app's new origin is added to
  R2's CORS rule, or the map loads blank.
- **The tiles' custom domain on R2** through Cloudflare DNS (Medium): the CORS rule's origins
  stay the app's (the tiles' own domain doesn't go in it), `NEXT_PUBLIC_PMTILES_URL` moves,
  and the CSP's tiles host follows (`csp.ts`). Claude suggested one domain with the tiles on a subdomain (the IS
  #373 (Phase 11) row); still open for the plan.
- **HSTS** (Small), once the custom domain serves.
- **Link previews** (Small): an Open Graph image and `metadataBase`; `src/app/layout.tsx` has
  neither, so a shared link shows bare. Needs the final domain.
- **`robots` and a sitemap** (Small): neither exists.
- **An external uptime monitor** (Small, Q3): one HTTP check on `/api/live`.
- **The create-next-app files** (Small): `public/` still holds `file.svg`, `globe.svg`,
  `next.svg`, `vercel.svg` and `window.svg`; `git grep` found no reference in `src/`,
  `scripts/` or README (2026-12-01). `vercel.svg` is the one file the Ignored Build Step
  match prints, and two docs say so: `RUNBOOK.md`'s "A release", step 1, and `SETUP.md`'s
  re-read of the Ignored Build Step. Both change with it.

**From the owner:** the domain choice; the registrar's and Cloudflare's DNS; the monitor's
account.

## Phase 14 · Full launch

When the coverage target holds: on a typical weekday at least N trucks, entered before 11:00,
held for two weeks and checked against their posts (the IS #373 (Phase 11) row; N by Q4).

- The gate removed by the removal list in `src/app/karta/page.tsx`'s header, with Phase 10
  plan #5's removal checks, and the smoke check restored; `/om` and the nav link kept.
- The alias's CORS call (IS #506) asked again.
- The second message to each truck told, saying the map is open (IS #511).
- Supabase Pro, with session timeouts, Pro's restore test and leaked-password protection,
  replacing Phase 9's 12-hour time-box and the weekly dump's role as the backup.
- Vercel Pro + Spend Management, before the first marketing push.
- The acquisition plan, with Q2's answer on counting visits.

**From the owner:** N; the second message's text; the plans' costs.

---

## Questions

- **Q1 · Phase 11: what the map says on a day nothing is entered.** Options: (a) honest
  wording, "Inga foodtruckar inlagda idag" (Small, a text in `live.ts`, its test, and `useLocations.ts`'s comment quoting it); (b) also
  when the admin last updated the map (a stored timestamp, so a schema change); (c) a
  switch the admin flips when away (storage too, and remembered on a sick day). Claude
  recommended (a). **The owner chose (a)**, and, asked on round 1 of #558 whether the text was
  an example, settled the text itself: "Inga foodtruckar inlagda idag".
- **Q2 · Analytics, against "no login and no tracking".** Options: (a) no analytics code:
  visits estimated from Vercel's request counts, which the weekly routine reads, divided by
  the requests per visit counted on #187; (b) cookieless aggregate analytics in Phase 13, with
  a line in `/integritet`; (c) left to the acquisition plan. Claude recommended (a), revisited
  only if the acquisition plan finds it can't work without more. **The owner chose (a).** A limit
  for whoever computes the estimate: the divisor is #187's count of "one reload without
  clicking" on the map. First, Q3's monitor's requests are subtracted (its checks in a month:
  about 8,640 at 5 minutes, 21,600 at 2). What is left is skewed both ways. Up: bots, and a
  visible map polling `/api/live` once a minute (`POLL_MS`, `useLocations.ts`), so
  a long visit reads as several. Down: a returning visit with cached files, and a visit that
  sees only `/om`, make fewer requests than #187's. Neither direction is measured, so the
  estimate is a rough order of size unless the requests per visit are counted again across
  those kinds of visit.
- **Q3 · An external uptime monitor.** The owner asked whether Vercel Pro already alerts. Not on
  its own: Vercel's alerts need Pro **and** the Observability Plus add-on, and they are anomaly
  alerts, a route's 5xx count in a five-minute window unusually high against its baseline,
  past "minimum activity checks" a small site may not reach; a site nobody visits raises none.
  For "is it up", Vercel's marketplace lists third-party monitors (UptimeRobot, Checkly).
  Options: (a) a free external monitor in Phase 13; (b) the same in Phase 14; (c) Pro with
  Observability Plus in Phase 14. Claude recommended (a). **The owner chose (a).** The plan
  picks the service against: an HTTP check on `/api/live` expecting 200, an email alert, an
  interval of 5 minutes or less, two-factor by app or passkey (`CLAUDE.md`, "Secrets"), and
  terms that admit this use, read on the vendor's own pages. Candidates as third-party
  comparisons reported them (2026-12-01, conflicting in places): UptimeRobot (50 monitors,
  5 minutes; its free plan was non-commercial only from late 2024, and its help centre is
  reported to admit any use again), Better Stack (10 monitors and heartbeats, 3 minutes,
  "personal projects"), Checkly (one source: 10 checks, 2 minutes), StatusCake (3 monitors at
  15 minutes or 10 at 5, sources conflict). Out: Uptime Kuma (needs a server) and a GitHub
  Actions schedule (runs can be delayed or dropped, and it puts a scheduler in the repo).
  Two effects for the plan to check: a 5-minute check is about 8,640 requests a month, under
  1% of Hobby's 1M CDN requests (a 2-minute one about 21,600, about 2%); and `/api/live` is cached 60 s with 60 s stale
  (`CLAUDE.md`, "`/api/live`"), so a check minutes after the last request runs the function,
  which reads the database. Probed on production, 2026-12-01 13:30 UTC: a GET after an idle
  spell answered `X-Vercel-Cache: MISS` and `Age: 0`. So the monitor may also count as the
  activity that keeps production's Supabase Free from pausing: Supabase says "Typically a
  few user requests to the database each day over the previous week is enough" (`RUNBOOK.md`,
  "A paused project", #448's 1c). Whether the monitor's reads, made by the server with the
  service role, count as "user requests" isn't said; the plan checks it.
- **Q4 · Phase 14: the coverage target's N.** Options: (a) set in Phase 14's plan, from what
  Phases 11 and 12 show about how many trucks post reliably, with 5 as the working number
  until then; (b) fixed now. Claude recommended (a). **The owner chose (a).**
- **Q5 · Phase 13: when it starts.** Options: (a) right after Phase 12, no trigger; (b) on a
  signal, the coverage target close to holding; (c) on a date. Claude recommended (a). **The
  owner chose (a).**

---

## Outside Phases 11–14

- **#522**, the README's screenshots: after Phase 11, since the map's look changes in it.
- Standalone, no phase: #416 (the split CSP), #406 (phone-friendly TOTP enrollment), #308
  (`next` once a release fixes the dev reload loop) and #241 (a 6-digit emailed code, which
  waits for custom SMTP or Pro).
- **Cover when the admin is away:** with one admin, a sick week leaves the map empty. Q1's
  text keeps it honest; anyone else entering trucks is the Owners phase's or a later call.
- **This draft** is tracked through #551's PR (D3). **The reconciliation** is #552, blocked by
  it.

---

## Sources

- Vercel: docs, "Alerts" (vercel.com/docs/alerts) and "Configure alerts"
  (vercel.com/docs/alerts/configure-alerts); KB, "Monitor uptime for AI-native apps with
  Vercel Alerts"; Marketplace, "Uptime Robot" and "Checkly" (read through a web search,
  2026-12-01).
- Uptime monitors' free plans: third-party comparisons found by a web search, 2026-12-01
  (bootstrap.build, web-alert.io, dev.to, qodex.ai); UptimeRobot's own help centre and terms,
  as those reported them, not opened. Phase 13's plan reads each vendor's own pages.
- MapLibre GL JS 6.11.2: `node_modules/maplibre-gl/dist/maplibre-gl-dev.mjs`,
  `defaultConstrain`.
- The tile file's bounds: its PMTiles v3 header (bytes 102–117, the bounds in E7), read from
  `public/gothenburg.pmtiles` and by a range request from production's R2 bucket, 2026-12-01.
