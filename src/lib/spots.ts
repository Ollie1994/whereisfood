// Known Gothenburg places a food truck parks at, with coordinates. The admin picks
// one of these when entering a location, and its `name` becomes the location's label.
//
// WHERE THE COORDINATES COME FROM (IS #549). Two sources, each reproduced by re-running its
// script and diffing:
// - The city's places: `scripts/seed-city-places.mjs`, from Göteborgs Stad's open WFS
//   ("Stadsmiljös öppna WFS-server", `open.geodata.tkgbg.se/wfs/v2`, read 2026-11-30): every
//   active place with an area a food truck may use, the places the city offers for mobile
//   street food on its land. Its coordinates have 4 decimals, about 10 m. The service states
//   no licence, so the names and coordinates are used as facts with this source named (the
//   owner's call on #549). Three names are written as people say them; the script's `RENAME`
//   lists them.
// - Places on private land, which the city's data can't hold: `scripts/seed-dictionary.mjs`,
//   from OpenStreetMap, for recurring spots public sources name (#499's research).
// A LIMIT: the picker shows a spot's name only, so a restriction the city gives, such as
// Körsbärsträdgården's night only, is in the comment beside it, not in front of the admin.
//
// No pin here has been moved by hand or checked against the kerb. If you move one by hand,
// say so in a comment next to it: a re-run will not reproduce it, and must not overwrite it.
//
// EVERY field is `readonly`, and so is `SPOTS`. This is a module-level constant in a
// long-lived server process, so a mutation is not scoped to one request: it lasts for
// that instance, and shows up as a spot moving depending on what the server handled
// earlier. A partial `readonly` would read as protection while leaving the rest open.
export interface Spot {
  readonly name: string;
  readonly latitude: number;
  readonly longitude: number;
}

export const SPOTS: readonly Spot[] = [
  // In Swedish alphabetical order, as the picker lists them. Each is the city's
  // (scripts/seed-city-places.mjs) but the two marked private land.
  { name: "Amundön", latitude: 57.5944, longitude: 11.9206 },
  { name: "Askimsbadet", latitude: 57.6252, longitude: 11.9282 },
  { name: "Botaniska", latitude: 57.6831, longitude: 11.9499 },
  // The city's name: "Burgårdsplatsen HTH".
  { name: "Burgårdsplatsen", latitude: 57.7001, longitude: 11.9856 },
  { name: "Bältespännarparken", latitude: 57.7033, longitude: 11.9714 },
  { name: "Esperantoplatsen", latitude: 57.7026, longitude: 11.956 },
  { name: "Grönsakstorget", latitude: 57.7026, longitude: 11.9658 },
  { name: "Gustaf Adolfs torg", latitude: 57.7072, longitude: 11.9671 },
  { name: "Götaplatsen", latitude: 57.697, longitude: 11.9798 },
  // The city's name: "Haga Kyrkoplan".
  { name: "Haga kyrkoplan", latitude: 57.6985, longitude: 11.9618 },
  { name: "Jubileumsparken", latitude: 57.7175, longitude: 11.9575 },
  { name: "Kronhusparken", latitude: 57.7076, longitude: 11.9626 },
  { name: "Kungstorget", latitude: 57.7029, longitude: 11.9684 },
  { name: "Kvilletorget", latitude: 57.7189, longitude: 11.9475 },
  { name: "Kyrkbytorget", latitude: 57.7118, longitude: 11.9075 },
  // The WFS's `info`: "Endast Natt". The city's page "Platser och öppettider för mobil
  // streetfood" (read 2026-11-30) gives night as 22:00–06:00 and this as the one night place.
  { name: "Körsbärsträdgården", latitude: 57.703, longitude: 11.9707 },
  // The city's name: "Lindholmen HPL".
  { name: "Lindholmen hållplats", latitude: 57.7056, longitude: 11.9401 },
  { name: "Linnéplatsen", latitude: 57.6904, longitude: 11.9515 },
  { name: "Läroverksgatan", latitude: 57.7018, longitude: 11.9627 },
  // Private land (scripts/seed-dictionary.mjs): Nominatim's node for the address
  // Magasinsgatan 17, by the courtyard trucks stand in.
  { name: "Magasinsgatan", latitude: 57.7029315, longitude: 11.9622378 },
  { name: "Masthuggskyrkan", latitude: 57.6974, longitude: 11.9372 },
  { name: "Masthuggstorget", latitude: 57.6988, longitude: 11.9431 },
  // Private land (scripts/seed-dictionary.mjs): Nominatim's node for Medicinaregatan 3,
  // Academicum.
  { name: "Medicinareberget", latitude: 57.6843862, longitude: 11.9608872 },
  { name: "Röda Sten", latitude: 57.689, longitude: 11.9006 },
  { name: "Seminarieparken", latitude: 57.6913, longitude: 11.9546 },
  { name: "Sockerbruket", latitude: 57.689, longitude: 11.9056 },
  { name: "Stigbergstorget", latitude: 57.6988, longitude: 11.934 },
];
