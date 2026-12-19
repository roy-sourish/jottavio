---
paths:
  - "src/components/**"
  - "src/hooks/**"
  - "src/services/SlashParser.ts"
  - "src/services/BlockEngine.ts"
  - "src/services/PageEngine.ts"
  - "src/index.css"
---

# Editor: blocks, contentEditable, slash menu

## Components

```
App → Sidebar (PageListItem ×n) + EditorCanvas
EditorCanvas → PageTitle, PageActions, DragDropProvider → SortableBlock ×n → Block → TextBlock | <hr>
             → AILoadingIndicator, SlashMenu (fixed-position, rendered once)
```

- `Block.tsx` is a type router with a `never` exhaustiveness check. `paragraph`, `heading_1-3`, `quote`, `todo` and `code` all render through **one `TextBlock`**. `divider` is an `<hr>`. `todo` has no checkbox yet and `code` ignores `language` (planned for Phase 9: `TodoBlock`, `CodeBlock`).
- Every block is wrapped in `SortableBlock`. New block types inherit dragging; never put drag code in block components.
- `createBlock(type, content?, properties?)` stamps `defaultPropertiesFor(type)` (todo → `{checked:false}`, code → `{language:"plaintext"}`).

## contentEditable rules

- **The DOM owns the text while typing; Redux is a shadow copy** via `onInput`. Set `innerText` once on mount and never re-render text into the DOM (that moves the caret).
- Normalise in `handleInput`: an empty block reads `"\n"`, so map it to `""`; browsers turn trailing spaces into `\u00a0`, so map those to `" "`.
- `getBoundingClientRect()` on an empty selection returns zeros. Fall back to the element's rect (slash-menu positioning).
- Focus handoff goes through `editor.focusedBlockId` + `useBlockFocus` (focus, caret to end, clear).
- `contentEditable={canEdit}`: a read-only tab (`other-tab`) renders blocks non-editable.

## Keyboard

- **Enter** (no Shift): new paragraph after this block. If the content is `/ai <query>` and AI isn't loading, it triggers generation instead.
- **Backspace** on an empty block (unless it's the only block): delete it, focus the previous one.

## Slash menu contract (locked)

- `/` opens it on an empty block (**transform** mode) or after a space (**insert** mode).
- Space closes it, text stays. Escape closes it, text stays. Backspace past `/` closes it. Click outside closes it, text stays.
- **Only Confirm** (Enter/click) cleans up the content and transforms or inserts.
- Typing a space closes the menu, which is why `/ai topic` reaches the plain Enter handler.
- Parsing lives in `SlashParser.ts`: `parseSlashInput(content)` → `{query, isAIPrompt}`; `filterCommands(query)` matches labels and aliases.
- The menu's click-outside listener uses `mousedown`. dnd-kit's `preventDefault` on `pointerdown` suppresses it, so drags close the menu via `onDragStart` instead.

## Styling gotchas

- Two Tailwind utilities setting the same property resolve by **stylesheet order**, not `className` order. Choose between class sets in JS.
- Tailwind's `disabled:` variant needs the real HTML `disabled` attribute.
- Assets in `public/` are served from the root path (`/orange-cat.png`).

## Open defects here (see docs/BACKLOG.md)

| ID | Problem |
|---|---|
| H2 | No paste handler: rich HTML is shown but not saved. |
| H3 | Dividers can't be deleted; Backspace after one moves focus to nothing. |
| H5 | Layout breaks on mobile (`w-64` sidebar, `px-16`). |
| H6 | The slash menu assumes the caret is at the end of the block, so confirming a `/` typed earlier in the text can delete text. |
| M5 | Enter during IME composition creates a block (check `isComposing`). |
| M6 | The placeholder may vanish after type-then-delete (a leftover `<br>` defeats `:empty`). |
| M7 | An empty title gives a blank sidebar row. |
| M9 | `slashSelectedIndex` isn't reset as the query changes, so Enter can do nothing on a shortened list. |
| L1 | Slash menu edge cases: stays open after a keyboard page switch; Enter on "No results"; no viewport flip. |
| L2 | Backspace on the first block loses focus. |
| L8 | Enter mid-text adds an empty paragraph below instead of splitting the block (undecided: bug or intended). |
| L6 | Accessibility: no `aria-controls`/`aria-activedescendant` on the combobox; the AI loader has no `aria-live`; no reduced-motion handling; the title input has no label; the delete button is emoji-only. |
