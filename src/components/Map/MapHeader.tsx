import Link from "next/link";
import VamLogo from "@/components/VamLogo";
import { ABOUT_PATH, PRIVACY_PATH } from "@/lib/paths";

// `/karta`'s header, a slim bar above the map (open decision 4, the owner's answer on #567;
// its look is revisited once the toggle and the list are in, the owner's call, also on #567):
// Väm's logo and name, as in `PublicShell`'s header but no link, and links to `/om` and
// `/integritet`, "Om" and "Integritet" (the owner's wording). It sits outside `MapClient`'s
// `map-light`, so it follows dark mode as `/om` does (open decision 5, #566). Rendered by
// `MapClient`, never by `karta/page.tsx`, whose gate removal returns it to `<MapClient />`
// alone (`CLAUDE.md`, "The soft-launch gate"). #569's "Karta / Lista" toggle goes between the
// name and the links.
export default function MapHeader() {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-paper px-4 text-ink">
      <p className="inline-flex items-center gap-2 font-semibold">
        <VamLogo size={32} />
        Var är maten
      </p>
      <nav className="flex items-center gap-2 text-sm">
        <Link href={ABOUT_PATH} className="underline decoration-saffron decoration-2 underline-offset-4">
          Om
        </Link>
        <span aria-hidden="true" className="text-muted">
          ·
        </span>
        <Link href={PRIVACY_PATH} className="underline decoration-saffron decoration-2 underline-offset-4">
          Integritet
        </Link>
      </nav>
    </header>
  );
}
