import { describe, expect, it } from "vitest";
import { placeMenu } from "./menuPlacement";

const desktop = { top: 50, bottom: 900, left: 256, right: 1700 };
const phone = { top: 50, bottom: 667, left: 0, right: 375 };

const lineAt = (top: number, left = 700) => ({ top, bottom: top + 24, left });

describe("placeMenu", () => {
  it.each([
    ["near the top: below", lineAt(100), desktop, false, 128, 428],
    ["just enough room below", lineAt(436), desktop, false, 464, 428],
    ["a pixel short, but still the roomier side", lineAt(437), desktop, false, 465, 427],
    ["near the bottom: above", lineAt(820), desktop, true, 816, 428],
    // Neither side fits the whole menu: take the bigger one and let it scroll
    ["phone, upper half", lineAt(300, 60), phone, false, 328, 331],
    ["phone, lower half", lineAt(400, 60), phone, true, 396, 338],
  ])("%s", (_name, line, area, above, top, maxHeight) => {
    expect(placeMenu(line, area)).toMatchObject({ above, top, maxHeight });
  });

  it.each([
    ["stays at the slash when it fits", 60, 60],
    ["moves left at the right edge", 300, 79],
    ["never starts outside the left edge", -20, 8],
  ])("%s", (_name, left, expected) => {
    expect(placeMenu(lineAt(100, left), phone).left).toBe(expected);
  });
});
