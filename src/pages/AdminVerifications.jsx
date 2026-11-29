import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useT, useLanguage } from "../utils/language.js";
import { listVerifications, getVerification, decideVerification } from "../api/admin.js";
import EvidenceCard from "../components/EvidenceCard.jsx";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
import { backPolicy, groupEvidence, verificationAttempts } from "../utils/kyc.js";
import { createVerificationReviewLoader, decisionForCurrentAttempt, verificationDecisionTarget } from "../utils/verificationReview.js";
const STATUSES = ["PENDING", "APPROVED", "REJECTED", "ALL"];
const TYPE_TEXT = { PROVIDER: "Provider", SERVICE_PROVIDER: "Provider", CUSTOMER: "Customer" };
const TYPES = [
  ["", "All"],
  ["PROVIDER", "Providers"],
  ["CUSTOMER", "Customers"],
];
const STATUS_CLASS = { PENDING: "peach", APPROVED: "mint", REJECTED: "red" };
const SUPPORT_LABELS = { CV: "CV", QUALIFICATION: "Qualification", WORK_PHOTO: "Work photo" };

function SubmissionEvidence({ submission, lang }) {
  const t = useT();
  const { front, back, selfie, supporting } = groupEvidence(submission);
  const fields = [["Identity front", front], ["Selfie", selfie]];
  if (back || backPolicy(front?.type) === "required") fields.splice(1, 0, ["Identity back", back]);
  return (
    <>
      <h2>{t("Identity Verification")}</h2>
      {front && <p>{t("Identity document type")}: {t(front.type)}</p>}
      {(!front || !selfie) && <p>{t("Legacy or incomplete identity evidence")}</p>}
      <div className="vr-identity">
        {fields.map(([title, item]) => item
          ? <EvidenceCard key={title} ev={item} lang={lang} title={title} />
          : <div className="ev vr-missing" key={title}><b>{t(title)}</b><span>{t("Evidence unavailable")}</span></div>
        )}
      </div>
      {supporting.length > 0 && (
        <>
          <h3>{t("Supporting or legacy documents")}</h3>
          <div className="vr-docs">
            {supporting.map((item) => <EvidenceCard key={item.id} ev={item} lang={lang} title={SUPPORT_LABELS[item.type]} />)}
          </div>
        </>
      )}
    </>
  );
}

function HistoricalAttempt({ submission, lang }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <details onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary>{when(submission.submittedAt, lang, true)}</summary>
      {expanded && <SubmissionEvidence submission={submission} lang={lang} />}
    </details>
  );
}

