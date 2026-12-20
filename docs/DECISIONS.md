# Decisions

Why each fix was made the way it was. About four lines per entry.

## H2: Blocks are plain text only

- **Problem:** The editor showed formatting (from a paste, a drop or Ctrl+B) that was gone after a reload. After a rich paste, `/` also stopped opening the slash menu.
- **Cause:** A block's `content` is a plain string, so the store can't hold formatting the screen can show. The pasted elements also added line breaks to `innerText` that `getCaretOffset()` doesn't count, so the text and the caret position disagreed.
- **Choice:** `contentEditable="plaintext-only"`. The browser refuses formatting from every route, so the screen can't show what we can't save. Cost: no inline bold, and it needs Firefox 136+.
- **Rejected:** An `onPaste` handler alone, because it misses drop and Ctrl+B. Saving the HTML, because rendering it back is an XSS risk, and the slash menu, `/ai` parsing and Markdown export all expect plain text.

## H3 + L2: Every block can take focus

- **Problem:** Backspace in the empty block below a divider, or in an empty first block, made the caret vanish. Dividers couldn't be deleted, and a page with only a divider had nowhere to type.
- **Cause:** The code assumed there is always a block above and that it can take focus. The first block has none above, and a divider was a plain `<hr>` that couldn't hold focus or receive keys.
- **Choice:** Dividers hold focus and handle their own keys. Deleting a block focuses the one above, or the one below. The only divider on a page becomes a paragraph. Cost: removing a divider from the block below takes two presses.
- **Rejected:** Skipping over dividers, because they still couldn't be deleted. Having Backspace delete the divider above, because one at the end of a page has no block below it.
