import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { listNotifications } from "../api/social.js";
export const NOTIFICATIONS_CHANGED = "lenny-notifications-changed";
export default function useUnread() {
  const [count, setCount] = useState(0);
  const { pathname } = useLocation();
  useEffect(() => {
    let alive = true;
    const run = () =>
      listNotifications(0, 1, true)
        .then((p) => alive && setCount(p.totalItems || 0))
        .catch(() => {});
    run();
    const timer = setInterval(run, 3e4);
    window.addEventListener(NOTIFICATIONS_CHANGED, run);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED, run);
    };
  }, [pathname]);
  return count;
}
