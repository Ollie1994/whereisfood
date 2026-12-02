// Text for both maps, the public map (`live.ts`'s `noticeText`) and the admin's place
// picker (`admin-place.ts`), and MapLibre's strings that `map-setup.ts` gives both, in a
// module of its own: `map-setup.ts` loads MapLibre, and the admin screen doesn't load
// `live.ts` (IS #229).

// When the browser gives MapLibre no WebGL2 context (`createBaseMap`'s `NO_WEBGL2`).
export const MAP_UNSUPPORTED = "Kartan kan inte visas i den här webbläsaren.";

// MapLibre's own UI strings that these maps show, in Swedish (`createBaseMap`'s `locale`):
// the canvas's accessible name and the attribution button on both maps, the picker's
// default pin, and the public map's zoom buttons. Its keys and English defaults are
// `defaultLocale` in maplibre-gl-dev.mjs 6.11.2, and `map-setup.test.ts` checks each key is
// defined in the build the app imports, since `locale` is typed `Record<string, string>`.
// Keys left out stay English,
// and none of those is shown here (the public popups have their own close button,
// `closeButton: false`).
export const MAP_LOCALE = {
  "Map.Title": "Karta",
  "AttributionControl.ToggleAttribution": "Visa eller dölj källor",
  "Marker.Title": "Nål",
  "NavigationControl.ZoomIn": "Zooma in",
  "NavigationControl.ZoomOut": "Zooma ut",
};
