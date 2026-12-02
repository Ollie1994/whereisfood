import { namedFlavor } from "@protomaps/basemaps";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import MapView from "@/components/Map/MapView";

// Open decision 5 (#566): the server-rendered map box carries the basemap's land colour, so
// the page's backdrop doesn't show before the client builds the map.
describe("MapView", () => {
  it("renders its box in the light flavour's land colour", () => {
    const html = renderToStaticMarkup(<MapView ref={null} />);
    expect(html).toContain(`background-color:${namedFlavor("light").earth}`);
  });
});
