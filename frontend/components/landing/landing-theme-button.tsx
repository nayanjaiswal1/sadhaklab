"use client";

import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { useI18n } from "@/lib/i18n/context";

export function LandingThemeButton() {
  const { t } = useI18n();
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button
      aria-label={t("Switch between light and dark")}
      size="icon"
      type="button"
      variant="outline"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Sun aria-hidden className="theme-icon-sun" />
      <Moon aria-hidden className="theme-icon-moon" />
    </Button>
  );
}
