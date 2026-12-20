/**
 * Clipboard text as a block should store it: "\n" line endings, and no newlines
 * at the end. Copying a whole line from a code editor includes its newline,
 * which Chrome turns into an extra <div> and two extra blank lines.
 */
export const normalizePastedText = (text: string): string =>
  text.replace(/\r\n?/g, "\n").replace(/\n+$/, "");

/** Escape text so that, parsed as HTML, it shows up as exactly the same text. */
export const escapeHtml = (text: string): string =>
  // "&" goes first, or it would escape the "&" of the entities added after it
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
