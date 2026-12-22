import type { Block } from "../../types";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { updateBlock } from "../../store/pageSlice";
import { selectCanEdit } from "../../store/uiSlice";
import { languageOptions } from "../../utils/codeLanguages";

export default function CodeLanguage({ block }: { block: Block }) {
  const dispatch = useAppDispatch();
  const canEdit = useAppSelector(selectCanEdit);
  const language = block.properties?.language ?? "plaintext";

  return (
    <select
      aria-label="Code language"
      value={language}
      disabled={!canEdit}
      onChange={(e) =>
        dispatch(
          updateBlock({
            id: block.id,
            // updateBlock replaces all properties, so keep the others
            properties: { ...block.properties, language: e.target.value },
          }),
        )
      }
      className="absolute left-3.5 top-1.5 h-7 max-w-[calc(100%-1.75rem)] rounded-md bg-tint px-0.5 text-[13px] text-ink-muted transition-colors enabled:cursor-pointer enabled:hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
    >
      {languageOptions(language).map(({ value, label }) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}
