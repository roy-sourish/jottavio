import { useSyncExternalStore } from "react";
import { isWideScreen, onWideScreenChange } from "../utils/wideScreen";

/** Like isWideScreen(), but re-renders when the window crosses the breakpoint. */
export const useWideScreen = (): boolean =>
  useSyncExternalStore(onWideScreenChange, isWideScreen);
