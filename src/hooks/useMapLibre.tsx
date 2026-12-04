import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
// Namespace import, for the reason `map-setup.ts` gives.
import * as maplibregl from "maplibre-gl";
import TruckPopup from "@/components/Map/TruckPopup";
import { CLUSTER_ICON_SIZE, SPLIT_ZOOM, clusterMarkers, diffClusters, type Cluster, type ClusterKey, type ClusterLayout } from "@/lib/clusters";
import { elementPadding, firstView, firstViewChrome } from "@/lib/first-view";
import { cancelKeyRepeat } from "@/lib/key-repeat";
import {
  statusText,
  type FetchState,
  type MarkerEntry,
  type PixelOffset,
  type TruckId,
} from "@/lib/live";
import { NO_WEBGL2, createBaseMap } from "@/lib/map-setup";

// Open is filled, later is outlined (plan, open decision 8), in Väm's saffron with the
// card's white, 18 px (open decision 5 and the size, the owner's answers on #566), inside an ink
// ring (`createMarkerElement`, IS #574). The variables are globals.css', read through `map-light`
// on `MapClient`.
const MARKER_COLOR = "var(--saffron)";
const MARKER_RING = "var(--card)";

// The id of `MapClient`'s status region, which the map's canvas names as its description.
export const MAP_NOTICE_ID = "map-notice";

type OpenPopup = { truckId: TruckId; popup: maplibregl.Popup; root: Root };

// What the effects and the click handlers share, in one ref. `map` is the map the
// init effect built and hasn't removed. `shown` is the `markers` last applied, and `layout`
// how they were grouped (`clusterMarkers`), at the floored zoom `zoom`: `live` holds one
// `maplibregl.Marker` for each of its singles, and `icons` one for each of its clusters, by key.
// `open` is set exactly while a popup is open: its `close` handler clears it, however the popup
// closed. A marker's fan offset (`planMarkers`, through `diffClusters`) is held by MapLibre
// (`getOffset`); an open popup takes a copy when it opens, which `applyLayout`'s move loop keeps
// in step. `placed` is
// set once the view is no longer the map's first: by the first view, a visitor's gesture that
// moves it, or `focusTruck`; after it no first view applies. `firstViewPending` is set while the
// first view waits for its frame. `pending` holds new `markers` that came while the map moved,
// applied at its `moveend`, or first by `focusTruck`; the first view fits it if set (IS #595).
type MarkerLayer = {
  map: maplibregl.Map | null;
  live: Map<TruckId, maplibregl.Marker>;
  icons: Map<ClusterKey, maplibregl.Marker>;
  shown: ReadonlyMap<TruckId, MarkerEntry>;
  layout: ClusterLayout;
  zoom: number;
  open: OpenPopup | null;
  now: Date;
  placed: boolean;
  firstViewPending: boolean;
  pending: ReadonlyMap<TruckId, MarkerEntry> | null;
};

function lngLatOf({ entry }: MarkerEntry): [number, number] {
  return [entry.longitude, entry.latitude];
}

// The look and the accessible name follow the entry: "Burgarbilen, Öppet nu".
function styleMarkerElement(el: HTMLElement, marker: MarkerEntry) {
  const open = marker.status === "open";
  el.style.background = open ? MARKER_COLOR : MARKER_RING;
  el.style.border = open ? `2px solid ${MARKER_RING}` : `3px solid ${MARKER_COLOR}`;
  el.setAttribute("aria-label", `${marker.entry.truck.name}, ${statusText(marker)}`);
}

