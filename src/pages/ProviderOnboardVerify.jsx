import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { OnbProgress } from "../components/OnboardingLayout.jsx";
import { useT } from "../utils/language.js";
import { advantages } from "../data/onboardingProvider.js";
import KycIdentityFields, { KycFileField } from "../components/KycIdentityFields.jsx";
import { getProviderVerification, isSubmitted, submitProviderVerification } from "../api/profiles.js";
import { currentRejectionReason, identityEvidence } from "../utils/kyc.js";
import { requestError } from "../utils/requestErrors.js";
import { setVerification } from "../utils/verification.js";

const SUPPORT_FIELDS = [
  { identifier: "cv", type: "CV", label: "CV" },
  { identifier: "qualification-1", type: "QUALIFICATION", label: "Primary Trade Certificate Upload" },
  { identifier: "qualification-2", type: "QUALIFICATION", label: "Secondary / Apprenticeship Document" },
  { identifier: "work-photo-1", type: "WORK_PHOTO", label: "Work photo" },
];

export default function ProviderOnboardVerify() {
  const navigate = useNavigate();
  const t = useT();
  const [identity, setIdentity] = useState({ type: "", front: null, back: null, selfie: null });
  const [support, setSupport] = useState({});
  const [verification, setCurrentVerification] = useState(undefined);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    getProviderVerification().then((value) => {
      if (active) setCurrentVerification(value);
    }).catch((ex) => {
      if (active) setError(requestError(ex, t));
    });
    return () => { active = false; };
  }, []);
  const waiting = verification?.status === "PENDING" && isSubmitted(verification);
  const approved = verification?.status === "APPROVED";
  const canSubmit = verification !== undefined && !waiting && !approved;
  const reason = currentRejectionReason(verification);
  const fieldError = (message) => setError(message && t(message));
  async function submit() {
    let items;
    try {
      items = identityEvidence(identity);
    } catch (ex) {
      fieldError(ex.message);
      return;
    }
    for (const { identifier, type } of SUPPORT_FIELDS) {
      if (support[identifier]) items.push({ file: support[identifier], identifier, type });
    }
    setError("");
    setBusy(true);
    try {
      const result = await submitProviderVerification(items);
      setVerification(result.status.toLowerCase());
      navigate("/onboarding/provider/availability");
    } catch (ex) {
      const pending = /already.?pending/i.test(ex.code + " " + ex.message);
      setError(pending ? t("Your documents are already under review.") : requestError(ex, t));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ov">
      <section className="ov-top">
        <div className="ov-top__row">
          <h2>
            <span>2</span>
            {t("STEP 2 OF 4: VERIFICATION")}
          </h2>
        </div>
        <OnbProgress current={2} />
      </section>
      <div className="ov-headrow">
        <div>
          <small className="ov-eyebrow">{t("TRUST & REGULATORY STANDARDS")}</small>
          <h1>{t("ob.verifyTitle")}</h1>
          <p>{t("Submit your credentials for review by the LENNY administrative vetting desk in Addis Ababa.")}</p>
        </div>
      </div>
      {error && (
        <p className="op-alert" role="alert">
          <Icon name="alertTriangle" size={16} />
          {error}
        </p>
      )}
      {verification === undefined && !error && <p>{t("Loading…")}</p>}
      {waiting && <p role="status">{t("Your documents are under review.")}</p>}
      {approved && <p role="status">{t("Your account is approved.")}</p>}
      {verification?.status === "REJECTED" && (
        <section className="cv-card cv-card--bad" role="status">
          <Icon name="alertTriangle" size={22} />
          <div>
            <b>{t("Your verification was rejected.")}</b>
            {reason && <p>{reason}</p>}
            <p>{t("Please submit your documents again below.")}</p>
          </div>
        </section>
      )}
      <div className="ov-grid">
        <div className="ov-left">
          {canSubmit && (
            <fieldset className="kyc-fieldset kyc-provider-fields" disabled={busy}>
              <section className="ov-card">
                <h3 className="ov-h">{t("Identity Verification")}</h3>
                <KycIdentityFields value={identity} onChange={setIdentity} onError={fieldError} />
              </section>
              <section className="ov-card">
                <h3 className="ov-h">{t("Supporting documents")}</h3>
                {SUPPORT_FIELDS.map(({ identifier, label }) => (
                  <KycFileField
                    key={identifier}
                    label={label}
                    value={support[identifier]}
                    onChange={(file) => setSupport((current) => ({ ...current, [identifier]: file }))}
                    onError={fieldError}
                    supportsPdf
                    optional
                  />
                ))}
              </section>
            </fieldset>
          )}
        </div>
        <aside className="ov-side">
          <section className="ov-card">
            <h3 className="ov-side__h">{t("Approved Provider Advantages")}</h3>
            <ul className="ov-adv">
              {advantages.map((a) => (
                <li key={a.t}>
                  <Icon name="checkCircle" size={17} />
                  <div>
                    <b>{a.t}</b>
                    <span>{a.d}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section className="ov-protect">
            <h4>
              <Icon name="shieldCheck" size={14} />
              {t("ETHIOPIAN DATA PROTECTION")}
            </h4>
            <p>
              {t(
                "All document assets are stored in accordance with regional consumer privacy ordinances. Documents are isolated from standard marketplace APIs.",
              )}
            </p>
          </section>
        </aside>
      </div>
      <div className="ov-info">
        <section>
          <span>
            <Icon name="lock" size={16} />
          </span>
          <div>
            <h4>{t("Privacy First Vault Guarantee")}</h4>
            <p>
              {t(
                "Your verification documents are available to you and authorized administrators.",
              )}
            </p>
          </div>
        </section>
        <section>
          <span className="ov-info__peach">
            <Icon name="hourglass" size={16} />
          </span>
          <div>
            <h4>{t("Pending Review Workflow")}</h4>
            <p>
              {t(
                'Your account will show "Pending" after you submit. An administrator then sets it to Approved or Rejected. Verification is an internal LENNY check, not a background check. You will continue to configure your service rates and schedule while vetting occurs in the background.',
              )}
            </p>
          </div>
        </section>
      </div>
      <div className="ov-actions">
        <div className="ov-actions__row">
          <Link to="/onboarding/provider/profile" className="ov-back">
            <Icon name="arrowLeft" size={14} />
            {t("common.back")}
          </Link>
          {canSubmit && (
            <button type="button" className="ov-submit" onClick={submit} disabled={busy}>
              {t("ob.submitReview")}
              <Icon name="arrowRight" size={15} />
            </button>
          )}
        </div>
        <p className="ov-skip">
          <span>
            <Icon name="info" size={14} />
            {t(
              "You can finish verification later. Until you are Approved you can browse jobs and edit your profile, but you cannot send proposals or receive invitations.",
            )}
          </span>
          <Link to="/onboarding/provider/availability">{t("SKIP FOR NOW")}</Link>
          <i />
          <Link to="/provider">{t("SAVE & EXIT")}</Link>
        </p>
      </div>
    </div>
  );
}
