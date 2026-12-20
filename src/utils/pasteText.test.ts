import { describe, expect, it } from "vitest";
import { escapeHtml, normalizePastedText } from "./pasteText";

describe("normalizePastedText", () => {
  it.each([
    ["Windows line endings", "a\r\nb", "a\nb"],
    ["old Mac line endings", "a\rb", "a\nb"],
    ["one trailing newline", "a\n", "a"],
    ["a trailing Windows newline", "a\r\n", "a"],
    ["several trailing newlines", "a\n\n\n", "a"],
    ["only newlines", "\r\n\r\n", ""],
  ])("must change: %s", (_name, input, expected) => {
    expect(normalizePastedText(input)).toBe(expected);
  });

  it.each([
    ["empty text", ""],
    ["a single line", "hello"],
    ["blank lines in the middle", "a\n\n\nb"],
    ["leading newlines", "\na"],
    ["indentation", "a\n  b\n\tc"],
    ["double and trailing spaces", "a  b  "],
    ["a literal backslash-n", "a\\n"],
  ])("must NOT change: %s", (_name, input) => {
    expect(normalizePastedText(input)).toBe(input);
  });
});

describe("escapeHtml", () => {
  it.each([
    ["a tag", "<b>x</b>", "&lt;b&gt;x&lt;/b&gt;"],
    ["an ampersand", "a & b", "a &amp; b"],
    // Otherwise pasting the text "&lt;" would show "<"
    ["text that is already an entity", "&lt;", "&amp;lt;"],
    [
      "an image with a handler",
      "<img src=x onerror=alert(1)>",
      "&lt;img src=x onerror=alert(1)&gt;",
    ],
  ])("must change: %s", (_name, input, expected) => {
    expect(escapeHtml(input)).toBe(expected);
  });

  it.each([
    ["plain text", "hello"],
    ["quotes (only special inside attributes)", `"it's"`],
    ["newlines and spaces", "a\n\n  b  c"],
  ])("must NOT change: %s", (_name, input) => {
    expect(escapeHtml(input)).toBe(input);
  });
});