// A button for keyboards and screen readers: a tab stop, its name from
// `styleMarkerElement`, and Enter or Space opening the popup as a click does (`addMarker`).
// Tab order is the order markers were added, not their place on the map, nor their
// clockwise name order in a fan at a shared spot (`fanOffsets`): a limit, IS #248. Other limits
// (IS #574): the markers and cluster icons come before MapLibre's zoom buttons in tab order,
// since its control container follows the canvas container that holds them; the focused
// canvas zooms with + and - and pans with the arrows (MapLibre's `KeyboardHandler`), so the
// order stays (the owner's call); a marker's 18 px box (the ring is a shadow, which takes no
// taps) is under WCAG 2.5.8's 24 px, under its "Equivalent" exception, since the list's row does
// the same; and a focused marker or icon under the floating "Karta | Lista" toggle can be hidden
// by it (WCAG 2.4.11), which the first view pads for but a pan doesn't.
function createMarkerElement(marker: MarkerEntry): HTMLDivElement {
  const el = document.createElement("div");
  el.setAttribute("role", "button");
  el.tabIndex = 0;
  el.style.width = "18px";
  el.style.height = "18px";
  el.style.borderRadius = "50%";
  el.style.boxSizing = "border-box";
  // A 1 px ink ring outside the marker, for WCAG 1.4.11's 3:1 against the basemap: against the
  // light flavour's fill and line colours (land, water, parks, buildings, roads, rail, borders;
  // not its label text), saffron and white measured 1.0 to 2.2:1, ink at least 7.8:1 (IS #574's
  // PR's table; the ring is the owner's call there). So a marker is drawn 20 px across on its
  // 18 px box, which alone takes taps; `live.ts`' `FAN_SPACING` counts on the 20 px, and
  // `first-view.ts`' `ELEMENT_RADIUS` only on a marker staying under the 32 px cluster icon.
  el.style.boxShadow = "0 0 0 1px var(--ink), 0 1px 4px rgba(0, 0, 0, 0.4)";
  el.style.cursor = "pointer";
  styleMarkerElement(el, marker);
  return el;
}

// The only place popup content is rendered: from the open truck's current entry and
// the current `now`, never values captured when the marker was added. `sync` (the click
// handler) renders inside `flushSync`, so the popup measures filled content before
// `addTo`; an effect must not, because `flushSync` inside one logs "flushSync was called
// from inside a lifecycle method" (plan, "Functions and types").
function renderOpenPopup(layer: MarkerLayer, { sync = false } = {}) {
  const open = layer.open;
  const marker = open && layer.shown.get(open.truckId);
  if (!open || !marker) return;

  const popup = <TruckPopup marker={marker} now={layer.now} onClose={() => open.popup.remove()} />;
  if (sync) flushSync(() => open.root.render(popup));
  else open.root.render(popup);
  open.popup.setLngLat(lngLatOf(marker));
}

// `remove()` fires the popup's `close` handler, which clears `layer.open`.
function closeOpenPopup(layer: MarkerLayer) {
  layer.open?.popup.remove();
}

// Opens the popup of a truck with a live marker, from a click or key on the marker, or from
// `focusTruck`. Call it from an event handler, not an effect: `renderOpenPopup` renders it
// inside `flushSync`.
function openPopup(map: maplibregl.Map, layer: MarkerLayer, truckId: TruckId) {
  const marker = layer.live.get(truckId);
  if (!marker) return;
  const el = marker.getElement();
  closeOpenPopup(layer);

  const content = document.createElement("div");
  // A held key's repeats don't reach the popup's controls (`cancelKeyRepeat`).
  content.addEventListener("keydown", cancelKeyRepeat);
  const root = createRoot(content);
  // The marker's offset now, which a sibling joining or leaving may have changed.
  // `focusAfterOpen: false`: MapLibre would focus the popup's first control with a plain
  // `focus()` (`_focusFirstElement`, `maplibre-gl-dev.mjs` 6.11.2, line 30137), which can scroll
  // the map's `overflow: hidden` box to a popup partly off screen, as one opened from the list
  // near the box's edge can be. The same control, `TruckPopup`'s "Stäng" button, its first,
  // takes focus below with `preventScroll`.
  const popup = new maplibregl.Popup({
    closeButton: false,
    closeOnClick: true,
    focusAfterOpen: false,
    offset: marker.getOffset(),
  });
  const open: OpenPopup = { truckId, popup, root };
  popup.on("close", () => {
    if (layer.open === open) layer.open = null;
    // The popup takes focus when it opens (below). `remove()` takes its DOM out before
    // firing `close` (`maplibre-gl-dev.mjs` 6.11.2), so focus that was inside it is on
    // `body` here, and only that goes back to the marker; a tap on the map or a tab
    // elsewhere keeps its focus (probed in Chrome, PR #192).
    if (document.activeElement === document.body && el.isConnected) el.focus({ preventScroll: true });
    // Deferred: a synchronous unmount inside the popup's own React event warns.
    queueMicrotask(() => root.unmount());
  });
  layer.open = open;
  renderOpenPopup(layer, { sync: true });
  popup.setDOMContent(content).addTo(map);
  content.querySelector("button")?.focus({ preventScroll: true });
}

