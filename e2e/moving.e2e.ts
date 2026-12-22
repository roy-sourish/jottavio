import { expect, test, type Locator, type Page } from "@playwright/test";
import { blocksIn, expectBlocks, moveCaretTo, openEmptyNote } from "./note.ts";

const handlesIn = (page: Page): Locator =>
  page.getByRole("button", { name: "Drag to reorder block" });

/** Three paragraphs, with the caret after the first two letters of one of them. */
async function writeThree(page: Page, caretIn: number): Promise<void> {
  await openEmptyNote(page);
  await page.keyboard.type("First");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Second");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Third");
  await blocksIn(page).nth(caretIn).click();
  await moveCaretTo(page, 2);
}

/** The order on the screen only: it changes during a drag, before any save. */
async function expectOnScreen(page: Page, texts: string[]): Promise<void> {
  // The drag library keeps the block's place open with an empty copy of it
  const real = blocksIn(page).and(
    page.locator(":not([data-dnd-placeholder] *)"),
  );
  await expect.poll(() => real.allInnerTexts()).toEqual(texts);
}

/** Drags the first block to the end with the mouse, and doesn't let go yet. */
async function dragFirstToEnd(page: Page): Promise<void> {
  const handle = await handlesIn(page).first().boundingBox();
  const last = await blocksIn(page).last().boundingBox();
  if (!handle || !last) throw new Error("There is nothing to drag");

  const x = handle.x + handle.width / 2;
  await page.mouse.move(x, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, last.y + last.height / 2, { steps: 10 });
  await expectOnScreen(page, ["Second", "Third", "First"]);
}

test("dragging a block with the mouse moves it and gives the caret back", async ({
  page,
}) => {
  await writeThree(page, 0);

  await dragFirstToEnd(page);
  await page.mouse.up();
  // The caret comes back once the library has finished its animation
  await expect(blocksIn(page).last()).toBeFocused();
  await page.keyboard.type("!");

  const moved: [string, string][] = [
    ["paragraph", "Second"],
    ["paragraph", "Third"],
    ["paragraph", "Fi!rst"],
  ];
  await expectBlocks(page, moved);
  await page.reload();
  await expectBlocks(page, moved);
});

test("Escape during a drag puts everything back", async ({ page }) => {
  await writeThree(page, 0);

  await dragFirstToEnd(page);
  await page.keyboard.press("Escape");
  await expectOnScreen(page, ["First", "Second", "Third"]);
  await page.mouse.up();
  await expect(blocksIn(page).first()).toBeFocused();
  // Typing also saves the note, with whatever order the app believes in
  await page.keyboard.type("!");

  await expectBlocks(page, [
    ["paragraph", "Fi!rst"],
    ["paragraph", "Second"],
    ["paragraph", "Third"],
  ]);
});

test("a block can be dragged with the keyboard alone", async ({ page }) => {
  await writeThree(page, 0);

  await page.keyboard.press("Shift+Tab");
  await expect(handlesIn(page).first()).toBeFocused();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await expectOnScreen(page, ["Second", "First", "Third"]);
  await page.keyboard.press("ArrowDown");
  await expectOnScreen(page, ["Second", "Third", "First"]);
  await page.keyboard.press("Space");

  const moved: [string, string][] = [
    ["paragraph", "Second"],
    ["paragraph", "Third"],
    ["paragraph", "First"],
  ];
  await expectBlocks(page, moved);
  // Still on the handle, ready for the next move
  await expect(handlesIn(page).last()).toBeFocused();
  await page.reload();
  await expectBlocks(page, moved);
});

test("Alt+Up and Alt+Down move a block, keep the caret and stop at the ends", async ({
  page,
}) => {
  await writeThree(page, 1);

  await page.keyboard.press("Alt+ArrowUp");
  await page.keyboard.press("Alt+ArrowUp"); // already the first one
  await page.keyboard.type("!");
  await expectBlocks(page, [
    ["paragraph", "Se!cond"],
    ["paragraph", "First"],
    ["paragraph", "Third"],
  ]);

  await page.keyboard.press("Alt+ArrowDown");
  await page.keyboard.press("Alt+ArrowDown");
  await page.keyboard.press("Alt+ArrowDown"); // already the last one
  await page.keyboard.type("?");
  await expectBlocks(page, [
    ["paragraph", "First"],
    ["paragraph", "Third"],
    ["paragraph", "Se!?cond"],
  ]);
});

// Alt+Down, because with Alt+Up giving the caret back already scrolls the page.
test("the page scrolls along with a block moved by Alt+Down", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 400 });
  await openEmptyNote(page);
  await page.keyboard.type("Moving");
  for (let i = 0; i < 20; i++) await page.keyboard.press("Enter");
  await blocksIn(page).first().click();
  await expect(blocksIn(page).last()).not.toBeInViewport();

  for (let i = 0; i < 20; i++) await page.keyboard.press("Alt+ArrowDown");

  await expect(blocksIn(page).last()).toHaveText("Moving");
  await expect(blocksIn(page).last()).toBeInViewport({ ratio: 1 });
});
