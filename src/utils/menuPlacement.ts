// The menu's full size (w-72, all commands listed). Fixed rather than measured,
// so the menu doesn't jump to the other side as typing shortens the list.
const MENU_WIDTH = 288;
const MENU_HEIGHT = 428;

const GAP = 4; // between the text line and the menu
const MARGIN = 8; // between the menu and the edge of the visible area

export interface MenuPlacement {
  above: boolean; // true: `top` is where the menu ENDS, not where it starts
  top: number;
  left: number;
  maxHeight: number; // the list scrolls if neither side has room for all of it
}

/**
 * Where to open the menu for a "/" at `line`, inside the visible `area`.
 * Below the line if the whole menu fits there, otherwise on the roomier side.
 */
export function placeMenu(
  line: { top: number; bottom: number; left: number },
  area: { top: number; bottom: number; left: number; right: number },
): MenuPlacement {
  const roomBelow = area.bottom - MARGIN - (line.bottom + GAP);
  const roomAbove = line.top - GAP - (area.top + MARGIN);
  const above = roomBelow < MENU_HEIGHT && roomAbove > roomBelow;

  const furthestRight = area.right - MARGIN - MENU_WIDTH;

  return {
    above,
    top: above ? line.top - GAP : line.bottom + GAP,
    left: Math.max(area.left + MARGIN, Math.min(line.left, furthestRight)),
    maxHeight: Math.min(MENU_HEIGHT, above ? roomAbove : roomBelow),
  };
}
