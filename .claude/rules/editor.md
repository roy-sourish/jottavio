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
EditorCanvas → PageTitle, PageActions, DragDropProvider → SortableBlock ×n → Block → TextBlock | DividerBlock
             → AILoadingIndicator, SlashMenu (absolute, inside the scrolling column, rendered once)
```

- `Block.tsx` is a type router with a `never` exhaustiveness check. `paragraph`, `heading_1-3`, `quote`, `todo` and `code` all render through **one `TextBlock`**. `divider` renders through `DividerBlock`. `todo` has no checkbox yet and `code` ignores `language` (planned for Phase 9: `TodoBlock`, `CodeBlock`).
- Every block is wrapped in `SortableBlock`. New block types inherit dragging; never put drag code in block components.
- `createBlock(type, content?, properties?)` stamps `defaultPropertiesFor(type)` (todo → `{checked:false}`, code → `{language:"plaintext"}`).

## contentEditable rules

- **The DOM owns the text while typing; Redux is a shadow copy** via `onInput`. Set `innerText` once on mount and never re-render text into the DOM (that moves the caret).
- **When code changes a block's text (not typing), write it to both the DOM and Redux.** With Redux only, the screen keeps the old text and the next keystroke saves it back. A component updates only its *own* DOM text.
- Normalise in `handleInput`: an empty block reads `"\n"`, so map it to `""`; browsers turn trailing spaces into `\u00a0`, so map those to `" "`.
- When a block becomes empty, `handleInput` removes the `<br>` Chrome leaves behind; otherwise `:empty` fails and the placeholder stays hidden. This is the one safe DOM write while typing (no text, so no caret to move). It is skipped during IME composition.
- **Blocks render with `whitespace-pre-wrap`. Don't remove it.** Without it the browser collapses double and trailing spaces, `innerText` gets shorter than the saved content, and the next edit saves the loss.
- `getCaretOffset(el)` (`utils/caret.ts`) gives the caret as an index into `block.content`. It relies on `pre-wrap`, and counts `<br>` as one character (`Range.toString()` skips it).
- `getBoundingClientRect()` on an empty selection returns zeros. Fall back to the element's rect (slash-menu positioning).
- Focus handoff goes through `editor.focusedBlockId` + `useBlockFocus` (focus, place the caret, clear). `setFocusedBlockId` puts the caret at the end, `focusBlockAt({id, caretOffset})` at a given character. Call `useBlockFocus` after the effect that sets the initial text.
- **Blocks are `plaintext-only`. Don't change it to `true`.** `content` is a plain string, so formatting from a paste, a drop or Ctrl+B would be shown but never saved. Its elements also make `innerText` add newlines that `getCaretOffset` can't see, which breaks the slash menu. Needs Firefox 136+. A read-only tab (`other-tab`) gets `false`.
- **Paste:** the browser handles it, and a multi-line paste stays in **one block** (splitting into blocks waits for the V2 Markdown import). `handlePaste` steps in only when the text ends in a newline, which Chrome would turn into an extra `<div>`. It uses `normalizePastedText` + `escapeHtml` (`utils/pasteText.ts`).
- To insert text from code, use `execCommand("insertHTML")` with **escaped** text: it keeps undo working. `insertText` splits lines into `<div>`s, even in `plaintext-only`.

## Keyboard

- **Keys during IME composition are ignored** (`isComposing`, or `keyCode === 229` for Safari). Keep that check first in `handleKeyDown`, and add it to any new text block.
- **Enter** (no Shift): split at the caret. The text after it moves to a new **paragraph** (whatever this block's type), and selected text is dropped. At the start of the text, an empty paragraph goes *above* instead, so this block keeps its type. If the text before the caret is `/ai <query>` and AI isn't loading, it triggers generation instead, and the text after the caret stays in the block.
- **Backspace** on an empty block (unless it's the only block): delete it, then focus the block above, or the one below if there's none (`getFocusAfterDelete` in `utils/blockFocus.ts`).
- **Backspace at the start of a block with text:** join it with the block above (`mergeWithPrevious`). The *lower* block survives and takes the upper one's text, type and properties, because its component can then update its own DOM. An empty block above is just removed; a divider above is selected.
- Ctrl+Z doesn't reverse a split or merge: the browser's undo only covers edits inside one block.
- **Arrow keys** don't move between blocks yet: the caret stops at the block's edge (planned for V2, see the backlog).
- **On a selected divider:** Backspace/Delete removes it, Enter adds a paragraph below. If it's the only block it becomes an empty paragraph, so a page always has somewhere to type. A held key (`e.repeat`) doesn't delete it, so clearing text by holding Backspace stops there.
- **Every block type must be able to take focus** (call `useBlockFocus`). Focus handed to a block that can't is lost.

## Slash menu contract (locked)

- A typed `/` opens it at the start of a block or after whitespace (including a soft line break), never mid-word. What follows the caret doesn't matter.
- The query is the text between the `/` and the caret. It's stored as `ui.slashMenuQuery` because Redux can't see the caret.
- Opening, tracking and closing happen in `handleInput`, not `keydown`: keydown runs before the character is inserted.
- Space closes it, text stays. Escape closes it, text stays. Backspace past `/` closes it. Click outside closes it, text stays. Tab closes it, text stays. Enter on "No results" closes it and then acts as a normal Enter.
- **Opening, creating or deleting a page closes it,** in the `ui` slice, so no way of switching pages can forget it. This also drops a waiting `slashConfirmRequest`, which would otherwise run later on the old page (L1).
- `placeMenu` (`utils/menuPlacement.ts`) picks the side when the menu opens: below if it all fits, otherwise the roomier side, with a scrolling list if neither fits. Its size constants must match the real menu (`w-72`, all commands), so update them when adding a command.
- Its position is relative to `[data-editor-column]`, so it scrolls with the text. Don't make it `fixed` again.
- **Only Confirm** (Enter/click) cleans up the content. It removes exactly `/query`, and nothing if that text isn't where expected. Then it **transforms** the block if it's empty, or keeps the text and **inserts** a block below. This is decided at confirm time, not stored.
- A new query resets the highlight to the first item (in the `setSlashQuery` reducer).
- Items highlight on `onMouseMove`, not `onMouseEnter`: browsers fire enter when the list moves under a resting mouse.
- Typing a space closes the menu, which is why `/ai topic` reaches the plain Enter handler.
- The rules live in `SlashParser.ts` as pure functions: `shouldOpenSlashMenu`, `readSlashQuery` (`null` = session over), `removeSlashCommand`, `filterCommands(query)` (matches labels and aliases), `parseSlashInput(content)` → `{query, isAIPrompt}`, and `splitAIPrompt(content, caret)` → `{command, query, rest}` for `/ai` (`null` = not an AI command).
- The menu's click-outside listener uses `mousedown`. dnd-kit's `preventDefault` on `pointerdown` suppresses it, so drags close the menu via `onDragStart` instead.

## Layout

- `sidebarCollapsed` is the only sidebar state. From `md` (768px) the sidebar sits beside the editor; below it, it slides over the editor and closes on picking a page, tapping outside or Escape.
- `main.tsx` sets it before the first render and again whenever the window crosses the breakpoint. `utils/wideScreen.ts` must match Tailwind's `md:`.
- The column's left padding must keep room for the drag handle, which sits 32px left of the text.
- Show page titles with `displayTitle()`. A blank title is valid data: never save the "Untitled" fallback over it.

## Styling gotchas

- Two Tailwind utilities setting the same property resolve by **stylesheet order**, not `className` order. Choose between class sets in JS.
- Tailwind's `disabled:` variant needs the real HTML `disabled` attribute.
- Assets in `public/` are served from the root path (`/orange-cat.png`).

## Accessibility

- Focus stays in the block while the slash menu is open. The block points at the menu with `aria-controls` and at the highlighted item with `aria-activedescendant`; both sides build the ids from `utils/slashMenuIds.ts`.
- The AI loading state is announced by a `role="status"` line in `EditorCanvas` that is **always rendered**: a status region that appears with its text already in it is often not read out. The cat itself is `aria-hidden`, because its phrase changes every 2 seconds.
- `<main>` is `inert` while the sidebar covers it (small screens). That uses `useWideScreen()`, not `isWideScreen()`: widening the window with the sidebar open doesn't change `sidebarCollapsed`, so without a subscription the editor would stay frozen.
- New animations need a `prefers-reduced-motion` rule in `index.css`.
