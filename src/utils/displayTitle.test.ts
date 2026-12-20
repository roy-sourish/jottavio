import { describe, expect, it } from "vitest";
import { displayTitle } from "./displayTitle";

describe("displayTitle", () => {
  it.each([
    // must change
    ["", "Untitled"],
    ["   ", "Untitled"],
    ["\u00a0", "Untitled"], // a non-breaking space is invisible too
    // must NOT change
    ["Groceries", "Groceries"],
    ["  Groceries ", "  Groceries "],
    ["0", "0"],
  ])("%j → %j", (title, expected) => {
    expect(displayTitle(title)).toBe(expected);
  });
});
