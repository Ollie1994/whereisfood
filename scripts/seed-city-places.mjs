// Dev-only, one-off — NOT part of the app bundle and NOT on any runtime path.
//
// Reads Göteborgs Stad's places for mobile street food from the city's open WFS and
// prints `Spot` stubs for `SPOTS` in `src/lib/spots.ts` (IS #549). Like
// `scripts/seed-dictionary.mjs`, its output is the starting point for a review, never
// pasted over the list wholesale.
//
// THE SOURCE. The city's page "Platser och öppettider för mobil streetfood"
// (goteborg.se/…/mobil-streetfood/parkeringskartor) embeds `karta.goteborg.se/?m=foodtrucks`,
// a Hajk viewer. Its config (`karta.goteborg.se/mapservice/config/foodtrucks`, layers 1041
// and 1042 in `/mapservice/config/layers`) draws two layers from "Stadsmiljös öppna
// WFS-server", read 2026-11-30:
// - `foodtrucks:foodtrucks_location_p`: the places, as points;
// - `foodtrucks:foodtrucks_area_y`: their areas, each with a `vehicletypename`: `FT/PUV`
//   (food trucks and pop-up carts), `Cykel/Moped` or `För samtliga fordon`.
// The service's GetCapabilities states no licence (`<ows:Fees/>`, `<ows:AccessConstraints/>`
// empty), so the names and coordinates are used as facts, with the source named in
// `spots.ts`'s header (the owner's call on #549).
//
// WHAT IT KEEPS: a place that is active (`locationisactive`) and has at least one area a food
// truck may use (`FT/PUV` or `För samtliga fordon`). On 2026-11-30 that was 25 of the 44
// places; Läppstiftet/Lilla bommen and Tuve Torg had such areas but weren't active.
//
// NAMES. The city's `locationname`, trimmed, with the few in `RENAME` written as people say
// them (the owner's call on #549). A name becomes an entry's label, so it is what visitors
// read in a popup.
//
// Two requests, once, from a developer machine. Run: `node scripts/seed-city-places.mjs`.

const WFS = "https://open.geodata.tkgbg.se/wfs/v2";
const TIMEOUT_MS = 15_000;
const TRUCK_AREA_TYPES = new Set(["FT/PUV", "För samtliga fordon"]);

// The city's name → the name as people write it.
const RENAME = new Map([
  ["Lindholmen HPL", "Lindholmen hållplats"],
  ["Burgårdsplatsen HTH", "Burgårdsplatsen"],
  ["Haga Kyrkoplan", "Haga kyrkoplan"],
]);

