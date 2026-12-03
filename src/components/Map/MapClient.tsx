"use client";

import { useRef } from "react";
import MapHeader from "@/components/Map/MapHeader";
import MapModeToggle from "@/components/Map/MapModeToggle";
import MapTruckList from "@/components/Map/MapTruckList";
import MapView from "@/components/Map/MapView";
import { MAP_FRAME, MAP_NOTICE } from "@/components/Map/styles";
import { useLocations } from "@/hooks/useLocations";
import { MAP_NOTICE_ID, useMapLibre } from "@/hooks/useMapLibre";
import { useMapMode } from "@/hooks/useMapMode";
import { noticeText } from "@/lib/live";
import { listNoticeText, listRows } from "@/lib/truck-list";

export default function MapClient() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { markers, now, fetchState } = useLocations();
  // A limit: when the map can't be drawn, `useLocations` still polls `/api/live` every
  // `POLL_MS` while the tab is visible, for markers that can't show; stopping it would be a
  // change to `useLocations`. The list still shows them then, as text: in a browser that can't
  // draw the map (no WebGL2, `failed`) a row has no button to show its truck on it
  // (`MapTruckList`). With no tiles URL (`createBaseMap`'s null), a misconfigured deploy, the
  // rows keep their buttons, and a tap shows the blank map, with focus, on the button the list
  // hid, dropped to the page: `focusTruck` has no map to place.
  const { failed: mapFailed, focusTruck, focusMap } = useMapLibre(containerRef, markers, now, fetchState);
  const { mode, show, showTruck, listRef } = useMapMode(focusMap, focusTruck);
  const notice = noticeText(fetchState, markers.size, mapFailed);
  const rows = listRows(markers, now);

  // The status region is in the first render and stays mounted; only its text changes.
  // MDN, "ARIA live regions": "Establish the live region before updating its content
  // ... The most reliable way to ensure that live regions are registered is to include
  // them in the initial markup." The region spans the map's width less a 1 rem margin a
  // side: at 360 px, centring the notice with `left-1/2 -translate-x-1/2` instead gave
  // "Kunde inte hämta foodtrucks. Försöker igen…" 180 px and 3 lines (probed in Chrome,
  // PR #192). Its successor, "Kunde inte hämta foodtruckar. Försöker igen…", fits on one
  // line at 360 px (Chrome's device mode, `/api/live` blocked, IS #565's PR).
  // `pointer-events-none` on the region and the notice: a tap or a drag on it reaches
  // the marker or the map beneath. `top-20` (80 px) puts it below MapLibre's zoom buttons,
  // which end 68 px down (maplibre-gl.css: a 10 px margin, two 29 px buttons), so it covers
  // neither: both offsets are fixed, at any width (#567; seen at phone width in the owner's
  // browser check).
  // `map-light` (globals.css): the map, its popups and markers, and the notices keep the
  // light tokens in dark mode (open decision 5, #566); the header and the list outside it
  // follow dark mode. The header bar and the views fill the viewport (`h-dvh`), with no page
  // scroll.
  //
  // The map stays mounted while the list shows, so it isn't rebuilt (the plan's step 5). It
  // is hidden by `invisible`, not `display: none`, so it keeps its size and needs no resize
  // before `focusTruck`, and by `inert`, which takes it out of focus and the accessibility
  // tree: maplibre-gl.css 6.11.2 sets `visibility: visible` on an expanded attribution
  // (`.maplibregl-compact-show`), which `invisible` alone leaves shown. The list, opaque and
  // above it, covers it. The toggle comes before both views in the DOM, so a keyboard
  // reaches it before the map's markers.
  const listShown = mode === "list";
  return (
    <div className={MAP_FRAME}>
      <MapHeader />
      <div className="relative min-h-0 flex-1">
        <MapModeToggle mode={mode} onShow={show} />
        <div className={`map-light relative h-full ${listShown ? "invisible" : ""}`} inert={listShown}>
          <MapView ref={containerRef} />
          <div id={MAP_NOTICE_ID} role="status" className="pointer-events-none absolute inset-x-4 top-20 z-10 flex justify-center">
            {notice && (
              <p className={MAP_NOTICE}>
                {notice}
              </p>
            )}
          </div>
        </div>
        <MapTruckList
          ref={listRef}
          rows={rows}
          notice={listNoticeText(fetchState, rows.length)}
          hidden={!listShown}
          onShowTruck={mapFailed ? null : showTruck}
        />
      </div>
    </div>
  );
}
