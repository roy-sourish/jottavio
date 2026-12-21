import { describe, expect, it } from "vitest";
import { parsePreference, resolveTheme } from "./theme";

describe("resolveTheme", () => {
  it.each([
    // preference, OS is dark, theme
    ["system", true, "dark"],
    ["system", false, "light"],
    // An explicit choice wins over the OS
    ["light", true, "light"],
    ["light", false, "light"],
    ["dark", true, "dark"],
    ["dark", false, "dark"],
  ] as const)("%s, OS dark: %s -> %s", (preference, systemIsDark, theme) => {
    expect(resolveTheme(preference, systemIsDark)).toBe(theme);
  });
});

describe("parsePreference", () => {
  it.each(["system", "light", "dark"])("keeps %s", (saved) => {
    expect(parsePreference(saved)).toBe(saved);
  });

  it.each([null, undefined, "", "Dark", "sepia", 1, {}])(
    "treats %j as system",
    (saved) => {
      expect(parsePreference(saved)).toBe("system");
    },
  );
});