export default function AdminVerifications() {
  const t = useT();
  const [lang] = useLanguage();
  const [params, setParams] = useSearchParams();
  const status = STATUSES.includes(params.get("status")) ? params.get("status") : "PENDING";
  const type = ["PROVIDER", "CUSTOMER"].includes(params.get("type")) ? params.get("type") : "";
  const setFilter = (next) => {
    closeReview();
    listLoader.cancel();
    const q = { status, type, ...next };
    setParams(Object.fromEntries(Object.entries(q).filter(([, v]) => v)));
  };
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [reviewLoader] = useState(() => createVerificationReviewLoader(getVerification));
  const [listLoader] = useState(() => createVerificationReviewLoader(listVerifications));
  const [detailLoading, setDetailLoading] = useState(false);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    setRows(null);
    listLoader.show({ status: status === "ALL" ? "" : status, subjectType: type, size: 50 },
      (result) => setRows(result.items),
      (e) => {
        setRows([]);
        setError(requestError(e, t));
      });
  }, [listLoader, status, type]);
  useEffect(() => {
    load();
    return () => listLoader.cancel();
  }, [listLoader, load]);
  useEffect(() => {
    closeReview();
    return () => reviewLoader.cancel();
  }, [reviewLoader, status, type]);
  function closeReview() {
    reviewLoader.cancel();
    setOpen(null);
    setBusy(false);
    setDetailLoading(false);
    setDraft(null);
    setError("");
  }
  function show(id) {
    closeReview();
    setDetailLoading(true);
    reviewLoader.show(id, (verification) => {
      setOpen(verification);
      setDetailLoading(false);
    }, (e) => {
      setError(requestError(e, t));
      setDetailLoading(false);
    });
  }
  function chooseDecision(decision) {
    const target = verificationDecisionTarget(open);
    if (!target || busy) return;
    setDraft({ ...target, decision, reason: draft?.reason ?? "" });
    setError("");
  }
  async function decide(event) {
    event.preventDefault();
    const submitted = decisionForCurrentAttempt(open, draft);
    if (busy || !submitted) return;
    const reason = submitted.reason.trim();
    if (reason.length < 3) {
      setError(t("Write a reason of at least 3 characters."));
      return;
    }
    await reviewLoader.submit(open, submitted,
      (decision) => decideVerification(decision.verificationId, decision.decision, reason, decision.submissionId),
      {
        onStart: () => {
          setBusy(true);
          setError("");
        },
        onSuccess: (decision) => {
          setNotice(decision.decision === "APPROVED" ? t("Approved.") : t("Rejected."));
          closeReview();
          load();
        },
        onError: (e) => {
          if (e.status === 409) closeReview();
          setError(requestError(e, t));
        },
        onFinish: () => setBusy(false),
      });
  }
  const pill = (st) => (
    <span className={"ad-status ad-status--" + (STATUS_CLASS[st] || "grey")}>
      <i />
      {t(st === "PENDING" ? "Pending" : st === "APPROVED" ? "Approved" : st === "REJECTED" ? "Rejected" : st)}
    </span>
  );
  const { current: latest, previous: history } = verificationAttempts(open);
  if (open) {
    return (
      <div className="ad-page">
        <button type="button" className="vr-back" disabled={busy} onClick={closeReview}>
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
            <b>{open.subjectUserId}</b>
          </div>
          <div>
            <small>{t("Documents")}</small>
            <b>{latest?.evidence?.length || 0}</b>
          </div>
        </section>
        <div className="vr-cols">
          <div className="vr-submission">
            {latest ? <SubmissionEvidence submission={latest} lang={lang} /> : <p>{t("No documents were uploaded.")}</p>}
            {history.length > 0 && (
              <section className="vr-attempts">
                <h2>{t("Previous submissions")}</h2>
                {history.map((attempt) => (
                  <HistoricalAttempt key={attempt.id} submission={attempt} lang={lang} />
                ))}
              </section>
            )}
          </div>
          <aside className="ad-card vr-side">
            <h2>{t("Decision")}</h2>
            {open.status === "PENDING" && latest ? (
              <form onSubmit={decide}>
                <div className="vr-actions">
                  <button type="button" className="fjd-btn" disabled={busy} aria-pressed={draft?.decision === "APPROVED"}
                    onClick={() => chooseDecision("APPROVED")}>
                    {t("Approve")}
                  </button>
                  <button
                    type="button"
                    className="fjd-btn vr-reject"
                    disabled={busy}
                    aria-pressed={draft?.decision === "REJECTED"}
                    onClick={() => chooseDecision("REJECTED")}
                  >
                    {t("Reject")}
                  </button>
                </div>
                {draft && (
                  <div className="kyc-fields vr-decision">
                    <label htmlFor="vd-reason">{t(draft.decision === "REJECTED" ? "Rejection reason" : "Reason")}</label>
                    <textarea
                      id="vd-reason"
                      rows="3"
                      maxLength="2000"
                      minLength="3"
                      required
                      disabled={busy}
                      value={draft.reason}
                      onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
                    />
                    <button type="submit" className="fjd-btn" disabled={busy}>
                      {t(draft.decision === "REJECTED" ? "Confirm rejection" : "Confirm approval")}
                    </button>
                  </div>
                )}
              </form>
            ) : (
              <p>{t(latest ? "This application has already been decided." : history.length ? "No current submission can be identified." : "No documents were uploaded.")}</p>
            )}
            {(open.decisions || []).length > 0 && (
              <>
                <h2>{t("History")}</h2>
                <ul className="vr-history">
                  {open.decisions.map((d, i) => (
                    <li key={i}>
                      {when(d.decidedAt, lang, true)} · {pill(d.resultingStatus)}
                      <br />
                      {d.reason}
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
      {detailLoading && <p role="status">{t("Loading…")}</p>}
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
                      <button type="button" className="fjd-btn" onClick={(event) => { event.stopPropagation(); show(r.id); }}>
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
