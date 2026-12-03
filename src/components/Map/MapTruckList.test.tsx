import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import MapModeToggle from "@/components/Map/MapModeToggle";
import MapTruckList from "@/components/Map/MapTruckList";
import type { ListRow } from "@/lib/truck-list";

// What the list and the toggle render on the server. A row's tap, the switch and focus need a
// browser (the PR's browser check).

const ROWS: ListRow[] = [
  { truckId: "a", name: "Tacobilen", place: "Järntorget", time: "10:00–14:00", status: "Öppet nu", open: true, instagram: "tacobilen" },
  { truckId: "b", name: "Korvkiosken", place: null, time: "17:00–20:00", status: "Öppnar 17:00", open: false, instagram: null },
];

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

  it("links a handle beside its row's button, not inside it, and none for a row with no handle", () => {
    const html = list();
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('href="https://instagram.com/tacobilen"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toMatch(/<\/button><a /);
  });

  // The link starts below its button, which drops its bottom padding for it, so no part of the
  // link's box lies over the button's tap area.
  it("drops a row's bottom padding where a handle's link follows, and lays no link over the button", () => {
    const buttons = list().match(/<button[^>]*>/g) ?? [];
    expect(buttons[0]).toMatch(/class="[^"]*\bpb-0\b/);
    expect(buttons[1]).toMatch(/class="[^"]*\bpb-3\b/);
    expect(list()).not.toMatch(/<a [^>]*class="[^"]*-mt-/);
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
  it("renders the rows as text, with no button, and keeps the handle's link", () => {
    const html = list({ onShowTruck: null });
    expect(html).not.toContain("<button");
    expect(html).toContain("Tacobilen");
    expect(html).toContain("Korvkiosken");
    expect(html).toContain('href="https://instagram.com/tacobilen"');
    expect(html).toMatch(/<\/div><a /);
  });
});

describe("MapModeToggle", () => {
  it.each([
    ["map", "true", "false"],
    ["list", "false", "true"],
  ] as const)("with %s shown, Karta is pressed %s and Lista %s", (mode, karta, lista) => {
    const html = renderToStaticMarkup(<MapModeToggle mode={mode} onShow={() => {}} />);
    expect(html).toMatch(new RegExp(`aria-pressed="${karta}"[^>]*>Karta</button>`));
    expect(html).toMatch(new RegExp(`aria-pressed="${lista}"[^>]*>Lista</button>`));
  });
});
