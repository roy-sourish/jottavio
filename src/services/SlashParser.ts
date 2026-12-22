import type { BlockType } from "../types";
import { splitText } from "../utils/blockText";

export interface SlashCommand {
  id: string;
  label: string;
  blockType: BlockType;
  aliases: string[];
  shortcut: string; // shown in the menu: typing it must highlight this command
}

export const SLASH_COMMANDS: SlashCommand[] = [
  {
    id: "paragraph",
    label: "Text",
    blockType: "paragraph",
    aliases: ["text", "paragraph", "p"],
    shortcut: "p",
  },
  {
    id: "heading_1",
    label: "Heading 1",
    blockType: "heading_1",
    aliases: ["heading", "h1", "h", "#"],
    shortcut: "h1",
  },
  {
    id: "heading_2",
    label: "Heading 2",
    blockType: "heading_2",
    aliases: ["heading", "h2", "h", "##"],
    shortcut: "h2",
  },
  {
    id: "heading_3",
    label: "Heading 3",
    blockType: "heading_3",
    aliases: ["heading", "h3", "h", "###"],
    shortcut: "h3",
  },
  {
    id: "todo",
    label: "Todo",
    blockType: "todo",
    aliases: ["todo", "list", "t", "checkbox", "check", "[", "]", "[]"],
    shortcut: "todo",
  },
  {
    id: "quote",
    label: "Quote",
    blockType: "quote",
    aliases: ["quote", "q", "blockquote", ">"],
    shortcut: "q",
  },
  {
    id: "code",
    label: "Code",
    blockType: "code",
    aliases: ["code", "c", "script", "codeblock", "snippet"],
    shortcut: "code",
  },
  {
    id: "divider",
    label: "Divider",
    blockType: "divider",
    aliases: ["divider", "hr", "line", "---", "separator"],
    shortcut: "hr",
  },
];

// Given the full block content, detect if a slash session is active
// Return null if content doesn't start with /
// Detects /ai prefix for Phase 6
export function parseSlashInput(
  content: string,
): { query: string; isAIPrompt: boolean } | null {
  // Case 1: doesn't start with / - not a slash session
  if (!content.startsWith("/")) return null;

  // Case 2: starts with "/ai " - AI prompt, Phase 6 will handle this
  if (content.startsWith("/ai ")) {
    return { query: content.slice(4), isAIPrompt: true };
  }

  // Case 3: everything else - strip the leading / and return the query
  return { query: content.slice(1), isAIPrompt: false };
}

/**
 * Read an /ai command when Enter is pressed at `caret`, or null if there isn't
 * one. Only the text before the caret is the prompt: anything after it may be
 * the user's own note, so it's returned as `rest` and must never be sent.
 */
export function splitAIPrompt(
  content: string,
  caret: number,
): { command: string; query: string; rest: string } | null {
  const { before, after } = splitText(content, caret, caret);
  const parsed = parseSlashInput(before);
  if (!parsed?.isAIPrompt || parsed.query.trim() === "") return null;

  return {
    command: before,
    query: parsed.query,
    // Drop the one space or line break that separated it from the prompt
    rest: after.replace(/^[ \n]/, ""),
  };
}

// Given a query string return matching commands
// Empty string -> return everything
// Case insensitive, matcheds label and aliases
export function filterCommands(query: string): SlashCommand[] {
  if (query === "") return SLASH_COMMANDS;

  const normalisedQuery = query.toLocaleLowerCase();

  const matchingCommands = SLASH_COMMANDS.filter((command) => {
    if (command.label.toLowerCase().includes(normalisedQuery)) return true;

    return command.aliases.some((alias) => alias.includes(normalisedQuery));
  });

  return matchingCommands;
}

// --- Slash session rules -----------------------------------------------------
// All positions are indexes into block.content. `caret` is the number of
// characters before the caret; `startIndex` is where the "/" sits.

/**
 * Was a "/" just typed at the start of the text, or after whitespace?
 * Code is full of those ("cd /", "a / b"), so there the "/" must be the only
 * text: enough to change an empty code block into something else.
 */
export function shouldOpenSlashMenu(
  content: string,
  caret: number,
  blockType: BlockType,
): boolean {
  if (content[caret - 1] !== "/") return false;
  if (blockType === "code") return content === "/";

  const beforeSlash = content[caret - 2];
  return beforeSlash === undefined || /\s/.test(beforeSlash);
}

/**
 * The text between the "/" and the caret.
 * null means the session is over: the "/" is gone, the caret is not after it,
 * or whitespace was typed.
 */
export function readSlashQuery(
  content: string,
  startIndex: number,
  caret: number,
): string | null {
  if (content[startIndex] !== "/" || caret <= startIndex) return null;

  const query = content.slice(startIndex + 1, caret);
  return /\s/.test(query) ? null : query;
}

/**
 * Cut "/query" out of the content and keep everything around it.
 * If that exact text isn't at startIndex, nothing is removed: a leftover
 * command is a nuisance, deleted notes are not recoverable.
 */
export function removeSlashCommand(
  content: string,
  startIndex: number,
  query: string,
): string {
  const command = `/${query}`;
  if (!content.startsWith(command, startIndex)) return content;

  return (
    content.slice(0, startIndex) + content.slice(startIndex + command.length)
  );
}
