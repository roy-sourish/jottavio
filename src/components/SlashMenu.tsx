import { useEffect, useRef } from "react";
import { filterCommands } from "../services/SlashParser";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { SLASH_MENU_ID, slashOptionId } from "../utils/slashMenuIds";
import {
  closeSlashMenu,
  requestSlashConfirm,
  setSlashSelectedIndex,
} from "../store/uiSlice";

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
      className={`absolute z-20 w-72 bg-white border border-gray-200 rounded-lg shadow-xl overflow-y-auto ${
        position.above ? "-translate-y-full" : ""
      }`}
      aria-label="Block type commands"
      role="listbox"
    >
      {commands.length === 0 ? (
        <p className="px-4 py-3 text-sm text-gray-400">No results</p>
      ) : (
        <ul role="presentation" className="py-1">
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
              className={`flex flex-col px-3 py-2 cursor-pointer ${
                index === selectedIndex ? "bg-blue-50" : "hover:bg-gray-50"
              }`}
              role="option"
              aria-selected={index === selectedIndex}
            >
              <span className="text-sm font-medium text-gray-900">
                {command.label}
              </span>
              <span className="text-xs text-gray-500">
                {command.description}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
