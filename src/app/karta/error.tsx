"use client";

import MapHeader from "@/components/Map/MapHeader";
import { MAP_FRAME, MAP_NOTICE } from "@/components/Map/styles";
import { useFocusOnMount } from "@/hooks/useFocusOnMount";
import { pageTitle } from "@/lib/titles";

// `/karta`'s error page: an error thrown while `/karta` renders or in its effects (the map's
// start, a marker update), other than a browser without WebGL2 (`createBaseMap`'s
// `NO_WEBGL2`, a notice on the map instead). Not one inside the popup, which renders in its
// own React root (`useMapLibre`'s `createRoot`). Next's `error.js` convention
// (node_modules/next/dist/docs, `error.md`, 16.4): a Client Component wrapping the
// segment's page; `retry` re-fetches and re-renders it.
//
// A limit: MapLibre cleans up only a throw from its `_setupPainter` (maplibre-gl-dev.mjs
// 6.11.2, 24552–24557). A throw later in its constructor leaves that half-built map, which
// `createBaseMap` never gets to remove, and each "Försök igen" that throws again leaves one
// more. So does a throw from `createBaseMap`'s own calls on the built map (turning rotation
// off, adding the zoom control), which run before it returns the map (IS #564).
//
// It replaces the page, `MapClient`'s header with it, so it renders `MapHeader` itself, in
// `MAP_FRAME` as `MapClient` does; a notice taller than the space left scrolls inside its own
// region (`overflow-auto`). The name, the page's `h1`, and the links to `/om` and
// `/integritet` stay (#567; `error.test.tsx`). A limit: a throw from `MapHeader` itself throws
// again here and reaches the root error page, which has no header.
//
// The message (a `<p>`, where `ErrorNotice` focuses an `<h1>`) takes focus on mount and
// `<title>` names the page, as `ErrorNotice` does (IS
// #438). A "Försök igen" that threw again focused it again (headless Chrome on `npm start`,
// IS #438's PR); one that succeeds wasn't probed here.
export default function MapError({ retry }: { retry: () => void }) {
  const message = useFocusOnMount<HTMLParagraphElement>();
  return (
    <div className={MAP_FRAME}>
      <title>{pageTitle("Något gick fel")}</title>
      <MapHeader />
      {/* `map-light`, as on `MapClient`: the notice keeps the map's light tokens in dark mode,
          though this page renders without the map (open decision 5, the owner's answer on
          #566). */}
      <div className="map-light flex min-h-0 flex-1 items-start justify-center overflow-auto px-4 pt-4">
        <div className={`${MAP_NOTICE} border border-line`}>
          <p ref={message} tabIndex={-1} className="focus:outline-none">
            Något gick fel, och kartan kan inte visas just nu.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            className="mt-2 rounded-md border border-muted px-3 py-1 font-medium hover:bg-line"
          >
            Försök igen
          </button>
        </div>
      </div>
    </div>
  );
}
