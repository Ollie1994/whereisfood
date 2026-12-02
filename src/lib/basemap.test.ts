import { describe, expect, it } from "vitest";
import { layers, namedFlavor } from "@protomaps/basemaps";
import { basemapLayers } from "@/lib/basemap";

const packaged = () => layers("protomaps", namedFlavor("light"), { lang: "sv" });

describe("basemapLayers", () => {
  // The expression's shape only: what MapLibre makes of `""` shows in the browser check.
  it("asks for no icon for a townhall, and the package's own for every other kind", () => {
    const pois = basemapLayers().find((layer) => layer.id === "pois");
    const original = packaged().find((layer) => layer.id === "pois");

    expect(pois?.type).toBe("symbol");
    expect(original?.type).toBe("symbol");
    if (pois?.type !== "symbol" || original?.type !== "symbol") return;
    expect(pois.layout?.["icon-image"]).toEqual([
      "match",
      ["get", "kind"],
      "townhall",
      "",
      original.layout?.["icon-image"],
    ]);
  });

  // Open decision 5, the owner's answer on #566: the land colour, not the grey.
  it("paints the background in the flavour's land colour", () => {
    const flavor = namedFlavor("light");
    const background = basemapLayers().find((layer) => layer.id === "background");
    expect(background?.type).toBe("background");
    if (background?.type !== "background") return;
    expect(background.paint?.["background-color"]).toBe(flavor.earth);
    expect(flavor.earth).not.toBe(flavor.background);
  });

  it("changes nothing else", () => {
    const withoutOverrides = (list: ReturnType<typeof packaged>) =>
      list.map((layer) => {
        if (layer.id === "pois" && layer.type === "symbol") {
          return { ...layer, layout: { ...layer.layout, "icon-image": undefined } };
        }
        if (layer.id === "background" && layer.type === "background") {
          return { ...layer, paint: { ...layer.paint, "background-color": undefined } };
        }
        return layer;
      });

    expect(withoutOverrides(basemapLayers())).toEqual(withoutOverrides(packaged()));
  });
});
