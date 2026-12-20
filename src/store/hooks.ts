import { useDispatch, useSelector, useStore } from "react-redux";

import type { TypedUseSelectorHook } from "react-redux";
import type { AppStore, RootState, AppDispatch } from "./index";

export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
/** For reading state inside an event handler, without re-rendering on changes. */
export const useAppStore: () => AppStore = useStore;
