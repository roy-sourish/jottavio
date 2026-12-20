import { describe, expect, it } from "vitest";
import { getErrorMessage } from "./errorMessage";

const FALLBACK = "Something went wrong";

describe("getErrorMessage", () => {
  it.each<[string, unknown, string]>([
    // uses the real message
    ["an Error", new Error("Boom"), "Boom"],
    // What unwrap() really throws: Redux Toolkit serializes errors to plain objects
    ["a serialized error", { name: "Error", message: "Boom" }, "Boom"],
    // falls back
    ["an empty message", new Error(""), FALLBACK],
    ["a blank message", { message: "  " }, FALLBACK],
    ["a non-string message", { message: 42 }, FALLBACK],
    ["an object without a message", {}, FALLBACK],
    ["a string", "Boom", FALLBACK],
    ["null", null, FALLBACK],
    ["undefined", undefined, FALLBACK],
  ])("%s", (_name, error, expected) => {
    expect(getErrorMessage(error, FALLBACK)).toBe(expected);
  });
});
