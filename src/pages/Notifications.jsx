import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useT, useLanguage } from "../utils/language.js";
import useAuth from "../utils/auth.js";
import { listNotifications, markNotificationRead, markAllNotificationsRead } from "../api/social.js";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
import { NOTIFICATIONS_CHANGED, markNotificationsSeen } from "../utils/useUnread.js";
// List of notifications. Opening the page also clears the red dot on the bell.
export default function Notifications() {
  const t = useT();
  const [lang] = useLanguage();
  const nav = useNavigate();
  const [account] = useAuth();
  const isProvider = account && account.role === "provider";
  const [data, setData] = useState({ items: [], page: -1, hasNext: false, loaded: false });
  const [tab, setTab] = useState("all");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(
    (reset, tabNow) => {
      setBusy(true);
      setError("");
      const next = reset ? 0 : data.page + 1;
      listNotifications(next, 20, (tabNow || tab) === "unread")
        .then((p) =>
          setData((d) => ({
            items: reset ? p.items : [...d.items, ...p.items],
            page: p.page,
            hasNext: p.hasNext,
            loaded: true,
          })),
        )
        .catch((e) => {
          setError(requestError(e, t));
          setData((d) => ({ ...d, loaded: true }));
        })
        .finally(() => setBusy(false));
    },
    [tab, data.page],
  );
  useEffect(() => {
    load(true, tab);
  }, [tab]);
  useEffect(() => {
    markNotificationsSeen();
  }, []);
  const latest = useRef({});
  latest.current = { load, tab, page: data.page };
  useEffect(() => {
    const id = setInterval(() => {
      if (latest.current.page <= 0) latest.current.load(true, latest.current.tab);
    }, 3e4);
    return () => clearInterval(id);
  }, []);
  // Decides where a notification goes: chats to Messages, verification to Settings (for admins to the verification list), others to the job.
  function target(n) {
    const type = n.relatedEntityType;
    if (type === "CONVERSATION" && n.relatedEntityId) return `/messages?c=${n.relatedEntityId}`;
    if (type === "VERIFICATION" && !(account && account.role === "admin")) return "/settings";
    if (account && account.role === "admin") return "/admin";
    if (isProvider) return "/provider/jobs";
    if ((type === "REQUEST" || type === "SERVICE_REQUEST") && n.relatedEntityId) return `/jobs/${n.relatedEntityId}`;
    return "/jobs";
  }
  // Marks it as read and goes to its page.
  async function open(n) {
    if (!n.readAt) {
      try {
        await markNotificationRead(n.id);
        window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
      } catch (e) {}
    }
    nav(target(n));
  }
  // Marks everything as read.
  async function markAll() {
    try {
      await markAllNotificationsRead();
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
      load(true);
    } catch (e) {
      setError(requestError(e, t));
    }
  }
  const unread = data.items.filter((n) => !n.readAt).length;
  return (
    <div className="nt">
      <header className="nt-head">
        <h1>{t("Notifications")}</h1>
        <div className="nt-head__btns">
          <button type="button" className="nt-markall" onClick={markAll} disabled={unread === 0}>
            {t("Mark all as read")}
          </button>
        </div>
      </header>
      <div className="nt-main">
        <div className="nt-tabs">
          {[
            ["all", "All"],
            ["unread", "Unread"],
          ].map(([id, name]) => (
            <button key={id} type="button" className={tab === id ? "is-on" : ""} onClick={() => setTab(id)}>
              {t(name)}
            </button>
          ))}
        </div>
        {error && (
          <p className="pj-error" role="alert">
            {error}
          </p>
        )}
        {data.loaded && !error && data.items.length === 0 && (
          <p className="empty">{t("You have no notifications.")}</p>
        )}
        <div className="nt-group">
          {data.items.map((n) => (
            <article key={n.id} className={"nt-card" + (n.readAt ? "" : " is-unread")}>
              <div className="nt-card__body">
                <p className="nt-card__meta">
                  <b className="nt-tag">{n.title}</b> <span>{when(n.createdAt, lang, true)}</span>
                </p>
                <p>{n.message}</p>
              </div>
              <div className="nt-card__act">
                <button type="button" className="nt-btn" onClick={() => open(n)}>
                  {t("View")}
                </button>
              </div>
            </article>
          ))}
        </div>
        {data.hasNext && (
          <p className="nt-more">
            <button type="button" className="nt-btn" onClick={() => load(false)} disabled={busy}>
              {busy ? t("Loading…") : t("Load more")}
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
