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
App → StorageBanner, sidebar button, Logo + Sidebar (PageListItem ×n) + ThemeToggle, EditorCanvas
EditorCanvas → PageTitle, PageActions, DragDropProvider → SortableBlock ×n → Block → TextBlock | DividerBlock
             → AILoadingIndicator (below the block that asked), SlashMenu (absolute, inside the sheet, rendered once)
```

- `Block.tsx` is a type router with a `never` exhaustiveness check. `paragraph`, `heading_1-3`, `quote`, `todo` and `code` all render through **one `TextBlock`**. `divider` renders through `DividerBlock`. `TextBlock` draws `TodoCheckbox` or `CodeLanguage` beside the text. **Don't split it into a component per type:** a block changes type while the caret is in it, and React would replace the element holding the caret.
- Every block is wrapped in `SortableBlock`. New block types inherit dragging; never put drag code in block components.
- The space around each block type and its drag handle's position live together in `LAYOUT` in `SortableBlock.tsx`. Text styles go in `TYPE_CLASSNAMES` in `TextBlock.tsx`; a margin there would push the text away from its handle.
- `updateBlock({ properties })` replaces all of them, so spread the old ones (`{ ...block.properties, checked }`) or `aiGenerated` is lost.
- `SortableBlock` is memoised: typing must re-render one block, not the page. Give it only ids, primitives and store objects; an inline function or object as a prop undoes it.
- `createBlock(type, content?, properties?)` stamps `defaultPropertiesFor(type)` (todo → `{checked:false}`, code → `{language:"plaintext"}`).

## contentEditable rules

- **The DOM owns the text while typing; Redux is a shadow copy** via `onInput`. Set `innerText` once on mount and never re-render text into the DOM (that moves the caret).
- **When code changes a block's text (not typing), write it to both the DOM and Redux.** With Redux only, the screen keeps the old text and the next keystroke saves it back. A component updates only its *own* DOM text.
- Normalise in `handleInput`: an empty block reads `"\n"`, so map it to `""`; browsers turn trailing spaces into `\u00a0`, so map those to `" "`.
- When a block becomes empty, `handleInput` removes the `<br>` Chrome leaves behind; otherwise `:empty` fails and the placeholder stays hidden. This is the one safe DOM write while typing (no text, so no caret to move). It is skipped during IME composition.
- **Blocks render with `whitespace-pre-wrap`. Don't remove it.** Without it the browser collapses double and trailing spaces, `innerText` gets shorter than the saved content, and the next edit saves the loss. (Chromium already forces it on `plaintext-only` elements, so removing the class shows no harm there, but a read-only tab still needs it.)
- `getCaretOffset(el)` (`utils/caret.ts`) gives the caret as an index into `block.content`. It relies on `pre-wrap`, and counts `<br>` as one character (`Range.toString()` skips it).
- `getBoundingClientRect()` on an empty selection returns zeros. Fall back to the element's rect (slash-menu positioning).
- Focus handoff goes through `editor.focusedBlockId` + `useBlockFocus` (focus, place the caret, clear). `setFocusedBlockId` puts the caret at the end, `focusBlockAt({id, caretOffset})` at a given character. Call `useBlockFocus` after the effect that sets the initial text.
- **Blocks are `plaintext-only`. Don't change it to `true`.** `content` is a plain string, so formatting from a paste, a drop or Ctrl+B would be shown but never saved. Its elements also make `innerText` add newlines that `getCaretOffset` can't see, which breaks the slash menu. Needs Firefox 136+. A read-only tab (`other-tab`) gets `false`.
- **Paste:** the browser handles it, and a multi-line paste stays in **one block** (splitting into blocks waits for the V2 Markdown import). `handlePaste` steps in only when the text ends in a newline, which Chrome would turn into an extra `<div>`. It uses `normalizePastedText` + `escapeHtml` (`utils/pasteText.ts`).
- To insert text from code, use `execCommand("insertHTML")` with **escaped** text: it keeps undo working. `insertText` splits lines into `<div>`s, even in `plaintext-only`.

## Keyboard

- **Keys during IME composition are ignored** (`isComposing`, or `keyCode === 229` for Safari). Keep that check first in `handleKeyDown`, and add it to any new text block.
- **Enter** (no Shift): split at the caret. The text after it moves to a new block, and selected text is dropped. The new block is a **paragraph**, except after a to-do, which starts another to-do (always unchecked). At the start of the text, an empty one goes *above* instead, so this block keeps its type and its tick. The rules are in `utils/enterKey.ts`. If the text before the caret is `/ai <query>` and AI isn't loading, it triggers generation instead, and the text after the caret stays in the block.
- **Enter on an empty to-do** turns it into a paragraph: the way out of the list.
- **Enter in code** adds a line break. It's left to the browser (no `preventDefault`), so undo works. **Ctrl/Cmd+Enter** leaves the code whole and adds a paragraph below: without it, there's no way out when code is the last block. `/ai` never runs in code.
- **Backspace** on an empty block (unless it's the only block): delete it, then focus the block above, or the one below if there's none (`getFocusAfterDelete` in `utils/blockFocus.ts`).
- **Backspace at the start of a block with text:** join it with the block above (`mergeWithPrevious`). The *lower* block survives and takes the upper one's text, type and properties, because its component can then update its own DOM. An empty block above is just removed; a divider above is selected.
- Ctrl+Z doesn't reverse a split or merge: the browser's undo only covers edits inside one block.
- **Alt+Up/Down** moves the block, whatever its type (`SortableBlock`, `utils/blockMove.ts`). It skips keys the slash menu already used (`defaultPrevented`) and `<select>`, where Alt+Down opens the list, and it is off whenever dragging is.
- **Arrow keys** don't move between blocks yet: the caret stops at the block's edge (planned for V2, see the backlog).
- **On a selected divider:** Backspace/Delete removes it, Enter adds a paragraph below. If it's the only block it becomes an empty paragraph, so a page always has somewhere to type. A held key (`e.repeat`) doesn't delete it, so clearing text by holding Backspace stops there.
- **Every block type must be able to take focus** (call `useBlockFocus`). Focus handed to a block that can't is lost.

## Slash menu contract (locked)

- A typed `/` opens it at the start of a block or after whitespace (including a soft line break), never mid-word. What follows the caret doesn't matter. **In code it opens only when `/` is the only text**; otherwise Enter after `cd /` would run a command and delete the `/`.
- The query is the text between the `/` and the caret. It's stored as `ui.slashMenuQuery` because Redux can't see the caret.
- Opening, tracking and closing happen in `handleInput`, not `keydown`: keydown runs before the character is inserted.
- Space closes it, text stays. Escape closes it, text stays. Backspace past `/` closes it. Click outside closes it, text stays. Tab closes it, text stays. Enter on "No results" closes it and then acts as a normal Enter.
- **Opening, creating or deleting a page closes it,** in the `ui` slice, so no way of switching pages can forget it. This also drops a waiting `slashConfirmRequest`, which would otherwise run later on the old page (L1).
- `placeMenu` (`utils/menuPlacement.ts`) picks the side when the menu opens: below if it all fits, otherwise the roomier side, with a scrolling list if neither fits. Its size constants must match the real menu (`w-72`, 42px per command), so update them when adding a command. Each command shows a `shortcut`; a test checks that typing it highlights that command.
- Its position is relative to `[data-editor-column]`, so it scrolls with the text. Don't make it `fixed` again.
- **Only Confirm** (Enter/click) cleans up the content. It removes exactly `/query`, and nothing if that text isn't where expected. Then it **transforms** the block if it's empty, or keeps the text and **inserts** a block below. This is decided at confirm time, not stored.
- A new query resets the highlight to the first item (in the `setSlashQuery` reducer).
- Items highlight on `onMouseMove`, not `onMouseEnter`: browsers fire enter when the list moves under a resting mouse.
- Typing a space closes the menu, which is why `/ai topic` reaches the plain Enter handler.
- The rules live in `SlashParser.ts` as pure functions: `shouldOpenSlashMenu`, `readSlashQuery` (`null` = session over), `removeSlashCommand`, `filterCommands(query)` (matches labels and aliases), `parseSlashInput(content)` → `{query, isAIPrompt}`, and `splitAIPrompt(content, caret)` → `{command, query, rest}` for `/ai` (`null` = not an AI command).
- The menu's click-outside listener uses `mousedown`. dnd-kit's `preventDefault` on `pointerdown` suppresses it, so drags close the menu via `onDragStart` instead.

## Layout

- The note is a sheet of paper on a desk, with no header bar. From `md` the open page in the list is a paper tab that touches the sheet; on phones the sheet fills the screen.
- **`[data-editor-column]` is the sheet, and must stay a direct child of the scrolling div.** The slash menu measures against both. Don't give the sheet `overflow: hidden`: it would cut off the menu.
- The sidebar button stays mounted outside both `<aside>` and `<main>`: Escape gives it focus, and either of those can be `inert`.
- `--desk-inset` (`App.tsx`) centres the page list, sheet and page actions on wide windows. Copy and Export sit on the desk beside the sheet from `xl`, and are icons in its corner below that.
- `sidebarCollapsed` is the only sidebar state. From `md` (768px) the sidebar sits beside the editor; below it, it slides over the editor and closes on picking a page, tapping outside or Escape.
- `main.tsx` sets it before the first render and again whenever the window crosses the breakpoint. `utils/wideScreen.ts` must match Tailwind's `md:`.
- The sheet's left padding must keep room for the drag handle, which sits 32px left of the text, beside the margin line.
- Drag handles appear on hover, and always show where there is no hover (`[@media(hover:none)]`).
- `PageTitle` is a textarea sized by a hidden copy in the same grid cell; both need the same classes (`TITLE`). A title never contains a line break.
- "Opening your notes…" lives in `index.html`, inside `#root`, and React replaces it.
- Show page titles with `displayTitle()`. A blank title is valid data: never save the "Untitled" fallback over it.