// MapLibre's `clickTolerance` default (`maplibre-gl-dev.mjs` 6.11.2, line 24377).
const CLICK_TOLERANCE = 3;

// Runs `handler` on a click on `el`, but not on one that ends a drag: a marker or icon moves with
// the map, so a drag begun on it ends on it, and `click` goes to the nearest common ancestor of
// its `mousedown` and `mouseup` targets (UI Events, "click"), here `el`. MapLibre's own drag
// check (line 20752) covers only the map's `click`. A click whose pointer moved the tolerance or
// more from its `pointerdown` is a drag, as that check counts it (`>=`). Either way it stops here,
// so the map's `click` (`closeOnClick`) doesn't close an open popup for it.
function onTap(el: HTMLElement, handler: () => void) {
  let down: [number, number] | null = null;
  el.addEventListener("pointerdown", (event) => {
    down = [event.clientX, event.clientY];
  });
  el.addEventListener("click", (event) => {
    event.stopPropagation();
    const dragged = down !== null && Math.hypot(event.clientX - down[0], event.clientY - down[1]) >= CLICK_TOLERANCE;
    down = null;
    if (!dragged) handler();
  });
}

function addMarker(map: maplibregl.Map, layer: MarkerLayer, entry: MarkerEntry, offset: PixelOffset) {
  const truckId = entry.entry.truck.id;
  const el = createMarkerElement(entry);
  const marker = new maplibregl.Marker({ element: el, offset });
  layer.live.set(truckId, marker.setLngLat(lngLatOf(entry)).addTo(map));

  onTap(el, () => openPopup(map, layer, truckId));
  // Opened on key-up: the popup moves focus to its "Stäng" button as it opens, so
  // opening on key-down let a held Enter's repeats press that button and close it. Only
  // a key pressed down on this marker counts: Enter on "Stäng" closes the popup and
  // hands focus back here, and that key's key-up must not reopen it. (Both probed in
  // Chrome over CDP, PR #192: each control reproduced its failure.) The popup's own
  // `cancelKeyRepeat` listener now also stops the repeats, for the list's rows, which open
  // it on a button's click; the key-up opening still keeps that key-up from reopening it.
  let pressed: string | null = null;
  el.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault(); // Space would scroll the page
    if (!event.repeat) pressed = event.key;
  });
  el.addEventListener("keyup", (event) => {
    if (event.key !== pressed) return;
    pressed = null;
    openPopup(map, layer, truckId);
  });
  el.addEventListener("blur", () => (pressed = null));
}

const EMPTY_LAYOUT: ClusterLayout = { singles: new Map(), clusters: new Map() };

// A cluster icon: an ink disc with the card's white count in a saffron ring, so it reads apart
// from the saffron markers, `CLUSTER_ICON_SIZE` across (`first-view.ts` pads for half of it).
// Its accessible name is the count and what a press does: "3 foodtruckar, zooma in" (the owner's
// call on IS #574).
const CLUSTER_FILL = "var(--ink)";
const CLUSTER_TEXT = "var(--card)";

function styleClusterElement(el: HTMLElement, cluster: Cluster) {
  const count = cluster.members.length;
  el.textContent = String(count);
  el.setAttribute("aria-label", `${count} foodtruckar, zooma in`);
}

