import { generateBlocks } from "../services/AIClient";
import { createBlock } from "../services/BlockEngine";

import { insertAIBlocks } from "./pageSlice";
import type { ProviderName } from "../../shared/providers";
import { createAppAsyncThunk } from "./appThunk";

export const generateAIBlocks = createAppAsyncThunk(
  "ai/generateBlocks",
  async (
    args: {
      prompt: string;
      provider: ProviderName;
      // The page that asked. Passed in, not read from the store: by the time the
      // reply arrives the user may have opened another page (H1).
      pageId: string;
      afterId: string | null;
    },
    thunkAPI,
  ) => {
    const { prompt, provider, pageId, afterId } = args;

    // 1. Call the client -> BlockIntent[]
    const intents = await generateBlocks(prompt, provider);

    // The page may have been deleted while we waited. Throw, so the component
    // can tell the user, instead of dropping the blocks silently.
    const pageExists = thunkAPI
      .getState()
      .pages.list.some((p) => p.id === pageId);
    if (!pageExists) {
      throw new Error("The page was deleted before the AI finished");
    }

    // 2. mint real Blocks from intents
    // @NOTE: nanoid() and Date.now() are impure, so we prepare the full block
    //        here and dispatch.
    const blocks = intents.map((intent) =>
      createBlock(intent.type, intent.content, {
        ...intent.properties,
        aiGenerated: true,
      }),
    );

    // 3. dispatch the pure reducer with finished blocks
    thunkAPI.dispatch(insertAIBlocks({ pageId, blocks, afterId }));
  },
);