## Colours, fonts and theme

- **Use role names (`bg-sheet`, `text-ink`, `border-line`), never `gray-*`, hex values or `dark:` pairs.** `index.css` gives each role a value per theme, so components don't know which theme is on. A new colour needs a value in both themes and at least 4.5:1 contrast for text.
- Fonts are self-hosted (`@fontsource-variable/*`): Literata for titles, Figtree for text, JetBrains Mono for code. Don't load fonts from Google: it would contact a third party on every visit.
- The theme preference (`system`, `light`, `dark`) lives in `localStorage`, not Redux or IndexedDB: it belongs to the device, and it must be read before the first paint.
- **The theme rule exists twice:** in `utils/theme.ts` and in the inline script in `index.html`, which runs before any module loads and stops dark mode flashing white. Change both together.
- The J exists twice too: `Logo.tsx` and `public/favicon.svg`, which can't read our colours.
- `preview.png`, `favicon.png` and `apple-touch-icon.png` in `public/` are drawn by `node scripts/make-images.mjs`, from `favicon.svg` and the colours in `index.css`. Run it by hand after changing either, and commit the images. It isn't part of the build, because each system draws text a little differently.
- The link preview tags are in `index.html`, with full `https://jottavio.vercel.app` addresses. A new domain means changing them there and in `pageHead.e2e.ts`.

