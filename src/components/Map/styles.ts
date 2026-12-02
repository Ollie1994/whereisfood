// Class strings the map's components share, so a notice looks the same wherever it is.
// No border: `MapClient.tsx`'s one-line width at 360 px was measured without one (#566).
export const MAP_NOTICE = "rounded-md bg-card px-3 py-2 text-center text-sm text-ink shadow";

// `/karta`'s frame, in `MapClient` and its error page: `MapHeader` above, the rest below it,
// filling the viewport (`h-dvh`) with no page scroll (#567).
export const MAP_FRAME = "flex h-dvh flex-col";
