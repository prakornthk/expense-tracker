"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/** default ตามระบบมือถือ — โหมดมืดเป็นพระเอก (Aurora dark) */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
