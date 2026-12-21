import { useEffect, useRef, type ReactNode } from "react";
import { filterCommands } from "../services/SlashParser";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import type { BlockType } from "../types";
import { SLASH_MENU_ID, slashOptionId } from "../utils/slashMenuIds";
import {
  closeSlashMenu,
  requestSlashConfirm,
  setSlashSelectedIndex,
} from "../store/uiSlice";

const SYMBOLS: Record<BlockType, ReactNode> = {
  paragraph: "¶",
  heading_1: "H1",
  heading_2: "H2",
  heading_3: "H3",
  todo: (
    <span className="inline-block size-[13px] rounded-[3px] border-[1.5px] border-current align-[-1px]" />
  ),
  quote: "“",
  code: "{ }",
  divider: "—",
};

export default function SlashMenu() {
  const dispatch = useAppDispatch();

  const isOpen = useAppSelector((state) => state.ui.slashMenuOpen);
  const position = useAppSelector((state) => state.ui.slashMenuPosition);
  const selectedIndex = useAppSelector((state) => state.ui.slashSelectedIndex);
  const query = useAppSelector((state) => state.ui.slashMenuQuery);
  const commands = filterCommands(query);

  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        dispatch(closeSlashMenu());
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, dispatch]);

  // Keep the highlighted item visible when the list is too tall and scrolls.
  // Not scrollIntoView: that could scroll the page as well.
  useEffect(() => {
    const menu = menuRef.current;
    const item = menu?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!menu || !item) return;

    const itemBottom = item.offsetTop + item.offsetHeight;
    if (item.offsetTop < menu.scrollTop) {
      menu.scrollTop = item.offsetTop;
    } else if (itemBottom > menu.scrollTop + menu.clientHeight) {
      menu.scrollTop = itemBottom - menu.clientHeight;
    }
  }, [selectedIndex]);

  if (!isOpen || !position) {
    return null;
  }

  return (
    <div
      ref={menuRef}
      id={SLASH_MENU_ID}
      style={{
        top: position.top,
        left: position.left,
        maxHeight: position.maxHeight,
      }}
      className={`menu-enter absolute z-20 w-72 overflow-y-auto rounded-[10px] border border-line bg-raised p-1.5 shadow-raised ${
        position.above ? "origin-bottom-left -translate-y-full" : "origin-top-left"
      }`}
      aria-label="Block type commands"
      role="listbox"
    >
      {commands.length === 0 ? (
        <p className="px-3 py-2.5 text-[15px] text-ink-muted">No results</p>
      ) : (
        <ul role="presentation">
          {commands.map((command, index) => (
            <li
              key={command.id}
              id={slashOptionId(command.id)}
              // Not onMouseEnter: it also fires when the list moves under a resting
              // mouse, which would steal the highlight while the user is typing.
              onMouseMove={() => {
                if (index !== selectedIndex) {
                  dispatch(setSlashSelectedIndex(index));
                }
              }}
              onClick={() => dispatch(requestSlashConfirm(command))}
              // Row height and padding set MENU_HEIGHT in utils/menuPlacement.ts
              className={`flex h-[42px] cursor-pointer items-center gap-3 rounded-md pl-2 pr-3 ${
                index === selectedIndex ? "bg-accent-soft" : ""
              }`}
              role="option"
              aria-selected={index === selectedIndex}
            >
              <span
                aria-hidden="true"
                className={`w-8 text-center font-serif font-semibold ${
                  index === selectedIndex ? "text-accent" : "text-ink-muted"
                }`}
              >
                {SYMBOLS[command.blockType]}
              </span>
              <span className="flex-1 text-[15px] font-medium">
                {command.label}
              </span>
              <span
                aria-hidden="true"
                className="font-mono text-[13px] text-ink-muted"
              >
                /{command.shortcut}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
