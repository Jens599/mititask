"use client";

import { useEffect } from "react";
import {
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from "@/lib/theme";

function readPreference(): ThemePreference {
  const value = window.localStorage.getItem(THEME_STORAGE_KEY);
  return value === "light" || value === "dark" ? value : "system";
}

export function ThemeController() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    function applyTheme() {
      const preference = readPreference();
      const dark = preference === "dark" || (preference === "system" && media.matches);
      document.documentElement.classList.toggle("dark", dark);
      document.documentElement.classList.toggle("light", !dark);
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", dark ? "#101317" : "#f7f5ef");
    }

    applyTheme();
    window.addEventListener(THEME_CHANGE_EVENT, applyTheme);
    window.addEventListener("storage", applyTheme);
    media.addEventListener("change", applyTheme);

    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, applyTheme);
      window.removeEventListener("storage", applyTheme);
      media.removeEventListener("change", applyTheme);
    };
  }, []);

  return null;
}
