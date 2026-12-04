import { useId } from "react";
import ExternalLink from "@/components/ExternalLink";
import { freshnessText, hoursText, instagramHandle, statusText, type MarkerEntry } from "@/lib/live";
import { directionsUrl } from "@/lib/truck-list";

// 32 px tall (`min-h-8`), above WCAG 2.5.8's 24 px, so a handle wrapped under
// "Vägbeskrivning" sits about 12 px below it (the owner's call on #585, from the browser check).
const POPUP_LINK = "flex min-h-8 items-center underline decoration-saffron decoration-2 underline-offset-4";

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
  const titleId = useId();

  // A non-modal dialog named by its heading, the truck's name, so a screen reader names it when
  // focus lands on "Stäng" as it opens (`useMapLibre`'s `openPopup`): Chrome's accessibility tree
  // shows `dialog "<name>" modal: false` (IS #574's browser check). Escape closes it (`useMapLibre`).
  return (
    <div role="dialog" aria-labelledby={titleId} className="relative w-64 rounded-lg border border-line bg-card p-4 text-ink shadow-lg">
      <button
        type="button"
        onClick={onClose}
        aria-label="Stäng"
        className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-xl leading-none text-muted hover:bg-paper hover:text-ink"
      >
        ×
      </button>

      <h2 id={titleId} className="pr-8 text-lg font-semibold">{truck.name}</h2>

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

      {/* `ExternalLink`s: a new tab, `noopener noreferrer` (no `Referer`, so Google and
          Instagram get not even the site's origin, the plan's #19), and a screen reader told of
          the new tab. They wrap onto two lines where the popup's width can't hold both.
          "Vägbeskrivning" is named for its truck in hidden text, as in the list. */}
      <p className="mt-1 flex flex-wrap gap-x-4 text-sm">
        <ExternalLink href={directionsUrl(entry.latitude, entry.longitude)} className={POPUP_LINK}>
          Vägbeskrivning<span className="sr-only"> till {truck.name}</span>
        </ExternalLink>
        {handle && (
          <ExternalLink href={`https://instagram.com/${handle}`} className={POPUP_LINK}>
            @{handle}
          </ExternalLink>
        )}
      </p>
    </div>
  );
}
