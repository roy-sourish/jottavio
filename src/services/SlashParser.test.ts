import { describe, expect, it } from "vitest";
import {
  filterCommands,
  parseSlashInput,
  readSlashQuery,
  removeSlashCommand,
  shouldOpenSlashMenu,
  SLASH_COMMANDS,
  splitAIPrompt,
} from "./SlashParser";

// "|" marks the caret, so each row reads like the editor looks.
const at = (marked: string): [content: string, caret: number] => [
  marked.replace("|", ""),
  marked.indexOf("|"),
];

// H6: the old code looked at the end of the block, so a trailing space changed
// the result. Every row runs both ways to prove it no longer matters.
const withAndWithoutTrailingSpace = (rows: string[]): string[] =>
  rows.flatMap((row) => [row, `${row} `]);

describe("shouldOpenSlashMenu", () => {
  it.each(
    withAndWithoutTrailingSpace([
      "/|",
      "/|hello",
      "hello /|",
      "hello /|world",
      "one\n/|",
    ]),
  )("opens: %j", (marked) => {
    expect(shouldOpenSlashMenu(...at(marked), "paragraph")).toBe(true);
  });

  it.each(
    withAndWithoutTrailingSpace([
      "|",
      "hel/|lo",
      "and/|",
      "//|",
      "hello|",
      "/h|",
      "|/hello",
    ]),
  )("does not open: %j", (marked) => {
    expect(shouldOpenSlashMenu(...at(marked), "paragraph")).toBe(false);
  });

  // Otherwise Enter after "cd /" would run a command and delete the "/"
  it("opens in code only when the / is all there is", () => {
    expect(shouldOpenSlashMenu(...at("/|"), "code")).toBe(true);
  });

  it.each(["cd /|", "a /| b", "/|usr/bin", "one\n/|", "/|\ntwo"])(
    "does not open in code: %j",
    (marked) => {
      expect(shouldOpenSlashMenu(...at(marked), "code")).toBe(false);
    },
  );
});

describe("readSlashQuery", () => {
  it.each([
    ["/|", 0, ""],
    ["/h1|", 0, "h1"],
    ["/h1|hello", 0, "h1"],
    ["/h1|hello ", 0, "h1"],
    ["hello /h1|world", 6, "h1"],
    ["/h|1", 0, "h"],
  ])("reads %j from %i as %j", (marked, startIndex, expected) => {
    const [content, caret] = at(marked);
    expect(readSlashQuery(content, startIndex, caret)).toBe(expected);
  });

  it.each([
    ["the / was deleted", "|h1", 0],
    ["the block was emptied", "|", 0],
    ["the caret is before the /", "hel|lo /h1", 6],
    ["the caret is right before the /", "|/h1", 0],
    ["a space was typed", "/ai |", 0],
    ["a line break was typed", "/h1\n|", 0],
    ["text was added before the /", "x|/h1", 0],
  ])("ends the session when %s", (_why, marked, startIndex) => {
    const [content, caret] = at(marked);
    expect(readSlashQuery(content, startIndex, caret)).toBeNull();
  });
});

describe("removeSlashCommand", () => {
  it.each([
    ["/h1", 0, "h1", ""],
    ["/", 0, "", ""],
    ["/h1good morning", 0, "h1", "good morning"],
    ["/h1good morning ", 0, "h1", "good morning "],
    ["hello /h1world", 6, "h1", "hello world"],
    ["note /h2", 5, "h2", "note "],
  ])("%j → cuts only the command", (content, startIndex, query, expected) => {
    expect(removeSlashCommand(content, startIndex, query)).toBe(expected);
  });

  it.each([
    ["wrong position", "good morning ", 5, "h1"],
    ["different query", "/h2 plan", 0, "h1"],
    ["position past the end", "hello", 99, "h1"],
  ])("changes nothing on a %s", (_why, content, startIndex, query) => {
    expect(removeSlashCommand(content, startIndex, query)).toBe(content);
  });
});

describe("parseSlashInput", () => {
  it.each([
    ["/ai cats", { query: "cats", isAIPrompt: true }],
    ["/ai ", { query: "", isAIPrompt: true }],
    ["/ai", { query: "ai", isAIPrompt: false }],
    ["/aircraft", { query: "aircraft", isAIPrompt: false }],
    ["/h1", { query: "h1", isAIPrompt: false }],
    ["notes /ai cats", null],
    ["", null],
  ])("%j", (content, expected) => {
    expect(parseSlashInput(content)).toEqual(expected);
  });
});

// M10: the whole block used to be sent, then cleared, even the user's own note
describe("splitAIPrompt", () => {
  it.each([
    ["/ai cats|", "/ai cats", "cats", ""],
    ["/ai cats |my note", "/ai cats ", "cats ", "my note"],
    ["/ai cats| my note", "/ai cats", "cats", "my note"],
    ["/ai cats|\nmy note", "/ai cats", "cats", "my note"],
    ["/ai cats\nand dogs|", "/ai cats\nand dogs", "cats\nand dogs", ""],
    ["/ai cats|   indented", "/ai cats", "cats", "  indented"],
  ])("%j → prompt is the text before the caret", (marked, command, query, rest) => {
    expect(splitAIPrompt(...at(marked))).toEqual({ command, query, rest });
  });

  it.each(["|/ai cats", "/ai |my note", "/ai|  cats", "/h1 cats|", "notes /ai cats|"])(
    "%j → not an AI command",
    (marked) => {
      expect(splitAIPrompt(...at(marked))).toBeNull();
    },
  );
});

// The menu shows each shortcut, and Enter runs the first match. A new command
// placed earlier in the list could take over someone else's shortcut.
describe("filterCommands", () => {
  const ids = (query: string) => filterCommands(query).map((c) => c.id);
  const HEADINGS = ["heading_1", "heading_2", "heading_3"];

  it("lists every command for an empty query", () => {
    expect(filterCommands("")).toEqual(SLASH_COMMANDS);
  });

  it.each([
    ["part of a label", "eadin", HEADINGS],
    ["a label in capitals", "HEADING", HEADINGS],
    ["a label with a space", "Heading 2", ["heading_2"]],
    ["an alias", "blockq", ["quote"]],
    ["an alias in capitals", "H1", ["heading_1"]],
    ["a symbol", "[]", ["todo"]],
    ["nothing", "zzz", []],
  ])("matches %s", (_name, query, expected) => {
    expect(ids(query)).toEqual(expected);
  });
});

describe("shortcuts shown in the menu", () => {
  it.each(SLASH_COMMANDS.map((c) => [c.shortcut, c.id]))(
    "/%s highlights %s",
    (shortcut, id) => {
      expect(filterCommands(shortcut)[0]?.id).toBe(id);
    },
  );
});
