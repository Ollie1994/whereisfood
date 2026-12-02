"use client";

import { useRef } from "react";
import MapHeader from "@/components/Map/MapHeader";
import MapView from "@/components/Map/MapView";
import { MAP_FRAME, MAP_NOTICE } from "@/components/Map/styles";
import { useLocations } from "@/hooks/useLocations";
import { useMapLibre } from "@/hooks/useMapLibre";
import { noticeText } from "@/lib/live";

export default function MapClient() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { markers, now, fetchState } = useLocations();
  // A limit: when the map can't be drawn, `useLocations` still polls `/api/live` every
  // `POLL_MS` while the tab is visible, for markers that can't show; stopping it would be a
  // change to `useLocations`.
  const mapFailed = useMapLibre(containerRef, markers, now);
  const notice = noticeText(fetchState, markers.size, mapFailed);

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
  // light tokens in dark mode (open decision 5, #566); the header outside it follows dark
  // mode. The header bar and the map fill the viewport (`h-dvh`), with no page scroll.
  return (
    <div className={MAP_FRAME}>
      <MapHeader />
      <div className="map-light relative min-h-0 flex-1">
        <MapView ref={containerRef} />
        <div role="status" className="pointer-events-none absolute inset-x-4 top-20 z-10 flex justify-center">
          {notice && (
            <p className={MAP_NOTICE}>
              {notice}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
