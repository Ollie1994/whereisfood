import type { Ref } from "react";
import { BASEMAP_BACKGROUND } from "@/lib/basemap";

interface MapViewProps {
  ref: Ref<HTMLDivElement>;
}

// The basemap's background colour in the markup itself, so the server-rendered box shows it
// before the client's JavaScript builds the map, not the page's backdrop (open decision 5,
// #566; `MapView.test.tsx`). A limit: with no WebGL2 the box stays this colour behind the
// notice that the map can't be drawn.
export default function MapView({ ref }: MapViewProps) {
  return (
    <div ref={ref} className="relative h-screen w-full" style={{ backgroundColor: BASEMAP_BACKGROUND }} />
  );
}