// A button, as a marker is: a tab stop, and Enter or Space zooming in as a click does.
function createClusterElement(cluster: Cluster): HTMLDivElement {
  const el = document.createElement("div");
  el.setAttribute("role", "button");
  el.tabIndex = 0;
  Object.assign(el.style, {
    width: `${CLUSTER_ICON_SIZE}px`,
    height: `${CLUSTER_ICON_SIZE}px`,
    borderRadius: "50%",
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: CLUSTER_FILL,
    color: CLUSTER_TEXT,
    border: `2px solid ${MARKER_COLOR}`,
    boxShadow: "0 1px 4px rgba(0, 0, 0, 0.4)",
    fontSize: "14px",
    fontWeight: "600",
    lineHeight: "1",
    cursor: "pointer",
  });
  styleClusterElement(el, cluster);
  return el;
}

// The padding `firstView` keeps elements inside, at the root font now, which the browser's font
// size sets (`firstViewChrome`).
function chromeNow() {
  return firstViewChrome(parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
}

// Zooms towards a cluster: to where its trucks fit inside the chrome, padded as `firstView` pads
// (`elementPadding`), at least to the next whole zoom and at most to the split zoom, from which
// every truck has its own marker (#20). A visitor's action, so it places the view (the first view
// yields). A second activation on the icon during the ease, as a double click's, aims again from
// where the map is then, at least to the whole zoom after that: it can end deeper than the first
// aimed.
function zoomToCluster(map: maplibregl.Map, layer: MarkerLayer, key: ClusterKey) {
  const cluster = layer.layout.clusters.get(key);
  if (!cluster) return;
  layer.placed = true;
  const bounds = new maplibregl.LngLatBounds();
  const members = new Map<TruckId, MarkerEntry>();
  for (const truckId of cluster.members) {
    const marker = layer.shown.get(truckId);
    if (!marker) continue;
    bounds.extend(lngLatOf(marker));
    members.set(truckId, marker);
  }
  const camera = map.cameraForBounds(bounds, { padding: elementPadding(chromeNow(), members), maxZoom: SPLIT_ZOOM });
  const zoom = Math.min(Math.max(camera?.zoom ?? SPLIT_ZOOM, Math.floor(map.getZoom()) + 1), SPLIT_ZOOM);
  map.easeTo({ center: camera?.center ?? cluster.lngLat, zoom });
}

function addClusterIcon(map: maplibregl.Map, layer: MarkerLayer, cluster: Cluster) {
  const el = createClusterElement(cluster);
  layer.icons.set(cluster.key, new maplibregl.Marker({ element: el }).setLngLat(cluster.lngLat).addTo(map));
  const key = cluster.key;
  onTap(el, () => zoomToCluster(map, layer, key));
  // MapLibre's double-click zoom listens on the canvas container, the icon's parent
  // (`maplibre-gl-dev.mjs` 6.11.2, lines 22751 and 22819), and would replace the ease with its own.
  // Limits: a double click whose second click lands off the icon, which the ease (or, with reduced
  // motion, the jump, line 23471) has moved or split, reaches it, as anywhere on the map; and a
  // touch double tap reaches its tap zoom through `touchstart` and `touchend`, which stay with
  // the map so a pinch can start on an icon, as on a marker.
  el.addEventListener("dblclick", (event) => event.stopPropagation());
  el.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault(); // Space would scroll the page
    if (!event.repeat) zoomToCluster(map, layer, key);
  });
}

// The element that shows a truck in the layout applied: its marker, or its cluster's icon.
function elementOf(layer: MarkerLayer, truckId: TruckId): HTMLElement | undefined {
  const marker = layer.live.get(truckId);
  if (marker) return marker.getElement();
  for (const cluster of layer.layout.clusters.values()) {
    if (cluster.members.includes(truckId)) return layer.icons.get(cluster.key)?.getElement();
  }
  return undefined;
}

