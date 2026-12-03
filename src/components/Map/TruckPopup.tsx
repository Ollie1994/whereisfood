import { freshnessText, hoursText, instagramHandle, statusText, type MarkerEntry } from "@/lib/live";
import { directionsUrl } from "@/lib/truck-list";

// 44 px tall (`min-h-11`), as the list's links are, for a thumb on a phone.
const POPUP_LINK = "flex min-h-11 items-center underline decoration-saffron decoration-2 underline-offset-4";

interface TruckPopupProps {
  marker: MarkerEntry;
  now: Date;
  onClose: () => void;
}

// Every time text comes from `live.ts`, which formats in Stockholm time: this file keeps
// no time zone or formatting of its own (PR #190).
export default function TruckPopup({ marker, now, onClose }: TruckPopupProps) {
  const { entry } = marker;
  const { truck } = entry;

  const handle = instagramHandle(truck.instagram_handle);

  return (
    <div className="relative w-64 rounded-lg border border-line bg-card p-4 text-ink shadow-lg">
      <button
        type="button"
        onClick={onClose}
        aria-label="Stäng"
        className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-xl leading-none text-muted hover:bg-paper hover:text-ink"
      >
        ×
      </button>

      <h2 className="pr-8 text-lg font-semibold">{truck.name}</h2>

      {truck.cuisine_type && (
        <p className="text-sm text-muted">{truck.cuisine_type}</p>
      )}

      {/* Plan #13: a NULL label leaves the line out. */}
      {entry.label && <p className="mt-2 text-sm font-medium">{entry.label}</p>}

      <p className="mt-2 text-sm">
        {/* Open: a saffron dot and semibold text (open decision 5, #566). */}
        {marker.status === "open" ? (
          <span className="font-semibold">
            <span aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 rounded-full bg-saffron align-middle" />
            {statusText(marker)}
          </span>
        ) : (
          <span className="font-medium">{statusText(marker)}</span>
        )}
        {" · "}
        {hoursText(entry, now)}
      </p>

      <p className="mt-1 text-xs text-muted">{freshnessText(entry.updated_at, now)}</p>

      {/* Both links open in a new tab with `noopener noreferrer`: `noreferrer` sends no
          `Referer`, so Google and Instagram get not even the site's origin (the plan's #19).
          They wrap onto two lines where the popup's width can't hold both. "Vägbeskrivning" is
          named for its truck, as in the list (`MapTruckList`). */}
      <p className="mt-1 flex flex-wrap gap-x-4 text-sm">
        <a
          href={directionsUrl(entry.latitude, entry.longitude)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Vägbeskrivning till ${truck.name}`}
          className={POPUP_LINK}
        >
          Vägbeskrivning
        </a>
        {handle && (
          <a href={`https://instagram.com/${handle}`} target="_blank" rel="noopener noreferrer" className={POPUP_LINK}>
            @{handle}
          </a>
        )}
      </p>
    </div>
  );
}
