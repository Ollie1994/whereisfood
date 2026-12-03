// A map view in MapLibre's `[lng, lat]` order, and the one both maps open on, in a module with no
// imports: `map-setup.ts`, which the admin's picker loads, takes it from here, not from
// `first-view.ts`, whose `live.ts` the admin screen doesn't load (IS #229, `map-texts.ts`).

export type View = { center: [number, number]; zoom: number };

// Göteborg at zoom 13: `createBaseMap`'s default, and `firstView`'s with no marker.
export const GOTHENBURG_VIEW: View = { center: [11.9746, 57.7089], zoom: 13 };
