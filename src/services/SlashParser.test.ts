import { describe, expect, it } from "vitest";
import {
  readSlashQuery,
  removeSlashCommand,
  shouldOpenSlashMenu,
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
    expect(shouldOpenSlashMenu(...at(marked))).toBe(true);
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
    expect(shouldOpenSlashMenu(...at(marked))).toBe(false);
  });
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
