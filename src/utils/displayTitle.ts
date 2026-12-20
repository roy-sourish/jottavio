/**
 * The title to show for a page. A blank title is valid data (the user may have
 * cleared it to type a new one), so it's only replaced on screen, never saved.
 */
export const displayTitle = (title: string): string =>
  title.trim() === "" ? "Untitled" : title;
