// One theme preference for every layout. The startup script sets the first paint.
export const THEME_KEY = "lenny-theme";
export const resolveTheme = (saved, systemDark) => saved === "light" || saved === "dark" ? saved : systemDark ? "dark" : "light";
const listeners = new Set();
let snapshot = { theme: typeof document === "undefined" ? "light" : document.documentElement.dataset.theme || "light", changing: false };
let activeTransition = null;
const notify = (patch) => { snapshot = { ...snapshot, ...patch }; listeners.forEach((listener) => listener()); };
export const getThemeSnapshot = () => snapshot;
export const subscribeTheme = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };

function applyTheme(theme, persist = true) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  if (persist) { try { localStorage.setItem(THEME_KEY, theme); } catch {} }
  notify({ theme });
}

// Reach the farthest corner, including a small allowance for antialiasing.
export function themeRevealGeometry(point, width, height) {
  const x = Math.min(width, Math.max(0, Number.isFinite(point?.x) ? point.x : width / 2));
  const y = Math.min(height, Math.max(0, Number.isFinite(point?.y) ? point.y : height / 2));
  return { x, y, radius: Math.ceil(Math.hypot(Math.max(x, width - x), Math.max(y, height - y))) + 1 };
}

export async function changeTheme(theme, point) {
  if (!["light", "dark"].includes(theme) || snapshot.changing || theme === snapshot.theme) return;
  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) { applyTheme(theme); return; }
  notify({ changing: true });
  try {
    if (document.startViewTransition) {
      root.dataset.themeTransition = "snapshot";
      activeTransition = document.startViewTransition(() => applyTheme(theme));
      activeTransition.finished.catch(() => {});
      await activeTransition.ready;
      const { x, y, radius } = themeRevealGeometry(point, window.innerWidth, window.innerHeight);
      root.animate([
        { clipPath: `circle(0px at ${x}px ${y}px)` },
        { clipPath: `circle(${radius}px at ${x}px ${y}px)` },
      ], {
        duration: 500,
        easing: "cubic-bezier(0.32, 0.72, 0, 1)",
        pseudoElement: "::view-transition-new(root)",
        fill: "both",
      });
      await activeTransition.finished;
    } else {
      root.dataset.themeTransition = "fallback";
      applyTheme(theme);
      await new Promise((resolve) => setTimeout(resolve, 280));
    }
  } catch {
    applyTheme(theme);
  } finally {
    activeTransition = null;
    delete root.dataset.themeTransition;
    notify({ changing: false });
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== THEME_KEY) return;
    activeTransition?.skipTransition();
    applyTheme(resolveTheme(event.newValue, window.matchMedia("(prefers-color-scheme: dark)").matches), false);
  });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (event) => {
    let saved;
    try { saved = localStorage.getItem(THEME_KEY); } catch {}
    if (saved !== "light" && saved !== "dark") applyTheme(event.matches ? "dark" : "light", false);
  });
  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (event) => {
    if (event.matches) activeTransition?.skipTransition();
  });
}
