import type { ComponentType } from "react";
import { useThemePreference } from "../hooks/useThemePreference";
import {
  setThemePreference,
  THEME_PREFERENCES,
  type ThemePreference,
} from "../utils/theme";
import { MoonIcon, SunIcon, SystemIcon } from "./Icons";

const OPTIONS: Record<
  ThemePreference,
  { label: string; Icon: ComponentType }
> = {
  system: { label: "System theme", Icon: SystemIcon },
  light: { label: "Light theme", Icon: SunIcon },
  dark: { label: "Dark theme", Icon: MoonIcon },
};

// Real radio buttons, hidden behind the icons: "pick one of three" is what they
// mean, and arrow keys and screen reader support come with them.
export default function ThemeToggle() {
  const preference = useThemePreference();

  return (
    <fieldset className="flex w-max gap-0.5 rounded-[10px] bg-desk-hover p-[3px]">
      <legend className="sr-only">Theme</legend>
      {THEME_PREFERENCES.map((option) => {
        const { label, Icon } = OPTIONS[option];
        return (
          <label
            key={option}
            title={label}
            className="relative flex h-[34px] w-10 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition-colors hover:text-ink has-checked:bg-sheet has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name="theme"
              className="sr-only"
              aria-label={label}
              checked={option === preference}
              onChange={() => setThemePreference(option)}
            />
            <Icon />
          </label>
        );
      })}
    </fieldset>
  );
}
