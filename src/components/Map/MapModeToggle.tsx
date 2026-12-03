import type { MapMode } from "@/hooks/useMapMode";

interface MapModeToggleProps {
  mode: MapMode;
  onShow: (mode: MapMode) => void;
}

const VIEWS: { mode: MapMode; label: string }[] = [
  { mode: "map", label: "Karta" },
  { mode: "list", label: "Lista" },
];

// The "Karta | Lista" pill, floating at the bottom centre over the map and the list (the
// owner's call on #569: the header bar has no room for it at 360 px). Two buttons, the shown
// view's pressed (`aria-pressed`) and saffron. `map-light`, as the zoom buttons are: it keeps
// the light tokens in dark mode (open decision 5, #566). Each button is at least 44 px tall
// (`min-h-11`), as the header's links are (#567). 3.5 rem up, and never under 56 px
// (`bottom-[max(3.5rem,56px)]`), keeps it above MapLibre's expanded attribution, which
// OpenStreetMap's licence needs readable: at `bottom-6` it covered it at 360 px (the owner's
// browser check, #569). maplibre-gl.css 6.11.2 puts that box 10 px up, 24 px tall on one line
// (`min-height: 20px`, 2 px padding), so 54 px on two, in px, while 3.5 rem is only 42 px at a
// 12 px root font (Chrome's "Small").
export default function MapModeToggle({ mode, onShow }: MapModeToggleProps) {
  return (
    <div className="map-light absolute bottom-[max(3.5rem,56px)] left-1/2 z-20 flex -translate-x-1/2 gap-1 rounded-full border border-line bg-card p-1 shadow-lg">
      {VIEWS.map((view) => {
        const pressed = view.mode === mode;
        return (
          <button
            key={view.mode}
            type="button"
            aria-pressed={pressed}
            onClick={() => onShow(view.mode)}
            className={`min-h-11 min-w-20 rounded-full px-4 text-sm font-semibold ${
              pressed ? "bg-saffron" : "hover:bg-paper"
            }`}
          >
            {view.label}
          </button>
        );
      })}
    </div>
  );
}
