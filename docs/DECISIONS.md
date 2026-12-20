# Decisions

Why each fix was made the way it was. About four lines per entry.

## H2: Blocks are plain text only

- **Problem:** The editor showed formatting (from a paste, a drop or Ctrl+B) that was gone after a reload. After a rich paste, `/` also stopped opening the slash menu.
- **Cause:** A block's `content` is a plain string, so the store can't hold formatting the screen can show. The pasted elements also added line breaks to `innerText` that `getCaretOffset()` doesn't count, so the text and the caret position disagreed.
- **Choice:** `contentEditable="plaintext-only"`. The browser refuses formatting from every route, so the screen can't show what we can't save. Cost: no inline bold, and it needs Firefox 136+.
- **Rejected:** An `onPaste` handler alone, because it misses drop and Ctrl+B. Saving the HTML, because rendering it back is an XSS risk, and the slash menu, `/ai` parsing and Markdown export all expect plain text.
