"use client";

// Цайвар / харанхуй горим — html[data-theme] + localStorage (layout-ийн inline script анхны
// утгыг тавина). Икон CSS-ээр солигдоно.
import { Moon, Sun } from "lucide-react";
import s from "./site.module.css";

import { THEME_STORAGE_KEY } from "@/lib/site";

export default function ThemeToggle({ label, labelled = false, className }: { label: string; labelled?: boolean; className?: string }) {
  function toggle() {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // localStorage хаалттай — зөвхөн энэ хуудсанд
    }
  }
  return (
    <button type="button" className={className ?? s.themeButton} onClick={toggle} aria-label={labelled ? undefined : label} title={label}>
      <span className={s.iconLight} aria-hidden="true"><Moon size={17} /></span>
      <span className={s.iconDark} aria-hidden="true"><Sun size={17} /></span>
      {labelled && <span>{label}</span>}
    </button>
  );
}
