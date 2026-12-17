"use client";

import * as React from "react";
import { ThemeProvider } from "next-themes";
import { DataProvider } from "@/lib/store";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
      <DataProvider>{children}</DataProvider>
    </ThemeProvider>
  );
}