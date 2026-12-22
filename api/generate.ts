import { generateBlocks } from "../server/AIService.js";
import { LLMError } from "../server/llm/LLMError.js";
import { getProvider } from "../server/llm/getProvider.js";
import { isPromptTooLong, PROMPT_TOO_LONG_MESSAGE } from "../shared/prompt.js";
import { isProviderName } from "../shared/providers.js";

/*-----------------------------------------------------
@NOTE: Later when the Request schema becomes large we 
       can switch to Zod for runtime and compile time
       schema validation.
-------------------------------------------------------*/

// Fixed messages for the user. The real error can contain provider details, so
// it only goes to the server log.
function describeFailure(error: unknown): { status: number; message: string } {
  const kind = error instanceof LLMError ? error.kind : null;
  switch (kind) {
    case "rate-limited":
      return {
        status: 429,
        message: "The AI has reached its usage limit. Please try again later.",
      };
    case "timeout":
      return {
        status: 504,
        message: "The AI took too long to answer. Please try again.",
      };
    default:
      return { status: 502, message: "Failed to generate blocks" };
  }
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (body === null || typeof body !== "object") {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  // Get "prompt" out of request body
  const prompt = (body as Record<string, unknown>).prompt;
  if (typeof prompt !== "string" || prompt.trim().length === 0) {
    return Response.json({ error: "prompt is required" }, { status: 400 });
  }
  if (isPromptTooLong(prompt)) {
    return Response.json({ error: PROMPT_TOO_LONG_MESSAGE }, { status: 400 });
  }

  // Get "AI-provider" out of request body
  const providerName = (body as Record<string, unknown>).provider;
  if (!isProviderName(providerName)) {
    return Response.json({ error: "Unknown provider" }, { status: 400 });
  }

  try {
    const provider = getProvider(providerName);
    const blocks = await generateBlocks(prompt, provider);

    return Response.json({ blocks });
  } catch (error) {
    console.error("generate failed:", error);
    const { status, message } = describeFailure(error);
    return Response.json({ error: message }, { status });
  }
}
