"use client";

/**
 * Light/dark toggle button. Reads and flips the theme via `useTheme`; the icon
 * cross-fades on change. Labelled for screen readers.
 */
import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useTheme } from "@/hooks/useTheme";

export function ThemeToggle() {
  const { isDark, toggle } = useTheme();

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggle}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
          <Sun className="size-4 scale-100 rotate-0 transition-transform duration-[--motion-duration-base] ease-[--motion-ease-standard] dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute size-4 scale-0 rotate-90 transition-transform duration-[--motion-duration-base] ease-[--motion-ease-standard] dark:rotate-0 dark:scale-100" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Toggle theme</TooltipContent>
    </Tooltip>
  );
}
