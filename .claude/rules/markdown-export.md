---
paths:
  - "src/services/markdown/**"
  - "src/utils/filename.ts"
  - "src/utils/download.ts"
  - "src/components/PageActions.tsx"
---

# Markdown export (and the planned import)

`PageActions` (click) → `exportToMarkdown(page)` (pure) → `downloadTextFile(toSafeFilename(title), md)` or `navigator.clipboard.writeText(md)`.

| File | Role | Tested |
|---|---|---|
| `markdown/escape.ts` | `escapeLine` / `unescapeLine`, exact inverses | unit |
| `markdown/ExportService.ts` | `blockToMarkdown` (null = skip) / `exportToMarkdown` | unit |
| `markdown/frontMatter.ts` | `serializeFrontMatter({title, icon})` (values via `JSON.stringify`) | unit |
| `utils/filename.ts` | `toSafeFilename` → Windows-safe name + `.md` | unit |
| `utils/download.ts` · `PageActions.tsx` | Blob → object URL → `<a download>` · buttons + toasts | manual |

## Output rules

- Front matter (`title`, `icon`), then blocks separated by **one blank line**; the file ends with exactly one `\n`.

| Block | Output |
|---|---|
| paragraph | each line escaped |
| heading | `#`/`##`/`###`; newlines become spaces |
| quote | `> ` on every line, `>` on empty lines |
| todo | `- [ ]`/`- [x]`; continuation lines indented 2 spaces |
| code | fence plus language, content verbatim. Fence length is `max(3, longest backtick run + 1)`; `plaintext` gets a bare fence |
| divider | `---` |

- **Escape only block syntax at the start of a line** (`# x`, `> x`, `- x`, `1. x`, a fence, `---`). Never touch `#hashtag`, `-5 degrees`, `1.5 kg` or `**bold**`. There's no inline formatting, so inline text is never escaped.
- **Headings don't use `escapeLine`.** They escape only a trailing `#` run after a space (Markdown drops it as a closing sequence).
- `unescapeLine` removes a backslash only if re-escaping reproduces the line. A line that already starts with `\` gets one more on export.
- **Lossy by design:**
  - Empty blocks are skipped. `- [ ]` with no text isn't a task.
  - Newlines inside a heading are lost.
  - Leading spaces are lost.
  - A blank line inside one paragraph is lost.
  - `id`, `createdAt` and `aiGenerated` are not exported.

## Decisions

- Export reads Redux (always current), not IndexedDB.
- Markdown is built in the click handler, not during render.
- No server involved.
- Page actions sit next to the title.
- Adding a `BlockType` breaks the build in `blockToMarkdown` until handled.

## Gotchas

- `---` directly under text makes a setext heading, which is why blocks are separated by a blank line.
- Over-escaping is a bug too: every rule needs "must NOT change" test rows.
- Verify behaviour against a real parser (`marked`). The original heading spec was wrong.
- `"😀".length === 2`: cap filenames with `Array.from(name)`.
- Windows forbids `<>:"/\|?*`, strips trailing dots and reserves `CON PRN AUX NUL COM1-9 LPT1-9`.
- Revoke the object URL after a delay, not immediately.
- The clipboard needs a secure context and an `await` inside `try`.

## V2: Markdown import (designed, not built)

1. Strip the BOM, normalise `\r\n`, split off front matter.
2. Tokenise with `marked`'s **lexer only** (no HTML renderer; lazy `import()`).
3. Map tokens to `BlockIntent[]`. h4–h6 clamp to `heading_3`. Task items become `todo`. Tables, HTML and images become a raw-text paragraph **plus a warning**.
4. **Degrade and warn, never reject.** A user can't "retry" a file.
5. Mint blocks with `createBlock()` in a thunk; a pure `importPage` reducer adds the page.
6. Safety net: round-trip tests `parse(export(page)) ≈ page` and `export(parse(export(p))) === export(p)`.

Out of scope for now: bulk zip export and PDF/HTML export.
