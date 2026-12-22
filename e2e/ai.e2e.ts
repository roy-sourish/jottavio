import { expect, test, type Page } from "@playwright/test";
import { MAX_PROMPT_LENGTH } from "../shared/prompt.ts";
import type { BlockIntent } from "../shared/types.ts";
import { blocksIn, expectBlocks, moveCaretTo, openEmptyNote } from "./note.ts";

type Reply = { status: number; body: { blocks: BlockIntent[] } | { error: string } };

/**
 * Answers /api/generate in place of our server, so no test calls Gemini. The
 * app waits until the returned function is called.
 */
async function holdReply(page: Page, reply: Reply): Promise<() => void> {
  let send = () => {};
  const asked = new Promise<void>((resolve) => (send = resolve));
  await page.route("**/api/generate", async (route) => {
    await asked;
    await route.fulfill({ status: reply.status, json: reply.body });
  });
  return send;
}

/** Collects every request that carries data or goes to another site. */
function watchSentData(page: Page): { to: string; data: unknown }[] {
  const sent: { to: string; data: unknown }[] = [];
  page.on("request", (request) => {
    const { origin, pathname } = new URL(request.url());
    const isOurs = origin === new URL(page.url()).origin;
    if (isOurs && request.method() === "GET") return;
    sent.push({
      to: isOurs ? pathname : request.url(),
      data: request.postDataJSON(),
    });
  });
  return sent;
}

test("an /ai reply lands below the block that asked", async ({ page }) => {
  const sendReply = await holdReply(page, {
    status: 200,
    body: {
      blocks: [
        { type: "heading_1", content: "Cats" },
        { type: "todo", content: "Buy food", properties: { checked: false } },
      ],
    },
  });
  await openEmptyNote(page);
  await page.keyboard.type("Before");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.keyboard.type("After");
  await blocksIn(page).nth(1).click();

  await page.keyboard.type("/ai cats");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Generating notes…")).toBeAttached();
  sendReply();

  await expectBlocks(page, [
    ["paragraph", "Before"],
    ["paragraph", ""],
    ["heading_1", "Cats"],
    ["todo [ ]", "Buy food"],
    ["paragraph", "After"],
  ]);
  await expect(page.getByText("Generating notes…")).not.toBeAttached();
});

// The promise in the README: notes stay in the browser. M10 broke it for text
// after the prompt, which was sent too and then lost.
test("only the prompt leaves the browser", async ({ page }) => {
  const sendReply = await holdReply(page, {
    status: 200,
    body: { blocks: [{ type: "paragraph", content: "Meow" }] },
  });
  await openEmptyNote(page);
  const sent = watchSentData(page);
  await page.keyboard.type("Secret diary");
  await page.keyboard.press("Enter");
  await page.keyboard.type("/ai cats my own note");
  await moveCaretTo(page, "/ai cats".length);

  await page.keyboard.press("Enter");
  sendReply();

  await expectBlocks(page, [
    ["paragraph", "Secret diary"],
    ["paragraph", "my own note"],
    ["paragraph", "Meow"],
  ]);
  expect(sent).toEqual([
    { to: "/api/generate", data: { prompt: "cats", provider: "gemini" } },
  ]);
});

// M1: the prompt was gone, and undo couldn't bring it back.
test("a failed /ai request says why and gives the prompt back", async ({
  page,
}) => {
  const sendReply = await holdReply(page, {
    status: 429,
    body: { error: "The AI has reached its usage limit." },
  });
  await openEmptyNote(page);
  await page.keyboard.type("/ai cats");

  await page.keyboard.press("Enter");
  await expectBlocks(page, [["paragraph", ""]]);
  sendReply();

  await expect(page.getByRole("alert")).toContainText("usage limit");
  await expectBlocks(page, [["paragraph", "/ai cats"]]);
  // The caret is back at the end of it, ready to try again
  await page.keyboard.type(" and dogs");
  await expectBlocks(page, [["paragraph", "/ai cats and dogs"]]);
});

// C1: a long note pasted after /ai by mistake must not leave the browser.
test("a prompt that is too long is never sent, and comes back", async ({
  page,
}) => {
  await openEmptyNote(page);
  const sent = watchSentData(page);
  const command = `/ai ${"x".repeat(MAX_PROMPT_LENGTH + 1)}`;
  await page.keyboard.type("/ai ");
  await page.keyboard.insertText(command.slice("/ai ".length));

  await page.keyboard.press("Enter");

  await expect(page.getByRole("alert")).toContainText("too long");
  await expectBlocks(page, [["paragraph", command]]);
  expect(sent).toEqual([]);
});
