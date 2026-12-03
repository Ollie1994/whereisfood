// Cancels a held key's repeated key-downs, and with them the button click a repeat would
// cause. `useMapLibre`'s `openPopup` listens with it on each
// popup, which takes focus on its "Stäng" button as it opens, so an Enter held on a list row
// (`MapTruckList`) doesn't repeat onto "Stäng" and close the popup it just opened (the owner's
// browser check, #569: held, the popup stays open).
export function cancelKeyRepeat(event: Pick<KeyboardEvent, "repeat" | "preventDefault">): void {
  if (event.repeat) event.preventDefault();
}
