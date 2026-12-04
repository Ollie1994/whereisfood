import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import TruckPopup from "@/components/Map/TruckPopup";
import type { MarkerEntry } from "@/lib/live";

// What the popup renders on the server: its links. Opening them needs a browser (the PR's
// browser check).

const marker = (instagram: string | null): MarkerEntry => ({
  status: "open",
  entry: {
    id: "entry-1",
    truck: { id: "truck-1", name: "Tacobilen", instagram_handle: instagram, cuisine_type: null },
    latitude: 57.6997,
    longitude: 11.9515,
    label: "Järntorget",
    starts_at: "2026-10-31T10:00:00+00:00",
    ends_at: "2026-10-31T13:00:00+00:00",
    updated_at: "2026-10-31T07:12:00+00:00",
  },
});

const popup = (instagram: string | null) =>
  renderToStaticMarkup(
    <TruckPopup marker={marker(instagram)} now={new Date("2026-10-31T11:00:00+00:00")} onClose={() => {}} />,
  );

describe("TruckPopup", () => {
  it("is a dialog named by its heading, the truck's name", () => {
    const html = popup(null);
    // The root element's opening tag, its attributes in any order.
    const root = html.match(/^<div\b[^>]*>/)?.[0] ?? "";
    // Whitespace before each name: `\b` would also match `data-role` (a hyphen is a boundary).
    expect(root).toMatch(/\srole="dialog"/);
    const id = root.match(/\saria-labelledby="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    const escaped = id!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    expect(html).toMatch(new RegExp(`<h2 id="${escaped}"[^>]*>Tacobilen</h2>`));
  });

  it("links directions to the truck's coordinates in a new tab, with no referrer", () => {
    const links = popup(null).match(/<a [^>]*>.*?<\/a>/g) ?? [];
    expect(links).toHaveLength(1);
    expect(links[0]).toContain('href="https://www.google.com/maps/dir/?api=1&amp;destination=57.6997,11.9515"');
    expect(links[0]).toContain('target="_blank"');
    expect(links[0]).toContain('rel="noopener noreferrer"');
    // Named for its truck, and told of the new tab, in hidden text (`ExternalLink`).
    expect(links[0]).toContain('>Vägbeskrivning<span class="sr-only"> till Tacobilen</span><span class="sr-only"> (öppnas i en ny flik)</span></a>');
  });

  it("links the handle beside it where the truck has one", () => {
    const links = popup("@tacobilen").match(/<a [^>]*>.*?<\/a>/g) ?? [];
    expect(links).toHaveLength(2);
    expect(links[1]).toContain('href="https://instagram.com/tacobilen"');
    expect(links[1]).toContain('>@tacobilen<span class="sr-only"> (öppnas i en ny flik)</span></a>');
  });
});
