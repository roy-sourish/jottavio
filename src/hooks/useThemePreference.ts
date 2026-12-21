import { useSyncExternalStore } from "react";
import {
  getThemePreference,
  onThemePreferenceChange,
  type ThemePreference,
} from "../utils/theme";

export const useThemePreference = (): ThemePreference =>
  useSyncExternalStore(onThemePreferenceChange, getThemePreference);
