import { freshnessText, hoursText, instagramHandle, statusText, type MarkerEntry } from "@/lib/live";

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
      {/* A held key's repeats are ignored: the popup takes focus here as it opens, and a
          button clicks on Enter's key-down, so a row's Enter held in the list (`MapTruckList`)
          repeated onto this button and closed the popup it had just opened. */}
      <button
        type="button"
        onClick={onClose}
        onKeyDown={(event) => {
          if (event.repeat) event.preventDefault();
        }}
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

      {handle && (
        <a
          href={`https://instagram.com/${handle}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-block text-sm underline decoration-saffron decoration-2 underline-offset-4"
        >
          @{handle}
        </a>
      )}
    </div>
  );
}
