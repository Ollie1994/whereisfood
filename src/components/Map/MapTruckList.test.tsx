import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import MapModeToggle from "@/components/Map/MapModeToggle";
import MapTruckList from "@/components/Map/MapTruckList";
import type { ListRow } from "@/lib/truck-list";

// What the list and the toggle render on the server. A row's tap, the switch and focus need a
// browser (the PR's browser check).

const TO_A = "https://www.google.com/maps/dir/?api=1&destination=57.6997,11.9515";
const TO_B = "https://www.google.com/maps/dir/?api=1&destination=57.7072,11.9671";

const ROWS: ListRow[] = [
  {
    truckId: "a",
    name: "Tacobilen",
    place: "Järntorget",
    time: "10:00–14:00",
    status: "Öppet nu",
    open: true,
    instagram: "tacobilen",
    directions: TO_A,
  },
  {
    truckId: "b",
    name: "Korvkiosken",
    place: null,
    time: "17:00–20:00",
    status: "Öppnar 17:00",
    open: false,
    instagram: null,
    directions: TO_B,
  },
];

// The markup escapes `&` in an attribute.
const href = (url: string) => `href="${url.replace(/&/g, "&amp;")}"`;

const list = (props: Partial<Parameters<typeof MapTruckList>[0]> = {}) =>
  renderToStaticMarkup(
    <MapTruckList ref={null} rows={ROWS} notice={null} hidden={false} onShowTruck={() => {}} {...props} />,
  );

describe("MapTruckList", () => {
  it("renders one button per row, in the rows' order, each with its name, status, time and place", () => {
    const html = list();
    const buttons = html.match(/<button[^>]*>.*?<\/button>/g) ?? [];
    expect(buttons).toHaveLength(2);
    expect(buttons[0]).toContain("Tacobilen");
    expect(buttons[0]).toContain("Öppet nu");
    expect(buttons[0]).toContain("10:00–14:00");
    expect(buttons[0]).toContain("Järntorget");
    expect(buttons[1]).toContain("Korvkiosken");
    expect(buttons[1]).toContain("Öppnar 17:00");
  });

  it("links each row's directions, and a handle where it has one, beside its button, not inside it", () => {
    const html = list();
    const links = html.match(/<a [^>]*>.*?<\/a>/g) ?? [];
    expect(links).toHaveLength(3);
    expect(links[0]).toContain(href(TO_A));
    expect(links[0]).toContain('>Vägbeskrivning<span class="sr-only"> till Tacobilen</span><span class="sr-only"> (öppnas i en ny flik)</span></a>');
    expect(links[1]).toContain('href="https://instagram.com/tacobilen"');
    expect(links[2]).toContain(href(TO_B));
    expect(links[2]).toContain('>Vägbeskrivning<span class="sr-only"> till Korvkiosken</span>');
    for (const link of links) {
      expect(link).toContain('target="_blank"');
      expect(link).toContain('rel="noopener noreferrer"');
      expect(link).toContain('<span class="sr-only"> (öppnas i en ny flik)</span></a>');
    }
    expect(html.match(/<\/button><p [^>]*><a /g)).toHaveLength(2);
  });

  // The links start below their button, which has no bottom padding for them, so no part of a
  // link's box lies over the button's tap area.
  it("gives every row's button no bottom padding, and lays no link over it", () => {
    const buttons = list().match(/<button[^>]*>/g) ?? [];
    for (const button of buttons) expect(button).toMatch(/class="[^"]*\bpb-0\b/);
    expect(list()).not.toMatch(/<(a|p) [^>]*class="[^"]*-mt-/);
  });

  it("keeps its status region with no notice, and shows the notice in it", () => {
    expect(list()).toContain('<div id="list-notice" role="status"></div>');
    expect(list({ rows: [], notice: "Inga foodtruckar i listan just nu" })).toContain(
      '<div id="list-notice" role="status"><p class="px-4 py-4 text-center text-sm">Inga foodtruckar i listan just nu</p></div>',
    );
    expect(list({ rows: [] })).not.toContain("<ul");
  });

  it("is a focusable region named Lista, described by its notice, hidden but laid out while the map shows", () => {
    expect(list()).toMatch(/^<section tabindex="-1" aria-label="Lista" aria-describedby="list-notice" class=/);
    expect(list()).not.toMatch(/^<section [^>]*(inert|invisible)/);
    const hidden = list({ hidden: true });
    expect(hidden).toMatch(/^<section [^>]*inert=""/);
    expect(hidden).toMatch(/^<section [^>]*class="[^"]*\binvisible\b/);
    expect(hidden).not.toMatch(/^<section [^>]* hidden=/);
  });
});

describe("MapTruckList with no map", () => {
  it("renders the rows as text, with no button, and keeps their links", () => {
    const html = list({ onShowTruck: null });
    expect(html).not.toContain("<button");
    expect(html).toContain("Tacobilen");
    expect(html).toContain("Korvkiosken");
    expect(html).toContain(href(TO_A));
    expect(html).toContain('href="https://instagram.com/tacobilen"');
    expect(html.match(/<\/div><p [^>]*><a /g)).toHaveLength(2);
  });
});

describe("MapModeToggle", () => {
  // `first-view.ts`' `firstViewChrome` and `MapTruckList`'s bottom padding count on the pill's top
  // being `max(3.5rem, 56px)`, 2.75 rem buttons, 0.25 rem of padding and a 1 px border, top and
  // bottom, up: 110 px at a 16 px root. Every class this filter matches, those that set the
  // pill's or a button's height or offset, is pinned, so a change to any of them changes those.
  it("sits where the first view's padding and the list's bottom padding expect it", () => {
    const html = renderToStaticMarkup(<MapModeToggle mode="map" onShow={() => {}} />);
    // Variants (`sm:`, `hover:`) and an important `!` stripped first, so `sm:!bottom-20` counts as
    // `bottom-20`; a `text-…/…` line height and a `scale` count too.
    const sizing = (classes: string) =>
      classes
        .split(" ")
        .filter((c) =>
          /^-?(p|py|pt|pb|m|my|mt|mb|bottom|top|inset|inset-y|h|min-h|max-h|size|leading|translate-y|scale|scale-y)-|^border|^text-[^ ]*\//.test(
            (c.split(":").pop() ?? "").replace(/^!/, ""),
          ),
        );
    const pill = html.match(/^<div class="([^"]*)"/)?.[1] ?? "";
    expect(sizing(pill)).toEqual(["bottom-[max(3.5rem,56px)]", "border", "border-line", "p-1"]);
    const buttons = [...html.matchAll(/<button [^>]*class="([^"]*)"/g)].map((m) => sizing(m[1]));
    expect(buttons).toEqual([["min-h-11"], ["min-h-11"]]);
  });

  it.each([
    ["map", "true", "false"],
    ["list", "false", "true"],
  ] as const)("with %s shown, Karta is pressed %s and Lista %s", (mode, karta, lista) => {
    const html = renderToStaticMarkup(<MapModeToggle mode={mode} onShow={() => {}} />);
    expect(html).toMatch(new RegExp(`aria-pressed="${karta}"[^>]*>Karta</button>`));
    expect(html).toMatch(new RegExp(`aria-pressed="${lista}"[^>]*>Lista</button>`));
  });
});