async function features(typeName) {
  const url = new URL(WFS);
  url.search = new URLSearchParams({
    service: "WFS",
    version: "2.0.0",
    request: "GetFeature",
    typeNames: typeName,
    outputFormat: "application/json",
    srsName: "EPSG:4326",
  }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${typeName}: HTTP ${response.status}`);
  const body = await response.json();
  if (body.type !== "FeatureCollection" || !Array.isArray(body.features)) {
    throw new Error(`${typeName}: not a FeatureCollection`);
  }
  // A server-side cap or page would drop features with no error. GeoServer's GeoJSON gives
  // `numberMatched` and `totalFeatures` (on 2026-11-30 the places layer gave both as 44
  // with 44 features, and with `count=20` both still 44 with 20 features), so a shortfall
  // against either stops the run.
  for (const key of ["numberMatched", "totalFeatures"]) {
    if (typeof body[key] === "number" && body[key] !== body.features.length) {
      throw new Error(`${typeName}: ${body.features.length} features of ${key} ${body[key]}`);
    }
  }
  return body.features;
}

async function main() {
  const [places, areas] = await Promise.all([
    features("foodtrucks:foodtrucks_location_p"),
    features("foodtrucks:foodtrucks_area_y"),
  ]);

  // GeoJSON allows `properties: null`; such a feature can't be read, so name it and stop.
  const unreadable = [...places, ...areas].filter((feature) => feature.properties == null);
  if (unreadable.length > 0) {
    throw new Error(`no properties on feature ${unreadable.map((feature) => feature.id).join(", ")}`);
  }

  // Lines for the review that the output header carries, so a run redirected to a file
  // still shows them; each also sets a failing exit code.
  const warnings = [];

  // A vehicle type the script doesn't know would drop its places with no word: report it.
  // On 2026-11-30 the areas held these three and no other.
  const knownTypes = new Set([...TRUCK_AREA_TYPES, "Cykel/Moped"]);
  const unknownTypes = [...new Set(areas.map((area) => area.properties.vehicletypename))].filter(
    (type) => !knownTypes.has(type),
  );
  if (unknownTypes.length > 0) warnings.push(`unknown vehicle types: ${unknownTypes.map(String).join(", ")}`);

  const truckPlaceIds = new Set(
    areas
      .filter((area) => TRUCK_AREA_TYPES.has(area.properties.vehicletypename))
      .map((area) => area.properties.locationid),
  );

  // The two layers are joined on `locationid`. An area whose id no place has may be one the
  // city left behind, so it is reported; none matching at all means the join broke (a
  // renamed field, a string id beside a number), so that stops the run.
  const placeIds = new Set(places.map((place) => place.properties.locationid));
  const orphans = [...truckPlaceIds].filter((id) => !placeIds.has(id));
  if (orphans.length > 0 && orphans.length === truckPlaceIds.size) {
    throw new Error(`no area's locationid matches a place (${orphans.join(", ")})`);
  }
  if (orphans.length > 0) warnings.push(`areas name no place for locationid ${orphans.join(", ")}`);

  const kept = places
    .filter((place) => place.properties.locationisactive === true)
    .filter((place) => truckPlaceIds.has(place.properties.locationid));
  if (kept.length === 0) throw new Error("no active place with a food-truck area");

  // A place with no name or no point can't become a stub: name it by its id and stop.
  const broken = kept.filter(
    (place) =>
      typeof place.properties.locationname !== "string" ||
      place.properties.locationname.trim() === "" ||
      place.geometry?.type !== "Point" ||
      !Array.isArray(place.geometry.coordinates) ||
      place.geometry.coordinates.length < 2 ||
      !place.geometry.coordinates.slice(0, 2).every(Number.isFinite),
  );
  if (broken.length > 0) {
    const ids = broken.map((place) => place.properties.locationid).join(", ");
    throw new Error(`no name or no point for locationid ${ids}`);
  }

  const spots = kept
    .map((place) => {
      // One line, since it is printed into a `//` comment when renamed.
      const cityName = place.properties.locationname.replace(/\s+/g, " ").trim();
      const [longitude, latitude] = place.geometry.coordinates;
      return {
        name: RENAME.get(cityName) ?? cityName,
        cityName,
        latitude,
        longitude,
        // One line, since it is printed into a `//` comment.
        // A non-string `info` is printed as JSON, so its text isn't lost as `[object Object]`.
        info: (place.properties.info == null
          ? ""
          : typeof place.properties.info === "string"
            ? place.properties.info
            : JSON.stringify(place.properties.info)
        )
          .replace(/\s+/g, " ")
          .trim(),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "sv"));

  // `spots.test.ts` refuses two spots whose names match once case and diacritics are
  // folded; say so here, before the paste. This compares the city's output only, not the
  // private-land spots already in `SPOTS`.
  const fold = (name) => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const names = spots.map((spot) => fold(spot.name));
  const repeated = [...new Set(names.filter((name, i) => names.indexOf(name) !== i))];
  if (repeated.length > 0) warnings.push(`repeated names: ${repeated.join(", ")}`);

  console.log(`// Generated by scripts/seed-city-places.mjs from ${WFS} — REVIEW BEFORE COMMITTING.`);
  console.log(`// ${places.length} places read, ${spots.length} active with a food-truck area.`);
  for (const warning of warnings) {
    console.log(`// ⚠ ${warning}`);
    console.error(`seed-city-places: ${warning}`);
  }
  if (warnings.length > 0) process.exitCode = 1;
  console.log("//");
  console.log("// ⚠ DO NOT paste wholesale over SPOTS in src/lib/spots.ts: it also holds the places on");
  console.log("//   private land (scripts/seed-dictionary.mjs), and a pin a human moved by hand would be");
  console.log("//   silently reverted. Diff, then take only the entries you meant to update.");
  for (const spot of spots) {
    const notes = [spot.cityName !== spot.name ? `city: "${spot.cityName}"` : "", spot.info]
      .filter(Boolean)
      .join("; ");
    if (notes) console.log(`  // ${notes}`);
    console.log(
      `  { name: ${JSON.stringify(spot.name)}, latitude: ${spot.latitude}, longitude: ${spot.longitude} },`,
    );
  }
}

main().catch((error) => {
  console.error(`seed-city-places: ${error.message}`);
  process.exitCode = 1;
});
