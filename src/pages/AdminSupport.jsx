import { useCallback, useEffect, useState } from "react";
import { useT, useLanguage } from "../utils/language.js";
import { listAdminCases, reviewCase } from "../api/admin.js";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
import useRefresh from "../utils/useRefresh.js";
// The tabs of the page.
const STATUSES = ["OPEN", "IN_REVIEW", "RESOLVED", "CLOSED"];
// Names of the statuses.
const LABEL = { OPEN: "Open", IN_REVIEW: "In review", RESOLVED: "Resolved", CLOSED: "Closed" };
// Admin page for support cases and booking disputes.
export default function AdminSupport() {
  const t = useT();
  const [lang] = useLanguage();
  const [status, setStatus] = useState("OPEN");
  const [rows, setRows] = useState(null);
  const [form, setForm] = useState({});
  const [error, setError] = useState("");
  // A quiet load keeps the list on screen and ignores a failed answer.
  const load = useCallback(
    (quiet) => {
      if (quiet !== true) setRows(null);
      listAdminCases({ status, size: 50 })
        .then((p) => setRows(p.items))
        .catch((e) => {
          if (quiet === true) return;
          setRows([]);
          setError(requestError(e, t));
        });
    },
    [status],
  );
  useEffect(() => {
    load();
  }, [load]);
  // New cases show up by themselves.
  useRefresh(() => load(true));
  // Sends the new status and the admin answer for a case.
  async function act(c, next) {
    setError("");
    const f = form[c.id] || {};
    try {
      await reviewCase(c.id, { status: next, internalNote: f.note || null, resolutionOutcome: f.outcome || null });
      load();
    } catch (e) {
      setError(requestError(e, t));
    }
  }
  // Keeps what the admin typed for each case separate.
  const set = (id, k, v) => setForm((x) => ({ ...x, [id]: { ...x[id], [k]: v } }));
  return (
    <div className="ad-page">
      <div className="mj-tabs" role="tablist">
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={status === s}
            className={status === s ? "is-on" : ""}
            onClick={() => setStatus(s)}
          >
            {t(LABEL[s])}
          </button>
        ))}
      </div>
      {error && (
        <p className="pj-error" role="alert">
          {error}
        </p>
      )}
      {rows === null && <p>{t("Loading…")}</p>}
      {rows && rows.length === 0 && <p className="empty">{t("Nothing to review here.")}</p>}
      {(rows || []).map((c) => (
        <article key={c.id} className="ad-card">
          <p>
            <b>{c.type === "BOOKING_DISPUTE" ? t("Booking dispute") : t("Support request")}</b> ·{" "}
            {when(c.createdAt, lang, true)}
          </p>
          <p>{c.description}</p>
          <p>
            {t("Created by")}: {c.creatorAccountId}
            {c.bookingId ? ` · ${t("Booking")}: ${c.bookingId}` : ""}
          </p>
          <input
            aria-label={t("Internal note")}
            placeholder={t("Internal note")}
            maxLength="2000"
            value={(form[c.id] || {}).note || ""}
            onChange={(e) => set(c.id, "note", e.target.value)}
          />{" "}
          <input
            aria-label={t("Outcome")}
            placeholder={t("Outcome")}
            maxLength="1000"
            value={(form[c.id] || {}).outcome || ""}
            onChange={(e) => set(c.id, "outcome", e.target.value)}
          />{" "}
          {STATUSES.filter((s) => s !== c.status).map((s) => (
            <button key={s} type="button" className="fjd-btn" onClick={() => act(c, s)}>
              {t(LABEL[s])}
            </button>
          ))}
        </article>
      ))}
    </div>
  );
}
