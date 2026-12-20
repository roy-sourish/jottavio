import { describe, expect, it } from "vitest";
import { splitText } from "./blockText";

describe("splitText", () => {
  it.each([
    ["caret in the middle", "hello world", 6, 6, "hello ", "world"],
    ["caret at the start", "hello", 0, 0, "", "hello"],
    ["caret at the end", "hello", 5, 5, "hello", ""],
    ["selected text is dropped", "hello big world", 6, 10, "hello ", "world"],
    ["everything selected", "hello", 0, 5, "", ""],
    ["next to a soft line break", "a\nb", 2, 2, "a\n", "b"],
    ["an empty block", "", 0, 0, "", ""],
  ])("%s", (_name, content, start, end, before, after) => {
    expect(splitText(content, start, end)).toEqual({ before, after });
  });
});
