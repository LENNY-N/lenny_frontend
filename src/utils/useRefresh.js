import { useEffect, useRef } from "react";
// Calls fn again when the user comes back to the tab and every 30 seconds while the page is open,
// so the screen follows what the other person did without a refresh.
export default function useRefresh(fn, ms = 30000) {
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => {
    let last = Date.now();
    const run = () => {
      if (navigator.onLine === false || document.visibilityState !== "visible" || Date.now() - last < 2000) return;
      last = Date.now();
      Promise.resolve().then(() => latest.current()).catch(() => {});
    };
    const id = setInterval(run, ms);
    document.addEventListener("visibilitychange", run);
    window.addEventListener("focus", run);
    window.addEventListener("online", run);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("focus", run);
      window.removeEventListener("online", run);
    };
  }, [ms]);
}
