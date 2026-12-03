import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { TruckId } from "@/lib/live";

export type MapMode = "map" | "list";

// Which view `/karta` shows, the map or the list (the Phase 11 plan's #14), at the same URL.
// Both stay mounted (`MapClient`). On a switch, focus moves to the view now shown: the list's
// region (`listRef`, which needs `tabIndex={-1}`), or the map's canvas (`focusMap`); a row's
// `showTruck` hands it to the truck's popup instead (`focusTruck`). `flushSync` commits the
// switch first, inside the click handler, so the view is shown when it takes focus: a hidden
// element can't take it.
export function useMapMode(focusMap: () => void, focusTruck: (truckId: TruckId) => void) {
  const [mode, setMode] = useState<MapMode>("map");
  const listRef = useRef<HTMLElement>(null);

  // A press on the view already shown changes nothing and moves no focus.
  function show(next: MapMode) {
    if (next === mode) return;
    flushSync(() => setMode(next));
    if (next === "list") listRef.current?.focus({ preventScroll: true });
    else focusMap();
  }

  function showTruck(truckId: TruckId) {
    flushSync(() => setMode("map"));
    focusTruck(truckId);
  }

  return { mode, show, showTruck, listRef };
}
