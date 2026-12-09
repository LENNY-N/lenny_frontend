import { useSyncExternalStore } from "react";
import { changeTheme, getThemeSnapshot, subscribeTheme } from "../utils/theme.js";
import { useT } from "../utils/language.js";

export default function ThemeToggle() {
  const { theme, changing } = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getThemeSnapshot);
  const t = useT();
  const label = t(theme === "light" ? "Switch to dark mode" : "Switch to light mode");
  return (
    <button type="button" className="theme-toggle" aria-label={label} title={label}
      disabled={changing} aria-busy={changing} onClick={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        changeTheme(theme === "light" ? "dark" : "light", { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 });
      }}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <g className="theme-toggle__sun"><circle cx="12" cy="12" r="3.75" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></g>
        <path className="theme-toggle__moon" d="M20.7 13.2A8.7 8.7 0 0 1 10.8 3.3a8.7 8.7 0 1 0 9.9 9.9Z" />
      </svg>
    </button>
  );
}
