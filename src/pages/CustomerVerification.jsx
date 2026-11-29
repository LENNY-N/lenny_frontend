import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import KycIdentityFields from "../components/KycIdentityFields.jsx";
import { currentRejectionReason, identityEvidence } from "../utils/kyc.js";
import { useT, useLanguage } from "../utils/language.js";
import { getCustomerVerification, submitCustomerVerification, isSubmitted } from "../api/profiles.js";
import { openProtectedFile } from "../api/client.js";
import { setVerification } from "../utils/verification.js";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
const EMPTY_IDENTITY = { type: "", front: null, back: null, selfie: null };
export default function CustomerVerification() {
  const t = useT();
  const [lang] = useLanguage();
  const [state, setState] = useState({ loaded: false, v: null });
  const [identity, setIdentity] = useState(EMPTY_IDENTITY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () =>
    getCustomerVerification()
      .then((v2) => {
        setState({ loaded: true, v: v2 });
        if (v2 && v2.status) setVerification(String(v2.status).toLowerCase());
      })
      .catch((e) => {
        setError(requestError(e, t));
        setState({ loaded: true, v: null });
      });
  useEffect(() => {
    load();
  }, []);
  async function submit() {
    let items;
    try {
      items = identityEvidence(identity);
    } catch (e) {
      setError(t(e.message));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const verification = await submitCustomerVerification(items);
      setIdentity(EMPTY_IDENTITY);
      setState({ loaded: true, v: verification });
      setVerification(verification.status.toLowerCase());
    } catch (ex) {
      const pending = /already.?pending/i.test(ex.code + " " + ex.message);
      setError(pending ? t("Your documents are already under review.") : requestError(ex, t));
    } finally {
      setBusy(false);
    }
  }
  const v = state.v;
  const status = v ? String(v.status).toUpperCase() : "NONE";
  const reason = currentRejectionReason(v);
  const files = v?.submissions?.[0]?.evidence || [];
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
          "Upload your identity document and a selfie for manual review. You can send invitations and post jobs once approved.",
        )}
      </p>
      {error && (
        <p className="pj-error" role="alert">
          {error}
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
                        openProtectedFile(f.downloadPath).catch(() => setError(t("Could not open the file.")))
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
            <p>{t("Please submit your documents again below.")}</p>
          </div>
        </section>
      )}
      {state.loaded && status !== "APPROVED" && !waiting && (
        <section className="cv-card">
          <fieldset className="kyc-fieldset" disabled={busy}>
            <KycIdentityFields value={identity} onChange={setIdentity} onError={(message) => setError(message && t(message))} />
          </fieldset>
          <button type="button" className="fjd-btn cv-submit" onClick={submit} disabled={busy}>
            {t("Submit for review")}
          </button>
        </section>
      )}
    </div>
  );
}
