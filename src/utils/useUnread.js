import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { listNotifications, markNotificationRead } from "../api/social.js";
// Event name. We fire it when notifications change so the red dots update right away.
export const NOTIFICATIONS_CHANGED = "lenny-notifications-changed";
// Time when the user last opened the Notifications page.
const SEEN_KEY = "lenny-notifications-seen";
// Reads that time (0 if the user never opened it).
const seenAt = () => Number(localStorage.getItem(SEEN_KEY)) || 0;
// Called when the Notifications page opens. The bell dot goes away until a newer notification arrives.
export function markNotificationsSeen() {
  try {
    localStorage.setItem(SEEN_KEY, String(Date.now() + 1000));
  } catch (e) {}
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
}
// Number for the bell dot: unread notifications that are newer than the last time the page was opened. Checked every 30 seconds.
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
// Number for the Messages dot: unread notifications that belong to a chat. Checked every 15 seconds.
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
// When a chat is opened, mark its message notifications as read so the dot goes away.
export async function clearConversationNotifications(conversationId) {
  try {
    const p = await listNotifications(0, 50, true);
    const mine = p.items.filter((n) => n.relatedEntityType === "CONVERSATION" && n.relatedEntityId === conversationId);
    if (!mine.length) return;
    await Promise.all(mine.map((n) => markNotificationRead(n.id)));
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
  } catch (e) {}
}
