import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { debounce } from "./debounce";

// Every save goes through debounce: if it never fires, or flush does nothing,
// edits are lost without an error.
describe("debounce", () => {
  const save = vi.fn<(text: string) => void>();

  beforeEach(() => {
    save.mockReset();
    vi.useFakeTimers();
    // debounce uses window.setTimeout, and Node has no window
    vi.stubGlobal("window", globalThis);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("runs once per burst, with the last arguments, `wait` ms after the last call", () => {
    const debounced = debounce(save, 500);
    debounced("a");
    vi.advanceTimersByTime(499);
    debounced("ab"); // restarts the wait
    vi.advanceTimersByTime(499);
    expect(save).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(save.mock.calls).toEqual([["ab"]]);
  });

  it("runs again for a later call", () => {
    const debounced = debounce(save, 500);
    debounced("a");
    vi.advanceTimersByTime(500);
    debounced("b");
    vi.advanceTimersByTime(500);
    expect(save.mock.calls).toEqual([["a"], ["b"]]);
  });

  it("flush runs the pending call now, and only once", () => {
    const debounced = debounce(save, 500);
    debounced("a");
    debounced.flush();
    expect(save.mock.calls).toEqual([["a"]]);

    vi.advanceTimersByTime(1000);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("flush must NOT run anything when nothing is pending", () => {
    const debounced = debounce(save, 500);
    debounced.flush();
    expect(save).not.toHaveBeenCalled();

    debounced("a");
    vi.advanceTimersByTime(500);
    debounced.flush(); // already ran
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("cancel drops the pending call, so neither the timer nor flush runs it", () => {
    const debounced = debounce(save, 500);
    debounced("a");
    debounced.cancel();
    debounced.flush();
    vi.advanceTimersByTime(1000);
    expect(save).not.toHaveBeenCalled();
  });
});
