import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useColorScheme } from "react-native";

import { getPalette, type Palette, type ThemeMode } from "./palette";

interface AppTheme {
  mode: ThemeMode;
  palette: Palette;
}

const AppThemeContext = createContext<AppTheme | null>(null);

/**
 * light เป็นหลัก (มติ ATLA-639 — light-first) และตาม system light/dark
 * useColorScheme คืน null ตอนยังอ่านค่าระบบไม่ได้ → ใช้ light ระหว่างนั้น
 */
export function AppThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const mode: ThemeMode = systemScheme === "dark" ? "dark" : "light";

  const value = useMemo<AppTheme>(() => ({ mode, palette: getPalette(mode) }), [mode]);

  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>;
}

export function useAppTheme(): AppTheme {
  const theme = useContext(AppThemeContext);
  if (!theme) {
    throw new Error("useAppTheme ต้องอยู่ภายใต้ <AppThemeProvider>");
  }
  return theme;
}
