// Must match Tailwind's `md:` breakpoint, which the layout classes use. At this
// width the sidebar sits beside the editor; below it, it slides over it.
const wideScreen = window.matchMedia("(min-width: 48rem)");

export const isWideScreen = (): boolean => wideScreen.matches;

/** Calls back each time the window crosses the breakpoint. */
export const onWideScreenChange = (callback: (isWide: boolean) => void): void =>
  wideScreen.addEventListener("change", (e) => callback(e.matches));
