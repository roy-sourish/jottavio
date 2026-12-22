import { describe, expect, it } from "vitest";
import { languageOptions } from "./codeLanguages";

const values = (current: string) => languageOptions(current).map((o) => o.value);

describe("languageOptions", () => {
  it.each(["plaintext", "javascript", "yaml"])(
    "must NOT add a second entry for a known language: %s",
    (current) => {
      expect(values(current).filter((v) => v === current)).toHaveLength(1);
    },
  );

  it.each(["elixir", "objective-c", "js"])(
    "adds the AI's language when it isn't listed: %s",
    (current) => {
      expect(languageOptions(current).at(-1)).toEqual({
        value: current,
        label: current,
      });
    },
  );

  it("doesn't remember an added language for the next block", () => {
    languageOptions("elixir");
    expect(values("plaintext")).not.toContain("elixir");
  });
});
