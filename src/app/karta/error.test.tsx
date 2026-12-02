import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import MapError from "@/app/karta/error";

// `/karta`'s error page replaces the page, so it renders `MapHeader` itself (#567): the page's
// heading and the links to `/om` and `/integritet` stay when the map fails. Focus and the
// retry button's click need a browser; this checks what the server renders.
describe("MapError", () => {
  const html = renderToStaticMarkup(<MapError retry={() => {}} />);

  it("renders the map's header, its heading and both links", () => {
    expect(html).toMatch(/<h1[^>]*>.*Var är maten<\/h1>/);
    expect(html).toContain('href="/om"');
    expect(html).toContain('href="/integritet"');
  });

  it("renders the notice and its retry button", () => {
    expect(html).toContain("Något gick fel, och kartan kan inte visas just nu.");
    expect(html).toContain("Försök igen");
  });
});
