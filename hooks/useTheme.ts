"use client";

/**
 * Light/dark theme access hook.
 *
 * The initial `.dark` class is applied before paint by the no-flash inline
 * script in `app/layout.tsx`. This hook reads that class reactively via
 * `useSyncExternalStore` (SSR-safe) so every consumer — including React Flow's
 * `colorMode` — updates the instant the theme toggles. `toggle` flips the class
 * and persists the choice; the class mutation drives the re-render.
 */
import { useCallback, useSyncExternalStore } from "react";

import { THEME_STORAGE_KEY } from "@/constants/prompt-editor";

type Theme = "light" | "dark";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

function getSnapshot(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function getServerSnapshot(): Theme {
  return "light";
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggle = useCallback(() => {
    const next: Theme =
      document.documentElement.classList.contains("dark") ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* storage unavailable — ignore */
    }
  }, []);

  return { theme, isDark: theme === "dark", toggle };
}
