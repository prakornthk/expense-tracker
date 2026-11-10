import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";

import { getAuroraGradient, getAuroraPalette, type AuroraMode, type AuroraPalette } from "./palette";

interface AuroraTheme {
  mode: AuroraMode;
  palette: AuroraPalette;
  gradient: ReturnType<typeof getAuroraGradient>;
}

const AuroraThemeContext = createContext<AuroraTheme | null>(null);

/**
 * dark เป็น default (มติ ATLA-620 มติ 1 — โหมดมืดเป็นพระเอก) และตาม system light/dark
 * useColorScheme คืน null ตอนยังอ่านค่าระบบไม่ได้ → ใช้ dark ระหว่างนั้น
 */
export function AuroraThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState<AuroraMode>("dark");

  useEffect(() => {
    setMode(systemScheme === "light" ? "light" : "dark");
  }, [systemScheme]);

  const value = useMemo<AuroraTheme>(
    () => ({
      mode,
      palette: getAuroraPalette(mode),
      gradient: getAuroraGradient(mode),
    }),
    [mode],
  );

  return <AuroraThemeContext.Provider value={value}>{children}</AuroraThemeContext.Provider>;
}

export function useAuroraTheme(): AuroraTheme {
  const theme = useContext(AuroraThemeContext);
  if (!theme) {
    throw new Error("useAuroraTheme ต้องอยู่ภายใต้ <AuroraThemeProvider>");
  }
  return theme;
}