// Groups `markers` at the map's floored zoom and changes only the elements `diffClusters` names
// (CLAUDE.md, UI Rules). Called by the marker effect on new data (while the map is still), by the
// `moveend` listener and `focusTruck` for data that waited (`pending`), and by the map's `zoom` and
// `resize` events when the floored zoom changes, so a zoom regroups once per whole zoom it
// crosses, not every frame, and a pinch once the map stops moving (the listeners). Returns
// the singles updated, for the popup. Focus on an element that goes moves to what now shows its
// truck: a marker merging into a cluster hands it to the icon, as
// does its open popup (the plan's step 8), and an icon that goes hands it to what now shows its
// first truck still in the data, a marker or another cluster's icon; with no such truck, to the
// map's canvas. Each element goes before focus moves; the moves from a popup and from a marker to
// an icon were seen in Chrome (PR #588's browser check, a `focusin` log with its stacks).
function applyLayout(map: maplibregl.Map, layer: MarkerLayer, markers: ReadonlyMap<TruckId, MarkerEntry>): MarkerEntry[] {
  const zoom = Math.floor(map.getZoom());
  const prev = layer.layout;
  const next = clusterMarkers(markers, zoom, prev.clusters.values());
  const offsetOf = (truckId: TruckId): PixelOffset | undefined => {
    const point = layer.live.get(truckId)?.getOffset();
    return point && [point.x, point.y];
  };
  const { markers: plan, clusters } = diffClusters(prev, next, offsetOf);
  layer.shown = markers;
  layer.layout = next;
  layer.zoom = zoom;
  const handOver = (from: TruckId | undefined) => {
    const to = from === undefined ? undefined : elementOf(layer, from);
    (to ?? map.getCanvas()).focus({ preventScroll: true });
  };

  // Icons and markers are built before any goes, so focus has somewhere to move.
  for (const cluster of clusters.add) addClusterIcon(map, layer, cluster);
  for (const cluster of clusters.update) {
    const icon = layer.icons.get(cluster.key);
    icon?.setLngLat(cluster.lngLat);
    if (icon) styleClusterElement(icon.getElement(), cluster);
  }
  for (const [entry, offset] of plan.add) addMarker(map, layer, entry, offset);
  for (const entry of plan.update) {
    const marker = layer.live.get(entry.entry.truck.id);
    marker?.setLngLat(lngLatOf(entry));
    if (marker) styleMarkerElement(marker.getElement(), entry);
  }
  for (const truckId of plan.remove) {
    const marker = layer.live.get(truckId);
    const popup = layer.open?.truckId === truckId ? layer.open.popup : null;
    // The marker goes before the popup, so the popup's `close` handler finds it gone and moves
    // no focus onto it, wherever focus was.
    const focused = document.activeElement;
    const held = !!focused && (!!marker?.getElement().contains(focused) || !!popup?.getElement()?.contains(focused));
    marker?.remove();
    layer.live.delete(truckId);
    if (held) handOver(markers.has(truckId) ? truckId : undefined);
    if (popup) closeOpenPopup(layer);
  }
  for (const key of clusters.remove) {
    const icon = layer.icons.get(key);
    const focused = document.activeElement;
    const held = !!focused && !!icon?.getElement().contains(focused);
    icon?.remove();
    layer.icons.delete(key);
    if (held) handOver(prev.clusters.get(key)?.members.find((truckId) => markers.has(truckId)));
  }

  // Only a marker whose offset changed is moved (`planMarkers` says when), and an open popup
  // moves with its marker.
  for (const [truckId, offset] of plan.move) {
    layer.live.get(truckId)?.setOffset(offset);
    if (layer.open?.truckId === truckId) layer.open.popup.setOffset(offset);
  }
  return plan.update;
}

