---
paths:
  - "src/components/EditorCanvas.tsx"
  - "src/components/SortableBlock.tsx"
---

# Drag and drop (`@dnd-kit/react` 0.5, pre-1.0)

```
EditorCanvas
  └── DragDropProvider   onDragStart → closeSlashMenu()   onDragEnd → moveBlock
        └── SortableBlock   useSortable({ id, index, disabled: aiLoadingHere || !canEdit })
              ├── <button ref={handleRef}>     ← the ONLY drag activator
              └── Block → TextBlock / <hr>     ← knows nothing about dragging
```

- **Handle-only dragging,** so drags never fight `contentEditable` text selection. The keyboard sensor only activates on the focused handle (Space inside a block can't start a drag).
- `key={block.id}` sits on `SortableBlock`, the outermost mapped element.

## Drop → Redux

`OptimisticSortingPlugin` (on by default) **reorders real DOM nodes during the drag**; Redux hears nothing until `onDragEnd`. So you **must dispatch on every successful drop**, or the screen, Redux and IndexedDB disagree (and a reload "fixes" it, which hides the bug).

```ts
if (event.canceled) return;                          // Escape
if (!isSortable(source)) return;                     // type guard for index fields
if (initialIndex === index) return;                  // dropped where it started
const activeId = String(source.id);
if (blocks[initialIndex]?.id !== activeId) return;   // store and library must agree
const overId = blocks[index]?.id;                    // read from the PRE-move order
dispatch(moveBlock({ activeId, overId }));
```

The action is intent-shaped, so the reducer doesn't depend on the drag library. Alt+Up/Down uses the same action; it has no `overId`, so `getMoveTarget` looks up the neighbour's id.

## Gotchas and limits

- Type the handler with `DragEndEvent` (`import type`). An untyped `event` is implicit `any` and fails the build.
- **The caret:** pressing the handle takes focus before the drag starts, so `EditorCanvas` reads the caret on `pointerdown` and restores it when `manager.dragOperation.status.idle`. `onDragEnd` is too early, and `isDropping` is skipped for a cancelled drag with reduced motion. A keyboard drag keeps focus on the handle: the library also puts it back there itself, so no test notices if our check for it breaks.
- On touch, a drag starts after holding the handle for 250 ms (the library's default), so a swipe still scrolls.
- `useSortable({ disabled })` doesn't set the HTML `disabled` attribute; set it on the button yourself.
- **Accepted limitations:**
  - No `DragOverlay`: a second `TextBlock` with the same id means two `contentEditable`s. If you need a preview, use a static snapshot.
- Pre-1.0: `^0.5.0` admits patches only, and the lockfile pins the version. All drag code is in these two files.
- Re-renders during a drag are acceptable at about 50 blocks. `SortableBlock` is memoised.
