import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useT, useLanguage } from "../utils/language.js";
import { listVerifications, getVerification, decideVerification } from "../api/admin.js";
import ApplicantCard from "../components/ApplicantCard.jsx";
import EvidenceCard from "../components/EvidenceCard.jsx";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
import useRefresh from "../utils/useRefresh.js";
// Status filters.
const STATUSES = ["PENDING", "APPROVED", "REJECTED", "ALL"];
// Provider or customer.
const TYPE_TEXT = { PROVIDER: "Provider", SERVICE_PROVIDER: "Provider", CUSTOMER: "Customer" };
const TYPES = [
  ["", "All"],
  ["PROVIDER", "Providers"],
  ["CUSTOMER", "Customers"],
];
// Colour class of the status pill.
const STATUS_CLASS = { PENDING: "peach", APPROVED: "mint", REJECTED: "red" };
// Admin page to review verification requests. The documents open inside the page.
export default function AdminVerifications() {
  const t = useT();
  const [lang] = useLanguage();
  const [params, setParams] = useSearchParams();
  const status = STATUSES.includes(params.get("status")) ? params.get("status") : "PENDING";
  const type = ["PROVIDER", "CUSTOMER"].includes(params.get("type")) ? params.get("type") : "";
  // Changes the filter and goes back to the list.
  const setFilter = (next) => {
    const q = { status, type, ...next };
    setParams(Object.fromEntries(Object.entries(q).filter(([, v]) => v)));
  };
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  // A quiet load keeps the list on screen and ignores a failed answer.
  const load = useCallback(
    (quiet) => {
      if (quiet !== true) setRows(null);
      listVerifications({ status: status === "ALL" ? "" : status, subjectType: type, size: 50 })
        .then((p) => setRows(p.items))
        .catch((e) => {
          if (quiet === true) return;
          setRows([]);
          setError(requestError(e, t));
        });
    },
    [status, type],
  );
  useEffect(() => {
    load();
  }, [load]);
  // New submissions show up by themselves. Paused while a request is open or being decided.
  useRefresh(() => {
    if (!open && !busy) load(true);
  });
  // Opens one request with its documents.
  async function show(id) {
    setError("");
    setReason("");
    try {
      setOpen(await getVerification(id));
    } catch (e) {
      setError(requestError(e, t));
    }
  }
  // Approves or rejects. A reason is needed to reject.
  async function decide(decision) {
    if (reason.trim().length < 3) {
      setError(t("Reason must be at least 3 characters."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await decideVerification(open.id, decision, reason.trim(), open.currentSubmissionId);
      setNotice(decision === "APPROVED" ? t("Approved.") : t("Rejected."));
      setOpen(null);
      load();
    } catch (e) {
      // 409 means the user sent new documents or someone else already decided. Reload what is current.
      if (e.status === 409) {
        setError(t("This application was updated. Review it again."));
        try {
          setOpen(await getVerification(open.id));
        } catch (ex) {}
      } else setError(requestError(e, t));
    } finally {
      setBusy(false);
    }
  }
  // Small coloured label with the status.
  const pill = (st) => (
    <span className={"ad-status ad-status--" + (STATUS_CLASS[st] || "grey")}>
      <i />
      {t(st === "PENDING" ? "Pending" : st === "APPROVED" ? "Approved" : st === "REJECTED" ? "Rejected" : st)}
    </span>
  );
  // The reviewer decides on the current attempt only, so only its documents are shown.
  const currentAttempt = open
    ? (open.submissions || []).find((s) => s.id === open.currentSubmissionId) || null
    : null;
  const evidence = currentAttempt ? currentAttempt.evidence || [] : [];
  if (open) {
    const latest = currentAttempt;
    return (
      <div className="ad-page">
        <button type="button" className="vr-back" onClick={() => setOpen(null)}>
          ← {t("Back to list")}
        </button>
        {error && (
          <p className="pj-error" role="alert">
            {error}
          </p>
        )}
        <section className="ad-card vr-sum">
          <div>
            <small>{t("Applicant type")}</small>
            <b>{t(TYPE_TEXT[open.subjectType] || open.subjectType)}</b>
          </div>
          <div>
            <small>{t("Status")}</small>
            {pill(open.status)}
          </div>
          <div>
            <small>{t("Submitted")}</small>
            <b>{when(open.submittedAt || (latest && latest.submittedAt), lang, true)}</b>
          </div>
          <div>
            <small>{t("Account ID")}</small>
            <b className="vr-id" title={open.subjectUserId}>
              {String(open.subjectUserId || "").slice(0, 8)}…
            </b>
          </div>
          <div>
            <small>{t("Documents")}</small>
            <b>{evidence.length}</b>
          </div>
        </section>
        <div className="vr-cols">
          <div className="vr-main">
            <ApplicantCard applicant={open.applicant} />
            <h2 className="vr-docs-h">{t("Documents")}</h2>
            <div className="vr-docs">
              {evidence.length === 0 && <p>{t("No documents were uploaded.")}</p>}
              {evidence.map((ev) => (
                <EvidenceCard key={ev.id} ev={ev} lang={lang} />
              ))}
            </div>
          </div>
          <aside className="ad-card vr-side">
            <h2>{t("Decision")}</h2>
            {open.status === "PENDING" && !open.currentSubmissionId ? (
              <p>{t("Nothing to review yet.")}</p>
            ) : open.status === "PENDING" ? (
              <>
                <label htmlFor="vd-reason">{t("")}</label>
                <textarea
                  id="vd-reason"
                  rows="3"
                  maxLength="2000"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <div className="vr-actions">
                  <button type="button" className="fjd-btn" disabled={busy} onClick={() => decide("APPROVED")}>
                    {t("Approve")}
                  </button>
                  <button
                    type="button"
                    className="fjd-btn vr-reject"
                    disabled={busy}
                    onClick={() => decide("REJECTED")}
                  >
                    {t("Reject")}
                  </button>
                </div>
              </>
            ) : (
              <p>{t("This application has already been decided.")}</p>
            )}
            {(open.decisions || []).length > 0 && (
              <>
                <h2>{t("History")}</h2>
                <ul className="vr-history">
                  {open.decisions.map((d, i) => (
                    <li key={i}>
                      <div className="vr-h__top">
                        {pill(d.resultingStatus)}
                        <span>{when(d.decidedAt, lang, true)}</span>
                      </div>
                      <p>{d.reason}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        </div>
      </div>
    );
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
            onClick={() => setFilter({ status: s })}
          >
            {t(s === "PENDING" ? "Pending" : s === "APPROVED" ? "Approved" : s === "REJECTED" ? "Rejected" : "All")}
          </button>
        ))}
      </div>
      <div className="vr-types" role="group" aria-label={t("Applicant type")}>
        {TYPES.map(([id, label]) => (
          <button
            key={id || "all"}
            type="button"
            aria-pressed={type === id}
            className={type === id ? "is-on" : ""}
            onClick={() => setFilter({ type: id })}
          >
            {t(label)}
          </button>
        ))}
      </div>
      {error && (
        <p className="pj-error" role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {rows === null && <p>{t("Loading…")}</p>}
      {rows && rows.length === 0 && <p className="empty">{t("Nothing to review here.")}</p>}
      {rows && rows.length > 0 && (
        <div className="ad-card">
          <div className="ad-scroll">
            <table className="ad-table">
              <thead>
                <tr>
                  <th>{t("Applicant type")}</th>
                  <th>{t("Account ID")}</th>
                  <th>{t("Submitted")}</th>
                  <th>{t("Status")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} onClick={() => show(r.id)}>
                    <td>{t(TYPE_TEXT[r.subjectType] || r.subjectType)}</td>
                    <td>{String(r.subjectUserId).slice(0, 8)}…</td>
                    <td>{when(r.submittedAt || r.updatedAt, lang, true)}</td>
                    <td>{pill(r.status)}</td>
                    <td>
                      <button type="button" className="fjd-btn" onClick={() => show(r.id)}>
                        {t("Review")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