// Initialises MapLibre + PMTiles on the given container and keeps `markers` on it, one marker
// per truck, or one counted icon for trucks that crowd below the split zoom (`clusterMarkers`),
// changing only the elements `diffClusters` names (`applyLayout`; CLAUDE.md, UI Rules).
// `failed` is true when the browser can't draw the map, for `MapClient` to say so.
// `focusTruck` moves the map to a truck's marker, at the split zoom first if the truck is in a
// cluster (#20), and opens its popup, which takes focus;
// `focusMap` focuses the map's canvas. Both are for the list (`useMapMode`), stable across
// renders, and do nothing with no map or, for `focusTruck`, no entry for that truck. Call
// them from an event handler, once the map is shown: a hidden element can't take focus.
export function useMapLibre(
  containerRef: RefObject<HTMLDivElement | null>,
  markers: ReadonlyMap<TruckId, MarkerEntry>,
  now: Date,
  fetchState: FetchState,
): { failed: boolean; focusTruck: (truckId: TruckId) => void; focusMap: () => void } {
  // Counts maps built, so the marker effect re-runs after a build whatever order the
  // effects run in. The map itself is only in the ref.
  const [builds, setBuilds] = useState(0);
  const [failed, setFailed] = useState(false);
  const layerRef = useRef<MarkerLayer>({
    map: null,
    live: new Map(),
    icons: new Map(),
    shown: new Map(),
    layout: EMPTY_LAYOUT,
    zoom: NaN,
    open: null,
    now,
    placed: false,
    firstViewPending: false,
    pending: null,
  });

  useEffect(() => {
    const layer = layerRef.current;
    if (!containerRef.current) return;
    // The zoom buttons are the public map's only: the picker has none (the Phase 11 plan).
    // The status notice sits below them (`MapClient`'s `top-20`, #567).
    const created = createBaseMap(containerRef.current, undefined, { zoomControl: true });
    // Each run's own outcome: a dev re-run (StrictMode, Fast Refresh) that builds a map
    // clears an earlier failure.
    setFailed(created === NO_WEBGL2);
    if (!created || created === NO_WEBGL2) return;
    layer.map = created;
    // The canvas takes focus on a switch back from the list (`focusMap`), and the notice it
    // describes, `MapClient`'s status region, was hidden with the map, so isn't announced as
    // it changed: a screen reader reads it as the canvas's description.
    created.getCanvas().setAttribute("aria-describedby", MAP_NOTICE_ID);
    // Escape anywhere in the map's box (the canvas, a marker, an icon, the controls, the popup)
    // closes an open popup, as "Stäng" does; from inside it, focus goes back to the marker (the
    // popup's `close` handler). The whole box, not the popup alone: MapLibre appends the popup to
    // the map's container (`maplibre-gl-dev.mjs` 6.11.2, line 29796), after the control
    // container (line 27415), so Shift+Tab from "Stäng" reaches the controls, the attribution's
    // "Visa eller dölj källor" (or its links, when wide) before the zoom buttons, not the marker,
    // and a Tab past its last link leaves the map, with the popup still open: a limit (IS #574;
    // that order is Chrome's accessibility tree in the owner's screenshot on PR #589). Escape
    // from inside the popup, from outside it after Shift+Tab, and from the canvas or a marker was
    // seen in the owner's check after round 3 on PR #589; no test runs it, since the unit project
    // has no DOM (`vitest.config.ts`).
    const box = created.getContainer();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeOpenPopup(layer);
    };
    box.addEventListener("keydown", closeOnEscape);
    // A visitor's gesture places the view: MapLibre 6.11.2 passes the DOM event as
    // `originalEvent` for a drag, a wheel or a pinch (its handler manager), a key and the zoom
    // buttons (`maplibre-gl-dev.mjs`, lines 23103, 21817 and 27852), and none for a `jumpTo`, the
    // `maxBounds` constraint or a resize, whose observer passes its entries (line 27372).
    created.on("movestart", (event) => {
      if (event.originalEvent) layer.placed = true;
    });
    // Regrouped when the floored zoom changes, in an animation or a wheel's zoom too, at most once
    // per whole zoom crossed; a move within one zoom keeps every element (`clusterMarkers`). And on
    // `resize`: MapLibre 6.11.2's `resize()` can change the zoom through the `maxBounds` constraint
    // and fires `movestart`, `move`, `resize` and `moveend`, no `zoom` (`maplibre-gl-dev.mjs`,
    // lines 25396 to 25405). Not in a touch gesture: a touch's events keep the element it began on
    // as their target (Touch Events, `Touch.target`), and MapLibre listens for them on the canvas
    // container (lines 22751 to 22780), which a removed element no longer reaches, so a marker or
    // icon removed under a finger mid-pinch would leave MapLibre without that finger. A gesture's
    // `zoom` carries its DOM event (`_fireEvents`, line 23094); one with `touches` waits for the
    // `moveend` after which the map stops moving (`isMoving()`, line 25801: the camera or a
    // gesture). New `markers` while the map moves wait for that `moveend` too (`pending`, the
    // marker effect; IS #595). Limits, where a change can remove the element under a finger: for
    // the deferral, whose test is `isMoving()`, a finger resting before it moves past the
    // tolerance isn't moving yet, and a touch that stops an ease (a flick's glide) fires a
    // `moveend` that applies `pending` under it; for `regroup`, whose test is `touches`, a
    // `resize` mid-pinch carries no DOM event, so it runs. Finger tracking was tried and removed
    // on PR #588 (row 1088), so they are stated, not tracked (the owner's call on PR #596). A
    // wheel's or an animation's zoom regroups mid-move, once per whole zoom crossed, as above.
    const stale = () => layer.map === created && Math.floor(created.getZoom()) !== layer.zoom;
    const regroup = (event: { originalEvent?: unknown }) => {
      const touch = typeof event.originalEvent === "object" && event.originalEvent !== null && "touches" in event.originalEvent;
      if (stale() && !touch) applyLayout(created, layer, layer.shown);
    };
    created.on("zoom", regroup);
    created.on("resize", regroup);
    created.on("moveend", () => {
      if (layer.map !== created || created.isMoving()) return;
      const next = layer.pending;
      layer.pending = null;
      if (next && next !== layer.shown) {
        const update = applyLayout(created, layer, next);
        const openTruck = layer.open?.truckId;
        if (update.some((entry) => entry.entry.truck.id === openTruck)) renderOpenPopup(layer);
      } else if (stale()) {
        applyLayout(created, layer, layer.shown);
      }
    });
    setBuilds((count) => count + 1);

    // Emptying `live`, `icons`, `shown` and `layout` makes a rebuilt map (StrictMode's mount →
    // cleanup → mount in dev) diff from empty and get every element.
    // Markers go before the popup: its `close` handler then finds its marker gone and
    // moves no focus onto it.
    return () => {
      box.removeEventListener("keydown", closeOnEscape);
      for (const marker of layer.live.values()) marker.remove();
      for (const icon of layer.icons.values()) icon.remove();
      closeOpenPopup(layer);
      layer.live.clear();
      layer.icons.clear();
      layer.shown = new Map();
      layer.layout = EMPTY_LAYOUT;
      layer.zoom = NaN;
      layer.placed = false;
      layer.pending = null;
      layer.map = null;
      created.remove();
    };
  }, [containerRef]);

  // One effect for the markers and the tick, so an open popup renders once per commit,
  // with its truck's new entry and the new `now` together.
  //
  // It draws on `layer.map`, the map the init effect built and hasn't removed, never a
  // map held in state: after a re-init that re-runs both effects, which the Next docs
  // say Fast Refresh does (`node_modules/next/dist/docs/03-architecture/fast-refresh.md`),
  // a render's state could still hold the removed one. Not reproduced here: an applied
  // Fast Refresh edit kept the map (PR #192).
  useEffect(() => {
    const layer = layerRef.current;
    const current = layer.map;
    if (!current) return;
    const nowChanged = layer.now !== now;
    layer.now = now;

    // The first view, once, on the first good answer (a failed first poll waits for one), unless
    // the view is placed already; never on a later poll. The map keeps its size while the list
    // shows (`MapClient`), so the fit is right then too. It is fitted to the size MapLibre will
    // constrain it at: MapLibre 6.11.2 takes the box's size only on a resize, its observer's
    // throttled to 50 ms (`maplibre-gl-dev.mjs`, line 27375), so `resize()` brings it to the box
    // now, measured as `_containerDimensions` measures it, floored and 400 × 300 for a box of 0
    // (line 27348). A limit: while a lost WebGL context is pending, `resize()` does nothing (line
    // 25397), so MapLibre may constrain at an older size. Its move events carry no
    // `originalEvent`, so they place nothing.
    //
    // A frame later, not now: a drag's, wheel's or pinch's `movestart` comes in the animation
    // frame after its input, where MapLibre applies the gesture (`maplibre-gl-dev.mjs` 6.11.2:
    // `triggerRepaint` asks `browser.frame`'s `requestAnimationFrame`, line 27656, whose render
    // runs the handler's queued `_applyChanges`, lines 23156–23161, which fires `movestart`, line
    // 23103). Frames run in the order asked for, so input before this frame was asked for places the
    // view before it runs, and the first view then yields; input after it is a limit, a frame wide.
    // Input that moves nothing (a tap, a key) places nothing, so a later good answer still fits.
    if (!layer.placed && !layer.firstViewPending && fetchState === "ok") {
      layer.firstViewPending = true;
      requestAnimationFrame(() => {
        layer.firstViewPending = false;
        if (layer.placed || layer.map !== current) return;
        layer.placed = true;
        current.resize();
        const box = current.getContainer();
        const viewport = { width: Math.floor(box.clientWidth) || 400, height: Math.floor(box.clientHeight) || 300 };
        current.jumpTo(firstView(layer.pending ?? layer.shown, viewport, chromeNow()));
      });
    }

    // New `markers` regroup, and a floored zoom the listeners left stale; a tick that changes no
    // marker gives the same `markers` (`useLocations`, `sameMarkers`) and regroups nothing. While
    // the map moves (`isMoving()`), new `markers` wait in `pending` for its `moveend` (the init
    // effect's listener; its limits are there). A limit: meanwhile an open popup renders the
    // markers drawn, with the new `now`, so its status can lag the list and the notice until the
    // map stops moving (its `moveend`). No test runs this path: the unit project has no DOM
    // (`vitest.config.ts`); IS #595's PR saw it in the browser.
    const moving = current.isMoving();
    let update: MarkerEntry[] = [];
    if (moving) {
      layer.pending = markers === layer.shown ? null : markers;
    } else {
      layer.pending = null;
      const zoomStale = Math.floor(current.getZoom()) !== layer.zoom;
      if (markers !== layer.shown || zoomStale) update = applyLayout(current, layer, markers);
    }

    // The status, hours and freshness text follow the tick (e.g. across Stockholm
    // midnight); an update moves the popup with its marker.
    const openTruck = layer.open?.truckId;
    if (nowChanged || update.some((entry) => entry.entry.truck.id === openTruck)) {
      renderOpenPopup(layer);
    }
  }, [builds, markers, now, fetchState]);

  // A jump, not an ease, at the current zoom, centred on the marker as drawn (its fan offset
  // included), so the popup opens beside a marker already in place rather than one still
  // moving in from off screen. Its focus can't scroll the map's box either
  // way: `openPopup` focuses with `preventScroll`. A truck in a cluster has no marker: the map
  // jumps to it at the split zoom first, where it has one (#20), regrouping at once.
  const focusTruck = useCallback((truckId: TruckId) => {
    const layer = layerRef.current;
    const map = layer.map;
    if (!map) return;
    // Markers waiting for a `moveend` are applied first, and an open popup whose truck they
    // change is rendered with them. `focusTruck` is called from a list row's click
    // (`useMapMode`'s `showTruck`), which the list, opaque over the map, received, not the map.
    if (layer.pending) {
      const next = layer.pending;
      layer.pending = null;
      const update = applyLayout(map, layer, next);
      const openTruck = layer.open?.truckId;
      if (update.some((marker) => marker.entry.truck.id === openTruck)) renderOpenPopup(layer);
    }
    const entry = layer.shown.get(truckId);
    if (!entry) return;
    layer.placed = true;
    if (!layer.live.has(truckId)) {
      map.jumpTo({ center: lngLatOf(entry), zoom: Math.max(map.getZoom(), SPLIT_ZOOM) });
      if (Math.floor(map.getZoom()) !== layer.zoom) applyLayout(map, layer, layer.shown);
    }
    const marker = layer.live.get(truckId);
    if (!marker) return;
    map.jumpTo({ center: map.unproject(map.project(marker.getLngLat()).add(marker.getOffset())) });
    openPopup(map, layer, truckId);
  }, []);

  const focusMap = useCallback(() => {
    layerRef.current.map?.getCanvas().focus({ preventScroll: true });
  }, []);

  return { failed, focusTruck, focusMap };
}
