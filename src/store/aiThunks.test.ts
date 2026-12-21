import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BlockIntent, Page } from "../types";
import { generateBlocks } from "../services/AIClient";
import { generateAIBlocks } from "./aiThunks";
import editorReducer from "./editorSlice";
import pageReducer, { deletePage, hydrate, setActivePage } from "./pageSlice";
import uiReducer from "./uiSlice";

// Replace the network call: each test decides when "the server" replies.
vi.mock("../services/AIClient", () => ({ generateBlocks: vi.fn() }));

const makePage = (id: string): Page => ({
  id,
  title: id,
  icon: "📄",
  blocks: ["1", "2"].map((n) => ({
    id: `${id}${n}`,
    type: "paragraph" as const,
    content: `${id}${n}`,
    createdAt: 0,
  })),
  createdAt: 0,
  updatedAt: 0,
});

// The real store/index.ts pulls in the persistence middleware, which needs a
// browser (document, IndexedDB). These tests only need the reducers.
function setup() {
  const store = configureStore({
    reducer: combineReducers({
      pages: pageReducer,
      editor: editorReducer,
      ui: uiReducer,
    }),
  });
  store.dispatch(
    hydrate({ list: [makePage("A"), makePage("B")], activePageId: "A" }),
  );

  const page = (id: string) =>
    store.getState().pages.list.find((p) => p.id === id);
  const contents = (id: string) => page(id)?.blocks.map((b) => b.content);
  const generate = () =>
    store.dispatch(
      generateAIBlocks({
        prompt: "cats",
        provider: "gemini",
        pageId: "A",
        afterId: "A1",
      }),
    );

  return { store, page, contents, generate };
}

describe("generateAIBlocks", () => {
  let reply: (intents: BlockIntent[]) => void;
  let fail: (error: Error) => void;

  beforeEach(() => {
    vi.mocked(generateBlocks).mockReset();
    vi.mocked(generateBlocks).mockReturnValue(
      new Promise((resolve, reject) => {
        reply = resolve;
        fail = reject;
      }),
    );
  });

  const NOT_LOADING = { aiPageId: null, aiAfterId: null };
  const AI_REPLY: BlockIntent[] = [
    { type: "heading_1", content: "ai-1" },
    { type: "paragraph", content: "ai-2" },
  ];

  it("inserts the blocks, in order, right after the trigger block", async () => {
    const { store, contents, generate } = setup();

    const request = generate();
    expect(store.getState().ui).toMatchObject({
      aiPageId: "A",
      aiAfterId: "A1",
    });
    reply(AI_REPLY);
    await request.unwrap();

    expect(contents("A")).toEqual(["A1", "ai-1", "ai-2", "A2"]);
    expect(store.getState().ui).toMatchObject(NOT_LOADING);
  });

  it("keeps the block's properties and marks it as AI-made", async () => {
    const { page, generate } = setup();
    const request = generate();
    reply([
      { type: "code", content: "a", properties: { language: "python" } },
      { type: "code", content: "b" },
      { type: "todo", content: "c" },
      { type: "divider", content: "" },
    ]);
    await request.unwrap();

    expect(page("A")?.blocks.slice(1, 5).map((b) => b.properties)).toEqual([
      { language: "python", aiGenerated: true },
      { language: "plaintext", aiGenerated: true }, // the default survives
      { checked: false, aiGenerated: true },
      undefined, // dividers have no properties
    ]);
  });

  it("H1: targets the page that asked, not the page now open", async () => {
    const { store, page, contents, generate } = setup();
    const pageBBefore = page("B");

    const request = generate();
    store.dispatch(setActivePage("B"));
    expect(store.getState().ui.aiPageId).toBe("A"); // L9: still A's request
    reply(AI_REPLY);
    await request.unwrap();

    expect(contents("A")).toEqual(["A1", "ai-1", "ai-2", "A2"]);
    expect(page("B")).toBe(pageBBefore); // same reference = untouched
    expect(store.getState().pages.activePageId).toBe("B"); // user isn't pulled back
  });

  it("H1: rejects and changes nothing if that page was deleted", async () => {
    const { store, page, generate } = setup();
    const pageBBefore = page("B");

    const request = generate();
    store.dispatch(deletePage("A"));
    reply(AI_REPLY);

    await expect(request.unwrap()).rejects.toMatchObject({
      message: "The page was deleted before the AI finished",
    });
    expect(page("B")).toBe(pageBBefore);
    expect(store.getState().ui).toMatchObject(NOT_LOADING);
  });

  it("passes a request failure on and stops loading", async () => {
    const { store, contents, generate } = setup();

    const request = generate();
    fail(new Error("Failed to generate blocks"));

    await expect(request.unwrap()).rejects.toMatchObject({
      message: "Failed to generate blocks",
    });
    expect(contents("A")).toEqual(["A1", "A2"]);
    expect(store.getState().ui).toMatchObject(NOT_LOADING);
  });
});
