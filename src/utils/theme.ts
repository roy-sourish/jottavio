// The preference is what the user picked; the theme is what is on screen. Saving
// only the theme would lose "system", and the app would stop following the OS.
export const THEME_PREFERENCES = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type Theme = "light" | "dark";

// The script in index.html uses the same key and the same rule. It can't import
// this file, because it runs before any module loads. Change both together.
const STORAGE_KEY = "jottavio-theme";
const SYSTEM_DARK = "(prefers-color-scheme: dark)";

export function resolveTheme(
  preference: ThemePreference,
  systemIsDark: boolean,
): Theme {
  if (preference === "system") return systemIsDark ? "dark" : "light";
  return preference;
}

/** Saved values can be missing, outdated or edited by hand: those mean "system". */
export function parsePreference(saved: unknown): ThemePreference {
  return THEME_PREFERENCES.find((p) => p === saved) ?? "system";
}

// Storage access throws when the browser blocks it. The theme then still works,
// but only until the tab is closed.
function loadPreference(): ThemePreference {
  try {
    return parsePreference(localStorage.getItem(STORAGE_KEY));
  } catch {
    return "system";
  }
}

let preference: ThemePreference = "system";
const listeners = new Set<() => void>();

const currentTheme = (): Theme =>
  resolveTheme(preference, matchMedia(SYSTEM_DARK).matches);

// Works out the theme itself instead of being given one: a view transition calls
// it a moment later, and the preference may have changed again by then.
function paintTheme(): void {
  const theme = currentTheme();
  const root = document.documentElement;
  root.dataset.theme = theme;
  // Scrollbars and other parts the browser draws itself
  root.style.colorScheme = theme;
}

function applyTheme(): void {
  // At startup the script in index.html has already painted the right theme
  if (document.documentElement.dataset.theme === currentTheme()) return;

  // Crossfades the whole screen at once. Colour transitions on each element
  // would finish at different times. Older browsers just switch.
  if ("startViewTransition" in document) {
    // `ready` rejects when a newer switch cuts this fade short. The theme is
    // still painted, so there is nothing to handle.
    document.startViewTransition(paintTheme).ready.catch(() => undefined);
  } else {
    paintTheme();
  }
}

function changePreference(next: ThemePreference): void {
  preference = next;
  applyTheme();
  listeners.forEach((listener) => listener());
}

export const getThemePreference = (): ThemePreference => preference;

export function setThemePreference(next: ThemePreference): void {
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Blocked or full: see loadPreference
  }
  changePreference(next);
}

/** Calls back each time the preference changes. Returns unsubscribe. */
export function onThemePreferenceChange(callback: () => void): () => void {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

/** Call once, at startup. Follows the OS setting and other Jottavio tabs. */
export function startTheme(): void {
  changePreference(loadPreference());
  matchMedia(SYSTEM_DARK).addEventListener("change", applyTheme);
  // Fires only in the other tabs, not in the one that saved. A null key means
  // all of the site's storage was cleared.
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY || e.key === null) {
      changePreference(parsePreference(e.newValue));
    }
  });
}
