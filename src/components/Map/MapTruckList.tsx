import type { Ref } from "react";
import type { TruckId } from "@/lib/live";
import type { ListRow } from "@/lib/truck-list";

interface MapTruckListProps {
  ref: Ref<HTMLElement>;
  rows: ListRow[];
  notice: string | null;
  hidden: boolean;
  // Null when the browser can't draw the map: a row's tap would show only that notice.
  onShowTruck: ((truckId: TruckId) => void) | null;
}

// The id of the list's status region, which the section names as its description.
const LIST_NOTICE_ID = "list-notice";

const ROW_LINK = "flex min-h-11 items-center underline decoration-saffron decoration-2 underline-offset-4";

// The list of today's trucks (the Phase 11 plan's #14), `listRows`' order. A row's button
// shows the truck on the map with its popup open; with no map to show it on (`onShowTruck`
// null) the row is text alone, so the list stays the way to today's trucks.
// The row's links, "Vägbeskrivning" and the Instagram handle, sit beside the button, not
// inside it, since a link can't nest in a button, on a line below it that wraps where the width
// can't hold both: the button has no bottom padding, so the links' 44 px boxes (`min-h-11`)
// start where the button ends, not over its tap area, and centre their 20 px line of text 12 px
// under the place. Both open in a new tab with `noopener noreferrer`, as the popup's do (the
// plan's #19). "Vägbeskrivning" is named for its truck ("Vägbeskrivning till Burgarbilen"),
// its visible text first, so a screen reader's list of links tells the rows apart.
// It covers the map, which stays mounted beneath it (`MapClient`), and follows dark mode, as
// the header does: no `map-light`. While the map shows it is hidden as the map is in the
// list's turn, by `invisible` and `inert`, and keeps its scroll position across a switch;
// invisible, it takes no taps, which reach the map beneath (both seen in the owner's browser
// check, #569). The section is named
// "Lista", as the toggle's button is, and takes focus on a switch to it (`useMapMode`). Its
// status region, with `listNoticeText`'s text, is in the first render, but hidden with the
// section while the map shows, so a text it took then isn't announced: the section names it
// as its description (`aria-describedby`), read when the section takes focus. The bottom
// padding (`pb-32`, 128 px) keeps the last row clear of the toggle floating over it, whose top
// is 110 px up: `bottom-14` and 54 px of pill (44 px buttons, 4 px padding, 1 px border).
export default function MapTruckList({ ref, rows, notice, hidden, onShowTruck }: MapTruckListProps) {
  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label="Lista"
      aria-describedby={LIST_NOTICE_ID}
      inert={hidden}
      className={`absolute inset-0 z-10 overflow-y-auto bg-paper pb-32 text-ink focus:outline-none ${
        hidden ? "invisible" : ""
      }`}
    >
      <div id={LIST_NOTICE_ID} role="status">
        {notice && <p className="px-4 py-4 text-center text-sm">{notice}</p>}
      </div>
      {rows.length > 0 && (
        <ul className="divide-y divide-line border-b border-line">
          {rows.map((row) => {
            const padding = "px-4 pt-3 pb-0";
            const content = (
              <>
                <span className="block font-semibold">{row.name}</span>
                <span className="mt-0.5 block text-sm">
                  {/* Open: a saffron dot and semibold text, as in the popup (#566). */}
                  {row.open ? (
                    <span className="font-semibold">
                      <span aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 rounded-full bg-saffron align-middle" />
                      {row.status}
                    </span>
                  ) : (
                    <span className="font-medium">{row.status}</span>
                  )}
                  {" · "}
                  {row.time}
                </span>
                {row.place && <span className="mt-0.5 block text-sm text-muted">{row.place}</span>}
              </>
            );
            return (
              <li key={row.truckId}>
                {onShowTruck ? (
                  <button
                    type="button"
                    onClick={() => onShowTruck(row.truckId)}
                    className={`block min-h-11 w-full text-left hover:bg-card ${padding}`}
                  >
                    {content}
                  </button>
                ) : (
                  <div className={padding}>{content}</div>
                )}
                <p className="mx-4 mb-1 flex flex-wrap gap-x-4 text-sm">
                  <a
                    href={row.directions}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Vägbeskrivning till ${row.name}`}
                    className={ROW_LINK}
                  >
                    Vägbeskrivning
                  </a>
                  {row.instagram && (
                    <a
                      href={`https://instagram.com/${row.instagram}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={ROW_LINK}
                    >
                      @{row.instagram}
                    </a>
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
