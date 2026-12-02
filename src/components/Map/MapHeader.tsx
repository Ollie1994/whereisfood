import Link from "next/link";
import VamLogo from "@/components/VamLogo";
import { ABOUT_PATH, PRIVACY_PATH } from "@/lib/paths";

// `/karta`'s header, a slim bar above the map (open decision 4, the owner's answer on #567;
// its look is revisited once the toggle and the list are in, the owner's call, also on #567):
// Väm's logo and name, as in `PublicShell`'s header but no link, and links to `/om` and
// `/integritet`, "Om" and "Integritet" (the owner's wording). It sits outside `MapClient`'s
// `map-light`, so it follows dark mode as `/om` does (open decision 5, #566). Rendered by
// `MapClient` and by `/karta`'s error page (`karta/error.tsx`), never by `karta/page.tsx`, whose
// gate removal returns it to `<MapClient />` alone (`CLAUDE.md`, "The soft-launch gate").
// #569's "Karta / Lista" toggle goes between the name and the links; the error page has no
// map or list for it to switch, which #569 handles (its issue).
//
// The name is the page's `h1` (an open popup adds the truck's name as an `h2`). The logo inside
// it is labelled "Väm", so the heading's name is "Väm Var är maten", as `PublicShell`'s link's
// is. Each link is at least 44 by 44 px (`min-h-11 min-w-11`), inside the bar's 56 px, so a tap
// beside or above the word still lands on it.
const LINK =
  "inline-flex min-h-11 min-w-11 items-center justify-center px-1 underline decoration-saffron decoration-2 underline-offset-4";

export default function MapHeader() {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-paper px-4 text-ink">
      <h1 className="inline-flex items-center gap-2 font-semibold">
        <VamLogo size={32} />
        Var är maten
      </h1>
      <nav className="flex items-center gap-1 text-sm">
        <Link href={ABOUT_PATH} className={LINK}>
          Om
        </Link>
        <span aria-hidden="true" className="text-muted">
          ·
        </span>
        <Link href={PRIVACY_PATH} className={LINK}>
          Integritet
        </Link>
      </nav>
    </header>
  );
}
