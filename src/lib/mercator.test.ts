import { describe, expect, it } from "vitest";
import { latOf, lngOf, worldX, worldY } from "@/lib/mercator";

// A 512 px world at zoom 0: the antimeridian at its edges, Greenwich and the equator in the middle,
// and the edge latitude, ±85.0511287798…°, at its top and bottom. That it is MapLibre's is the
// source lines `mercator.ts` cites, not this test.
const EDGE = (360 / Math.PI) * Math.atan(Math.exp(Math.PI)) - 90;

describe("mercator", () => {
  it("puts the world's edges at 0 and 512 and its middle at 256", () => {
    expect(worldX(-180)).toBe(0);
    expect(worldX(0)).toBe(256);
    expect(worldX(180)).toBe(512);
    expect(worldY(0)).toBeCloseTo(256, 9);
    expect(worldY(EDGE)).toBeCloseTo(0, 9);
    expect(worldY(-EDGE)).toBeCloseTo(512, 9);
    expect(EDGE).toBeCloseTo(85.0511287798, 9);
  });

  it("puts the north higher, at a smaller y", () => {
    expect(worldY(57.8)).toBeLessThan(worldY(57.7));
  });

  it("takes a pixel position back to the coordinates", () => {
    for (const [lat, lng] of [
      [57.7089, 11.9746],
      [57.6, 11.7],
      [-33.9, 151.2],
      [0, 0],
    ]) {
      expect(lngOf(worldX(lng))).toBeCloseTo(lng, 10);
      expect(latOf(worldY(lat))).toBeCloseTo(lat, 10);
    }
  });
});
