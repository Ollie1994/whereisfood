"use client";

import { useRef } from "react";
import MapView from "@/components/Map/MapView";
import { MAP_NOTICE } from "@/components/Map/styles";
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
  // side, 328 px at 360 px. There the longest notice then, "Kunde inte hämta foodtrucks.
  // Försöker igen…", was 310 px wide on one line, where centring with
  // `left-1/2 -translate-x-1/2` gave 180 px and 3 lines (probed in Chrome, PR #192); its
  // text gained a letter in IS #565 ("foodtruckar").
  // `pointer-events-none` on the region and the notice: a tap or a drag on it reaches
  // the marker or the map beneath.
  return (
    <div className="relative">
      <MapView ref={containerRef} />
      <div role="status" className="pointer-events-none absolute inset-x-4 top-4 z-10 flex justify-center">
        {notice && (
          <p className={MAP_NOTICE}>
            {notice}
          </p>
        )}
      </div>
    </div>
  );
}
