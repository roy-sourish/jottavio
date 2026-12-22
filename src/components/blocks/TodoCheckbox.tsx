import type { Block } from "../../types";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { updateBlock } from "../../store/pageSlice";
import { selectCanEdit } from "../../store/uiSlice";

export default function TodoCheckbox({ block }: { block: Block }) {
  const dispatch = useAppDispatch();
  const canEdit = useAppSelector(selectCanEdit);

  return (
    // The label makes the area around the small box clickable too
    <label className="flex h-9 w-7 shrink-0 items-center">
      <input
        type="checkbox"
        aria-label={`Done: ${block.content || "empty to-do"}`}
        checked={block.properties?.checked ?? false}
        disabled={!canEdit}
        onChange={(e) =>
          dispatch(
            updateBlock({
              id: block.id,
              // updateBlock replaces all properties, so keep the others
              properties: { ...block.properties, checked: e.target.checked },
            }),
          )
        }
        className="size-[17px] accent-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      />
    </label>
  );
}
