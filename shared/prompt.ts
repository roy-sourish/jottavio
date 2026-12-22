/**
 * The longest /ai prompt we accept. A topic needs a sentence or two, so anything
 * longer is a pasted note or someone spending our Gemini quota with a script.
 */
export const MAX_PROMPT_LENGTH = 2_000;

/**
 * The server's check is the real guard: a script can skip the browser's. The
 * browser checks too, so that a long note pasted after /ai never gets sent.
 */
export const isPromptTooLong = (prompt: string): boolean =>
  prompt.length > MAX_PROMPT_LENGTH;

export const PROMPT_TOO_LONG_MESSAGE = `That prompt is too long for the AI. The limit is ${MAX_PROMPT_LENGTH} characters.`;
