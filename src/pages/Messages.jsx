import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useT, useLanguage } from "../utils/language.js";
import useAuth from "../utils/auth.js";
import {
  listConversations,
  listMessages,
  sendMessage,
  closeConversation,
  markConversationRead,
  createReport,
  blockAccount,
} from "../api/social.js";
import { getPublicProvider } from "../api/profiles.js";
import { listProviderBookings, listInvitations, listJobs } from "../api/providerJobs.js";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
import { clearConversationNotifications } from "../utils/useUnread.js";
// Reasons a user can pick when reporting.
const REPORT_CATEGORIES = [
  ["HARASSMENT", "Harassment"],
  ["SAFETY", "Safety concern"],
  ["SPAM", "Spam"],
  ["FRAUD", "Fraud"],
  ["INAPPROPRIATE_CONTENT", "Inappropriate content"],
  ["OTHER", "Other"],
];
// Chat page: list of conversations on the left, messages on the right.
export default function Messages() {
  const t = useT();
  const [lang] = useLanguage();
  const [account] = useAuth();
  const isProvider = account && account.role === "provider";
  const [params] = useSearchParams();
  const [convos, setConvos] = useState(null);
  const [activeId, setActiveId] = useState(params.get("c") || "");
  const [msgs, setMsgs] = useState([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);
  const [report, setReport] = useState(null);
  // One id per message. If sending fails, the same id and text are tried again, so nothing is sent twice.
  const attempt = useRef({ id: "", text: "" });
  const [closing, setClosing] = useState(false);
  // On a phone only the list or the chat fits, so this says which one is open.
  const [showChat, setShowChat] = useState(Boolean(params.get("c")));
  const [names, setNames] = useState({});
  const bottom = useRef(null);
  const loadList = useCallback(
    () =>
      listConversations()
        .then((p) => {
          setConvos(p.items);
          setActiveId((id) => id || (p.items[0] && p.items[0].id) || "");
        })
        .catch((e) => {
          setConvos([]);
          setError(requestError(e, t));
        }),
    [],
  );
  const loadMsgs = useCallback(
    (id) =>
      listMessages(id)
        .then((p) => {
          setMsgs([...p.items].sort((a, b) => String(a.sentAt).localeCompare(String(b.sentAt))));
          markConversationRead(id)
            .catch(() => {})
            .then(() => clearConversationNotifications(id));
        })
        .catch((e) => setError(requestError(e, t))),
    [],
  );
  useEffect(() => {
    loadList();
  }, [loadList]);
  useEffect(() => {
    if (!convos || convos.length === 0) return void 0;
    let live = true;
    const add = (pairs) => {
      const found = Object.fromEntries(pairs.filter(([id, n]) => id && n));
      if (live && Object.keys(found).length) setNames((old) => ({ ...old, ...found }));
    };
    if (isProvider) {
      const pick = (p) => (p && p.items ? p.items.map((x) => [x.customerId, x.customerName]) : []);
      for (const load of [() => listProviderBookings(0, 100), () => listInvitations(0, 100), () => listJobs(0, 100)])
        load()
          .then((p) => add(pick(p)))
          .catch(() => {});
    } else {
      for (const id of new Set(convos.map((c) => c.providerId)))
        getPublicProvider(id)
          .then((p) => add([[id, p && (p.fullName || p.professionalTitle)]]))
          .catch(() => {});
    }
    return () => {
      live = false;
    };
  }, [convos, isProvider]);
  useEffect(() => {
    if (!activeId) return void 0;
    setError("");
    loadMsgs(activeId);
    // The list is reloaded too, so a block or a closed chat shows up without a refresh.
    const timer = setInterval(() => {
      loadMsgs(activeId);
      loadList();
    }, 1e4);
    return () => clearInterval(timer);
  }, [activeId, loadMsgs, loadList]);
  useEffect(() => {
    if (bottom.current && bottom.current.scrollIntoView) bottom.current.scrollIntoView({ block: "end" });
  }, [msgs.length]);
  const active = (convos || []).find((c) => c.id === activeId);
  const other = active ? (isProvider ? active.customerId : active.providerId) : "";
  // The name of the other person. If we do not know it yet, it shows Customer or Provider.
  const nameOf = (c) => names[isProvider ? c.customerId : c.providerId] || (isProvider ? t("Customer") : t("Provider"));
  const roleName = active ? nameOf(active) : "";
  // Sends the message and adds it to the screen.
  async function send(e) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError("");
    if (attempt.current.text !== text || !attempt.current.id) {
      attempt.current = { id: crypto.randomUUID(), text };
    }
    try {
      await sendMessage(activeId, text, attempt.current.id);
      attempt.current = { id: "", text: "" };
      setDraft("");
      await loadMsgs(activeId);
    } catch (ex) {
      // These answers are final, so the next try gets a new id.
      if (ex && ["CONTACT_INFO_NOT_ALLOWED", "INTERACTION_BLOCKED", "CONVERSATION_CLOSED"].includes(ex.code))
        attempt.current = { id: "", text: "" };
      setError(requestError(ex, t));
      if (ex && (ex.code === "INTERACTION_BLOCKED" || ex.code === "CONVERSATION_CLOSED")) loadList();
    } finally {
      setSending(false);
    }
  }
  // Closes the chat. The first tap asks to confirm.
  async function close() {
    if (!closing) {
      setClosing(true);
      return;
    }
    try {
      await closeConversation(activeId);
      setClosing(false);
      setNotice(t("Conversation closed."));
      await loadList();
    } catch (ex) {
      setClosing(false);
      setError(requestError(ex, t));
    }
  }
  // Sends a report and can block the person at the same time.
  async function submitReport(e) {
    e.preventDefault();
    if (report.description.trim().length < 5) {
      setReport((r) => ({ ...r, error: t("Describe what happened.") }));
      return;
    }
    try {
      await createReport({
        category: report.category,
        description: report.description.trim(),
        reportedAccountId: other,
        relatedEntityType: "CONVERSATION",
        relatedEntityId: activeId,
      });
      if (report.block)
        await blockAccount(
          other,
          report.category === "HARASSMENT" || report.category === "SAFETY" || report.category === "SPAM"
            ? report.category
            : "OTHER",
        );
      setReport(null);
      setNotice(report.block ? t("Report sent. User blocked.") : t("Report sent to LENNY support."));
    } catch (ex) {
      setReport((r) => ({ ...r, error: requestError(ex, t) }));
    }
  }
  return (
    <div className={"ms " + (showChat ? "ms--chat" : "ms--list")}>
      <header className="ms-head">
        <h1>{t("Messages")}</h1>
        <p>
          {t(
            "Phone and address are shared only after a booking is confirmed.",
          )}
        </p>
      </header>
      {notice && <p role="status">{notice}</p>}
      <div className="ms-box">
        <aside className="ms-list">
          <ul>
            {convos === null && <li className="ms-none">{t("Loading…")}</li>}
            {convos && convos.length === 0 && (
              <li className="ms-none">
                {t("No conversations yet.")} {t("Start one from a booking.")}
              </li>
            )}
            {(convos || []).map((c) => (
              <li key={c.id}>
                <button type="button" className={c.id === activeId ? "is-on" : ""} onClick={() => {
                    setActiveId(c.id);
                    setShowChat(true);
                  }}
                >
                  <span className="ms-list__txt">
                    <b>{nameOf(c)}</b>
                    <small>
                      {c.state === "CLOSED" ? t("Closed") + " · " : ""}
                      {when(c.lastActivityAt, lang, true)}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <section className="ms-chat" aria-label={t("Messages")}>
          {!active ? (
            <p className="ms-none">{t("Choose a conversation.")}</p>
          ) : (
            <>
              <div className="ms-chat__head">
                <button type="button" className="ms-back" onClick={() => setShowChat(false)}>
                  ← {t("Back")}
                </button>
                <div>
                  <b>{roleName}</b>
                  <small>
                    {active.state === "CLOSED" ? t("Closed") : active.isBlocked ? t("Blocked") : t("Active")}
                  </small>
                </div>
                <button
                  type="button"
                  className="ms-job"
                  onClick={() => setReport({ category: "OTHER", description: "", block: false })}
                >
                  {t("Report or block")}
                </button>
                {active.state !== "CLOSED" && (
                  <button type="button" className="ms-job" onClick={close} onBlur={() => setClosing(false)}>
                    {closing ? t("Tap again to close") : t("Close conversation")}
                  </button>
                )}
                <Link
                  to={isProvider ? "/provider/jobs" : active.requestId ? `/jobs/${active.requestId}` : "/jobs"}
                  className="ms-job"
                >
                  {t("View job")}
                </Link>
              </div>
              <div className="ms-chat__body">
                {error && (
                  <p className="pj-error" role="alert">
                    {error}
                  </p>
                )}
                {msgs.length === 0 && <p className="ms-safe">{t("No messages yet. Say hello.")}</p>}
                {msgs.map((m) => (
                  <div
                    key={m.id}
                    className={"ms-msg ms-msg--" + (m.senderAccountId === (account && account.id) ? "me" : "them")}
                  >
                    <p>{m.body}</p>
                    <small>
                      {m.senderAccountId === (account && account.id) ? t("You") : roleName} ·{" "}
                      {when(m.sentAt, lang, true)}
                    </small>
                  </div>
                ))}
                <div ref={bottom} />
              </div>
              {active.state === "CLOSED" ? (
                <p className="ms-safe" role="status">
                  {t("This conversation is closed.")}
                </p>
              ) : active.isBlocked ? (
                <p className="ms-safe" role="status">
                  {t("You can't send messages in this conversation because one of you has blocked the other.")}
                </p>
              ) : (
                <form className="ms-form" onSubmit={send}>
                  <input
                    value={draft}
                    maxLength="4000"
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={t("Type a message")}
                    aria-label={t("Message")}
                  />
                  <button type="submit" className="ms-send" disabled={!draft.trim() || sending} aria-label={t("Send")}>
                    <span>{t("Send")}</span>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M22 2L11 13" />
                      <path d="M22 2l-7 20-4-9-9-4 20-7z" />
                    </svg>
                  </button>
                </form>
              )}
            </>
          )}
        </section>
      </div>
      {report && (
        <div className="pj-modal" role="dialog" aria-modal="true">
          <form className="pj-modal__card" onSubmit={submitReport}>
            <h2>{t("Report or block")}</h2>
            <div className="pj-field">
              <label htmlFor="rp-cat">{t("Reason")}</label>
              <select
                id="rp-cat"
                value={report.category}
                onChange={(e) => setReport((r) => ({ ...r, category: e.target.value }))}
              >
                {REPORT_CATEGORIES.map(([v, n]) => (
                  <option key={v} value={v}>
                    {t(n)}
                  </option>
                ))}
              </select>
            </div>
            <div className="pj-field">
              <label htmlFor="rp-desc">{t("What happened?")}</label>
              <textarea
                id="rp-desc"
                rows="3"
                maxLength="2000"
                value={report.description}
                onChange={(e) => setReport((r) => ({ ...r, description: e.target.value }))}
              />
            </div>
            <label>
              <input
                type="checkbox"
                checked={report.block}
                onChange={(e) => setReport((r) => ({ ...r, block: e.target.checked }))}
              />{" "}
              {t("Also block this user")}
            </label>
            {report.error && (
              <p className="pj-error" role="alert">
                {report.error}
              </p>
            )}
            <div className="pj-modal__actions">
              <button type="submit" className="pj-btn pj-btn--dark">
                {t("Send report")}
              </button>
              <button type="button" className="pj-btn pj-btn--soft" onClick={() => setReport(null)}>
                {t("Close")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
