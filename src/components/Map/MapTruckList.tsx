import type { Ref } from "react";
import type { TruckId } from "@/lib/live";
import type { ListRow } from "@/lib/truck-list";

interface MapTruckListProps {
  ref: Ref<HTMLElement>;
  rows: ListRow[];
  notice: string | null;
  hidden: boolean;
  onShowTruck: (truckId: TruckId) => void;
}

// The list of today's trucks (the Phase 11 plan's #14), `listRows`' order. A row's button
// shows the truck on the map with its popup open; its Instagram link sits beside the button,
// not inside it, since a link can't nest in a button. The link's box is 44 px tall
// (`min-h-11`), and `-mt-3` lays its top 12 px over the button's bottom padding, so its text
// sits as close to the place as the row's lines are to each other: without it the gap was
// about twice that (the owner's browser check, #569). It covers the map, which stays mounted
// beneath it (`MapClient`), and follows dark mode, as the header does: no `map-light`. The
// region is named "Lista", as the toggle's button is, and takes focus on a switch to it
// (`useMapMode`). Its status region is in the first render and stays mounted, as
// `MapClient`'s is (MDN, "ARIA live regions"), with `listNoticeText`'s text. The bottom
// padding (`pb-32`, 128 px) keeps the last row clear of the toggle floating over it, whose top
// is 110 px up: `bottom-14` and 54 px of pill (44 px buttons, 4 px padding, 1 px border).
export default function MapTruckList({ ref, rows, notice, hidden, onShowTruck }: MapTruckListProps) {
  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label="Lista"
      hidden={hidden}
      className="absolute inset-0 z-10 overflow-y-auto bg-paper pb-32 text-ink focus:outline-none"
    >
      <div role="status">{notice && <p className="px-4 py-4 text-center text-sm">{notice}</p>}</div>
      {rows.length > 0 && (
        <ul className="divide-y divide-line border-b border-line">
          {rows.map((row) => (
            <li key={row.truckId}>
              <button
                type="button"
                onClick={() => onShowTruck(row.truckId)}
                className="block min-h-11 w-full px-4 py-3 text-left hover:bg-card"
              >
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
              </button>
              {row.instagram && (
                <a
                  href={`https://instagram.com/${row.instagram}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mx-4 -mt-3 mb-1 flex min-h-11 w-fit items-center text-sm underline decoration-saffron decoration-2 underline-offset-4"
                >
                  @{row.instagram}
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
