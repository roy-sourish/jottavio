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
              ├── <button ref={handleRef}> ⠿   ← the ONLY drag activator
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

The action is intent-shaped, so the reducer doesn't depend on the drag library. The trade-off: keyboard move up/down (Phase 9) has no `overId`, so the component must look up the neighbour's id.

## Gotchas and limits

- Type the handler with `DragEndEvent` (`import type`). An untyped `event` is implicit `any` and fails the build.
- `useSortable({ disabled })` doesn't set the HTML `disabled` attribute; set it on the button yourself.
- **Accepted limitations:**
  - The caret is lost after a pointer drop. Text is kept.
  - No `DragOverlay`: a second `TextBlock` with the same id means two `contentEditable`s. If you need a preview, use a static snapshot.
- Pre-1.0: `^0.5.0` admits patches only, and the lockfile pins the version. All drag code is in these two files.
- Re-renders during a drag are acceptable at about 50 blocks. `React.memo` comes in Phase 9 if long pages feel slow.
