import type { Block, BlockType } from "../types";

/** What Enter (without Shift) does in a text block. */
export type EnterAction =
  | "split" // cut the text at the caret and start a new block
  | "to-paragraph" // turn this block into a paragraph
  | "newline" // a line break inside this block
  | "exit"; // leave this block whole and start a paragraph below

/** `withMod` is Ctrl, or Cmd on a Mac. */
export const getEnterAction = (
  { type, content }: Pick<Block, "type" | "content">,
  withMod: boolean,
): EnterAction => {
  // Enter stays inside code, so leaving it needs a key of its own
  if (type === "code") return withMod ? "exit" : "newline";
  // Otherwise every Enter adds one more to-do, with no way out of the list
  if (type === "todo" && content === "") return "to-paragraph";
  return "split";
};

/** A list goes on with the next item. After anything else comes plain text. */
export const typeAfterSplit = (type: BlockType): BlockType =>
  type === "todo" ? "todo" : "paragraph";
