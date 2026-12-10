import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useT, useLanguage } from "../utils/language.js";
import { listVerifications, getVerification, decideVerification } from "../api/admin.js";
import { AccountLink, Pager } from "../components/AdminUI.jsx";
import { tableNavigation } from "../utils/tableNavigation.js";
import Icon from "../components/Icon.jsx";
import EvidenceCard from "../components/EvidenceCard.jsx";
import { verificationDocuments } from "../utils/providerEvidence.js";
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
  const page = Math.max(0, Number.parseInt(params.get("page"),10) || 0);
  const setPage = value => { const next=new URLSearchParams(params); if(value) next.set("page",value); else next.delete("page"); next.delete("verificationId"); setParams(next); };
  const [hasNext,setHasNext]=useState(false);
  const [open, setOpen] = useState(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  // A quiet load keeps the list on screen and ignores a failed answer.
  const load = useCallback(
    (quiet) => {
      if (quiet !== true) setRows(null);
      listVerifications({ status: status === "ALL" ? "" : status, subjectType: type, page, size: 20 })
        .then((p) => {setRows(p.items);setHasNext(p.hasNext);})
        .catch((e) => {
          if (quiet === true) return;
          setRows([]);
          setError(requestError(e, t));
        });
    },
    [status, type, page],
  );
  useEffect(() => {
    load();
  }, [load]);
  // New submissions show up by themselves. Paused while a request is open or being decided.
  useRefresh(() => {
    if (!open && !busy) load(true);
  });
  const verificationId = params.get("verificationId");
  const returnTo = params.get("returnTo");
  const accountReturn = returnTo && /^\/admin\/accounts\/[0-9a-f-]+(?:\?|$)/i.test(returnTo) ? returnTo : null;
  useEffect(() => {
    setOpen(null); setReason(""); setError("");
    if (!verificationId) return;
    let live = true;
    getVerification(verificationId).then(r => live && setOpen(r)).catch(e => live && setError(requestError(e,t)));
    return () => { live = false; };
  }, [verificationId]);
  // Opens one request with its documents.
  function show(id) { const next=new URLSearchParams(params); next.set("verificationId",id); setParams(next); }
  function closeDetail() { const next=new URLSearchParams(params);next.delete("verificationId");next.delete("returnTo");setParams(next);setOpen(null); }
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
      closeDetail();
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
    <span className={"admin-status admin-status--" + (STATUS_CLASS[st] || "grey")}>
      <i />
      {t(st === "PENDING" ? "Pending" : st === "APPROVED" ? "Approved" : st === "REJECTED" ? "Rejected" : st)}
    </span>
  );
  // The reviewer decides on the current attempt only, so only its documents are shown.
  const currentAttempt = open
    ? (open.submissions || []).find((s) => s.id === open.currentSubmissionId) || null
    : null;
  const evidence = verificationDocuments(currentAttempt?.evidence || []);
  if (open) {
    const latest = currentAttempt;
    return (
      <div className="admin-page au-verification-detail">
        <nav className="au-verification-nav" aria-label={t("Back navigation")}>
        {accountReturn && <Link to={accountReturn}>← {t("Back to account")}</Link>}
        <button type="button" className="vr-back" onClick={closeDetail}>
          ← {t("Back to list")}
        </button></nav>
        {error && (
          <p className="pj-error" role="alert">
            {error}
          </p>
        )}
        <section className="admin-card vr-sum">
          <div className="au-applicant-heading"><span className="au-section-icon"><Icon name={open.subjectType === "PROVIDER" ? "briefcase" : "user"} size={22}/></span><div><p>{t("Identity application")}</p><h2>{open.applicant?.fullName || t(TYPE_TEXT[open.subjectType] || open.subjectType)}</h2></div></div>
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
            <AccountLink id={open.subjectUserId}/>
          </div>
          <div>
            <small>{t("Documents")}</small>
            <b>{evidence.length}</b>
          </div>
        </section>
        <div className="vr-cols">
          <section className="admin-card au-current-evidence"><div className="au-evidence-heading"><h2>{t("Current submission")}</h2><span>{evidence.length} {t("Documents")}</span></div><p className="au-tools-hint">{t("Select a document to view it at full size.")}</p><div className="vr-docs">
            {evidence.length === 0 && <p>{t("No documents were uploaded.")}</p>}
            {evidence.map((ev) => (
              <EvidenceCard key={ev.id} ev={ev} lang={lang} />
            ))}
          </div></section>
          <aside className="admin-card vr-side">
            <div className="au-section-heading"><Icon name="shieldCheck" size={20}/><h2>{t("Review decision")}</h2></div>
            {open.status === "PENDING" && !open.currentSubmissionId ? (
              <p>{t("Nothing to review yet.")}</p>
            ) : open.status === "PENDING" ? (
              <>
                <label htmlFor="vd-reason">{t("Decision reason")}</label>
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
                      <div className="au-decision-event">{pill(d.resultingStatus)}<time>{when(d.decidedAt, lang, true)}</time><p>{d.reason}</p></div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        </div>
        <section className="admin-card">
          <h2>{t("Submission history")}</h2>
          {(open.submissions || []).filter(s => s.id !== open.currentSubmissionId).map(submission => (
            <details key={submission.id}>
              <summary>{when(submission.submittedAt, lang, true)} · {verificationDocuments(submission.evidence).length} {t("Documents")}</summary>
              <p>{t("Historical submission — decisions apply only to the current submission.")}</p>
              <div className="vr-docs">{verificationDocuments(submission.evidence).map(ev => <EvidenceCard key={ev.id} ev={ev} lang={lang} />)}</div>
            </details>
          ))}
          {(open.submissions || []).filter(s => s.id !== open.currentSubmissionId).length === 0 && <p>{t("No previous submissions.")}</p>}
        </section>
      </div>
    );
  }
  return (
    <div className="admin-page">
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
      <Pager page={page} setPage={setPage} hasNext={hasNext} busy={rows===null || busy}/>
      {rows && rows.length > 0 && (
        <div className="admin-card">
          <div className="admin-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{t("Applicant type")}</th>
                  <th>{t("Account ID")}</th>
                  <th>{t("Submitted")}</th>
                  <th>{t("Status")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} {...tableNavigation(() => show(r.id), busy)}>
                    <td>{t(TYPE_TEXT[r.subjectType] || r.subjectType)}</td>
                    <td>{String(r.subjectUserId).slice(0, 8)}…</td>
                    <td>{when(r.submittedAt || r.updatedAt, lang, true)}</td>
                    <td>{pill(r.status)}</td>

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
