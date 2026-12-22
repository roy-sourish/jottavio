import { expect, test } from "@playwright/test";
import {
  blocksIn,
  changeType,
  expectBlocks,
  moveCaretTo,
  openEmptyNote,
  type ExpectedBlock,
} from "./note.ts";

// The browser used to hide extra spaces after a reload, and the next edit then
// saved the text without them.
test("double and trailing spaces survive a reload and an edit", async ({
  page,
}) => {
  await openEmptyNote(page);
  await page.keyboard.type("one  two  ");
  await expectBlocks(page, [["paragraph", "one  two  "]]);

  await page.reload();
  await blocksIn(page).click();
  await page.keyboard.press("End");
  await page.keyboard.type("three");
  await expectBlocks(page, [["paragraph", "one  two  three"]]);

  await page.reload();
  await expectBlocks(page, [["paragraph", "one  two  three"]]);
});

// M6: Chrome leaves an invisible <br> behind, which kept the placeholder hidden.
test("clearing a block shows the placeholder, and undo still works", async ({
  page,
}) => {
  const placeholder = /Type something/;
  const block = blocksIn(page);
  await openEmptyNote(page);
  await expect(block).toHaveCSS("content", placeholder, { pseudo: "before" });
  await page.keyboard.type("draft");
  await expect(block).not.toHaveCSS("content", placeholder, {
    pseudo: "before",
  });

  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  await expect(block).toHaveCSS("content", placeholder, { pseudo: "before" });

  await page.keyboard.press("ControlOrMeta+Z");
  await expectBlocks(page, [["paragraph", "draft"]]);
  await page.keyboard.press("ControlOrMeta+Shift+Z");
  await expectBlocks(page, [["paragraph", ""]]);
});

// The "!" is typed after Enter, so it also shows where the caret went.
const SPLITS: { where: string; caret: number; result: ExpectedBlock[] }[] = [
  {
    where: "at the start",
    caret: 0,
    result: [
      ["todo [ ]", ""],
      ["todo [x]", "!buy milk"],
    ],
  },
  {
    where: "in the middle",
    caret: 4,
    result: [
      ["todo [x]", "buy "],
      ["todo [ ]", "!milk"],
    ],
  },
  {
    where: "at the end",
    caret: 8,
    result: [
      ["todo [x]", "buy milk"],
      ["todo [ ]", "!"],
    ],
  },
];

for (const { where, caret, result } of SPLITS) {
  test(`Enter ${where} of a done to-do starts another one`, async ({ page }) => {
    await openEmptyNote(page);
    await changeType(page, "todo");
    await page.keyboard.type("buy milk");
    await page.getByRole("checkbox").check();
    await blocksIn(page).click();
    await moveCaretTo(page, caret);

    await page.keyboard.press("Enter");
    await page.keyboard.type("!");

    await expectBlocks(page, result);
  });
}

test("Enter on an empty to-do leaves the list", async ({ page }) => {
  await openEmptyNote(page);
  await changeType(page, "todo");
  await page.keyboard.type("buy milk");

  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Later");

  await expectBlocks(page, [
    ["todo [ ]", "buy milk"],
    ["paragraph", "Later"],
  ]);
});

test("Enter in code adds a line, and Ctrl+Enter leaves the block", async ({
  page,
}) => {
  await openEmptyNote(page);
  await changeType(page, "code");
  await page.keyboard.type("one");
  await page.keyboard.press("Enter");
  await page.keyboard.type("two");
  await expectBlocks(page, [["code", "one\ntwo"]]);

  // From the middle: the code must stay whole
  await moveCaretTo(page, 1);
  await page.keyboard.press("ControlOrMeta+Enter");
  await page.keyboard.type("Notes");

  await expectBlocks(page, [
    ["code", "one\ntwo"],
    ["paragraph", "Notes"],
  ]);
});

// Code must never be sent to the AI by accident.
test("/ai in code is just text and sends nothing", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/api/**", (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  await openEmptyNote(page);
  await changeType(page, "code");

  await page.keyboard.type("/ai cats");
  await page.keyboard.press("Enter");
  await page.keyboard.type("meow");

  await expectBlocks(page, [["code", "/ai cats\nmeow"]]);
  expect(requests).toEqual([]);
});