## Motion

- **Never animate typing, the caret, Enter or the slash menu's highlight.** A delay there feels like lag.
- Speeds are `--motion-fast`, `--motion-medium` and `--motion-slow` in `index.css`. Reduced motion sets all three to `0s`, so anything built on them (including Tailwind's `transition-*`) is covered. An animation with its own duration needs its own `prefers-reduced-motion` rule.
- **The page list, its button and the sheet get their positions from one animated number, `--sidebar-open`.** Don't put transitions on the positions: some depend on the window's width and would lag behind a resize. This is also why the sheet is centred with padding, not `margin: auto`.
- The closed page list stays mounted so it can slide. `inert` keeps Tab out at once; `invisible` hides it when the slide ends.
- A page change only fades (`.page-enter`, replayed by its `key`). Moving the sheet would make the slash menu measure the wrong place.
- The menu animates `scale`, because `translate` already places it above the line.
- `applyTheme` crossfades the screen with a view transition. `paintTheme` works out the theme again when it runs, because the preference may have changed since. `ready` rejects when a newer switch cuts the fade short, so it is caught.
- Don't set Toastify's animations to `none`: it waits for them to end before removing a toast.

## Styling gotchas

- Two Tailwind utilities setting the same property resolve by **stylesheet order**, not `className` order. Choose between class sets in JS.
- Tailwind's `disabled:` variant needs the real HTML `disabled` attribute.
- Assets in `public/` are served from the root path (`/favicon.svg`).

## Accessibility

- Focus stays in the block while the slash menu is open. The block points at the menu with `aria-controls` and at the highlighted item with `aria-activedescendant`; both sides build the ids from `utils/slashMenuIds.ts`.
- The AI loading state is announced by a `role="status"` line in `EditorCanvas` that is **always rendered**: a status region that appears with its text already in it is often not read out. The loader itself is `aria-hidden`, because its phrase changes every 4 seconds.
- `<main>` is `inert` while the sidebar covers it (small screens). That uses `useWideScreen()`, not `isWideScreen()`: widening the window with the sidebar open doesn't change `sidebarCollapsed`, so without a subscription the editor would stay frozen.
- New animations must stop with `prefers-reduced-motion` (see Motion).
