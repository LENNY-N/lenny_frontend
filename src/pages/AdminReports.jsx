import { useCallback, useEffect, useState } from "react";
import { useT, useLanguage } from "../utils/language.js";
import { listAdminReports, reviewReport } from "../api/admin.js";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
import useRefresh from "../utils/useRefresh.js";
// The tabs of the page.
const STATUSES = ["OPEN", "IN_REVIEW", "RESOLVED", "DISMISSED"];
// Names of the statuses.
const LABEL = { OPEN: "Open", IN_REVIEW: "In review", RESOLVED: "Resolved", DISMISSED: "Dismissed" };
// Admin page for the reports users sent. Filter by status and resolve or dismiss them.
export default function AdminReports() {
  const t = useT();
  const [lang] = useLanguage();
  const [status, setStatus] = useState("OPEN");
  const [rows, setRows] = useState(null);
  const [note, setNote] = useState({});
  const [error, setError] = useState("");
  // A quiet load keeps the list on screen and ignores a failed answer.
  const load = useCallback(
    (quiet) => {
      if (quiet !== true) setRows(null);
      listAdminReports({ status, size: 50 })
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
  // New reports show up by themselves.
  useRefresh(() => load(true));
  // Changes the status of a report and reloads the list.
  async function act(r, next) {
    setError("");
    try {
      await reviewReport(r.id, next, note[r.id]);
      load();
    } catch (e) {
      setError(requestError(e, t));
    }
  }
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
      {(rows || []).map((r) => (
        <article key={r.id} className="ad-card">
          <p>
            <b>{r.category}</b> · {when(r.createdAt, lang, true)} · {r.relatedEntityType || "-"}
          </p>
          <p>{r.description}</p>
          <p>
            {t("Reported account")}: {r.reportedAccountId}
          </p>
          {r.moderationNote && <p>{r.moderationNote}</p>}
          <input
            aria-label={t("Moderation note")}
            maxLength="1000"
            placeholder={t("Moderation note")}
            value={note[r.id] || ""}
            onChange={(e) => setNote((n) => ({ ...n, [r.id]: e.target.value }))}
          />{" "}
          {STATUSES.filter((s) => s !== r.status).map((s) => (
            <button key={s} type="button" className="fjd-btn" onClick={() => act(r, s)}>
              {t(LABEL[s])}
            </button>
          ))}
        </article>
      ))}
    </div>
  );
}
