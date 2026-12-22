import { expect, type Locator, type Page } from "@playwright/test";
import type { Page as Note } from "../src/types/index.ts";
import { savedNotes } from "./savedNotes.ts";

/** A block as [kind, text]. The kind of a to-do includes its tick: "todo [x]". */
export type ExpectedBlock = [kind: string, text: string];

/**
 * The text of every block, in order. Not by role: blocks have no accessible name
 * yet, and the language picker of a code block is a combobox too.
 */
export const blocksIn = (page: Page): Locator =>
  page.getByRole("main").locator("[data-block-id]");

/** Opens the app on its first, empty note, with the caret in it. */
export async function openEmptyNote(page: Page): Promise<void> {
  await page.goto("/");
  await blocksIn(page).click();
}

/** Turns the empty block with the caret into another type. */
export async function changeType(page: Page, shortcut: string): Promise<void> {
  await page.keyboard.type(`/${shortcut}`);
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox")).toBeHidden();
}

/** Puts the caret `offset` characters into the line it is on. */
export async function moveCaretTo(page: Page, offset: number): Promise<void> {
  await page.keyboard.press("Home");
  for (let i = 0; i < offset; i++) await page.keyboard.press("ArrowRight");
}

/**
 * The note has exactly these blocks, on disk and on the screen. Both, because the
 * browser holds the text while someone types and the app keeps a copy: a bug can
 * change one of them and not the other.
 */
export async function expectBlocks(
  page: Page,
  expected: ExpectedBlock[],
): Promise<void> {
  await expect.poll(() => savedBlocks(page)).toEqual(expected);
  // Not toHaveText(): that ignores extra spaces
  await expect
    .poll(() => blocksIn(page).allInnerTexts())
    .toEqual(expected.map(([, text]) => text));
}

/** The blocks of the first saved note, or [] if nothing is saved yet. */
async function savedBlocks(page: Page): Promise<ExpectedBlock[]> {
  const [notes] = JSON.parse(await savedNotes(page)) as Note[][];
  return (notes?.[0]?.blocks ?? []).map(({ type, content, properties }) => [
    type === "todo" ? `todo [${properties?.checked ? "x" : " "}]` : type,
    content,
  ]);
}
