import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { listNotifications, markNotificationRead } from "../api/social.js";
export const NOTIFICATIONS_CHANGED = "lenny-notifications-changed";
const SEEN_KEY = "lenny-notifications-seen";
const seenAt = () => Number(localStorage.getItem(SEEN_KEY)) || 0;
export function markNotificationsSeen() {
  try {
    localStorage.setItem(SEEN_KEY, String(Date.now() + 1000));
  } catch (e) {}
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
}
export default function useUnread() {
  const [count, setCount] = useState(0);
  const { pathname } = useLocation();
  useEffect(() => {
    let alive = true;
    const run = () =>
      listNotifications(0, 50, true)
        .then((p) => alive && setCount(p.items.filter((n) => new Date(n.createdAt).getTime() > seenAt()).length))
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
export function useUnreadMessages() {
  const [count, setCount] = useState(0);
  const { pathname } = useLocation();
  useEffect(() => {
    let alive = true;
    const run = () =>
      listNotifications(0, 50, true)
        .then((p) => alive && setCount(p.items.filter((n) => n.relatedEntityType === "CONVERSATION").length))
        .catch(() => {});
    run();
    const timer = setInterval(run, 15e3);
    window.addEventListener(NOTIFICATIONS_CHANGED, run);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED, run);
    };
  }, [pathname]);
  return count;
}
export async function clearConversationNotifications(conversationId) {
  try {
    const p = await listNotifications(0, 50, true);
    const mine = p.items.filter((n) => n.relatedEntityType === "CONVERSATION" && n.relatedEntityId === conversationId);
    if (!mine.length) return;
    await Promise.all(mine.map((n) => markNotificationRead(n.id)));
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
  } catch (e) {}
}
