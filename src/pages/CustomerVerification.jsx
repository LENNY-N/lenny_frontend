import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { useT, useLanguage } from "../utils/language.js";
import { getCustomerVerification, submitCustomerVerification, isSubmitted } from "../api/profiles.js";
import useFileViewer from "../components/FileViewer.jsx";
import { setVerification } from "../utils/verification.js";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
import IdentityEvidence from "../components/IdentityEvidence.jsx";
import { emptyIdentity, identityItems, identityMissing } from "../utils/identityEvidence.js";
import useRefresh from "../utils/useRefresh.js";
// File size in KB or MB.
const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
// Customer verification page: upload an ID, see the status and the reason if it was rejected.
export default function CustomerVerification() {
  const t = useT();
  const [viewer, openFile] = useFileViewer();
  const [lang] = useLanguage();
  const [state, setState] = useState({ loaded: false, v: null });
  const [ident, setIdent] = useState(emptyIdentity());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Loads the current verification. No verification yet means we show the upload form.
  const load = (quiet) =>
    getCustomerVerification()
      .then((v2) => {
        setState({ loaded: true, v: v2 });
        if (v2 && v2.status) setVerification(String(v2.status).toLowerCase());
      })
      .catch((e) => {
        if (quiet === true) return;
        setError(requestError(e, t));
        setState({ loaded: true, v: null });
      });
  useEffect(() => {
    load();
  }, []);
  // The status changes by itself when the admin decides. Paused while documents are being sent.
  useRefresh(() => {
    if (!busy) load(true);
  });
  // Sends the documents.
  async function submit() {
    const missing = identityMissing(ident);
    if (missing) return setError(t(missing));
    setBusy(true);
    setError("");
    try {
      await submitCustomerVerification(identityItems(ident));
      setIdent(emptyIdentity());
      await load();
    } catch (ex) {
      const pending = /already.?pending/i.test(ex.code + " " + ex.message);
      setError(pending ? t("Your documents are already under review.") : requestError(ex, t));
    } finally {
      setBusy(false);
    }
  }
  const v = state.v;
  const status = v ? String(v.status).toUpperCase() : "NONE";
  // Past decisions of the admin.
  const decisions = (v && v.decisions) || [];
  const last = decisions[decisions.length - 1];
  const reason = (v && v.decisionReason) || (last && last.reason) || "";
  // Only the current attempt is shown. Older attempts stay in the history.
  const current = v ? (v.submissions || []).find((s) => s.id === v.currentSubmissionId) || (v.submissions || [])[0] : null;
  const files = current ? current.evidence || [] : [];
  const docs = files.length;
  const waiting = status === "PENDING" && isSubmitted(v);
  return (
    <div className="cv">
      <nav className="av-crumbs">
        <Link to="/home">{t("Home")}</Link> <Icon name="chevronRight" size={11} /> <b>{t("Verify your account")}</b>
      </nav>
      <h1>{t("Verify your account")}</h1>
      <p className="cv-sub">
        {t(
          "Upload your ID and a selfie to get your account approved.",
        )}
      </p>
      {viewer}
      {error && (
        <p className="pj-error" role="alert">
          {t(error)}
        </p>
      )}
      {!state.loaded && <p>{t("Loading…")}</p>}
      {state.loaded && status === "APPROVED" && (
        <section className="cv-card cv-card--ok" role="status">
          <Icon name="checkCircle" size={22} />
          <div>
            <b>{t("Your account is approved.")}</b>
            <p>{t("You can invite providers and post jobs.")}</p>
          </div>
        </section>
      )}
      {state.loaded && waiting && (
        <section className="cv-card cv-card--wait" role="status">
          <Icon name="clock" size={22} />
          <div>
            <b>{t("Your documents are under review.")}</b>
            <p>
              {t("Submitted")} {when(v.submittedAt, lang, true)} · {docs} {t("Documents")}
            </p>
            {files.length > 0 && (
              <ul className="cv-docs">
                {files.map((f) => (
                  <li key={f.id}>
                    <Icon name="fileText" size={16} />
                    <span>
                      {f.originalFilename} <small>{kb(f.sizeBytes)}</small>
                    </span>
                    <button
                      type="button"
                      className="fjd-link"
                      onClick={() =>
                        openFile(f.downloadPath, f.originalFilename).catch(() => setError(t("Could not open the file.")))
                      }
                    >
                      {t("View")}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
      {state.loaded && status === "REJECTED" && (
        <section className="cv-card cv-card--bad" role="status">
          <Icon name="alertTriangle" size={22} />
          <div>
            <b>{t("Your verification was rejected.")}</b>
            {reason && <p>{reason}</p>}
            <p>{t("Submit your documents again.")}</p>
          </div>
        </section>
      )}
      {state.loaded && status !== "APPROVED" && !waiting && (
        <section className="cv-card">
          <IdentityEvidence value={ident} onChange={setIdent} onError={setError} />
          <button type="button" className="fjd-btn cv-submit" onClick={submit} disabled={busy}>
            {t("Submit for review")}
          </button>
        </section>
      )}
    </div>
  );
}
