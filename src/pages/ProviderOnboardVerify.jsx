import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { OnbProgress } from "../components/OnboardingLayout.jsx";
import { useT } from "../utils/language.js";
import { advantages } from "../data/onboardingProvider.js";
import { submitProviderVerification } from "../api/profiles.js";
import { requestError } from "../utils/requestErrors.js";
import IdentityEvidence from "../components/IdentityEvidence.jsx";
import { emptyIdentity } from "../utils/identityEvidence.js";
import { providerVerificationItems } from "../utils/providerEvidence.js";
import SupportingEvidenceUpload from "../components/SupportingEvidenceUpload.jsx";
// Step 2 of provider onboarding: upload the ID and optional certificates.
export default function ProviderOnboardVerify() {
  const navigate = useNavigate();
  const t = useT();
  const [ident, setIdent] = useState(emptyIdentity());
  const [supporting, setSupporting] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Sends the documents. If they were already sent, it says they are under review.
  async function submit() {
    let items;
    try { items = providerVerificationItems(ident, supporting); }
    catch (failure) { setError(failure.message); return; }
    setError("");
    setBusy(true);
    try {
      await submitProviderVerification(items);
      navigate("/onboarding/provider/availability");
    } catch (ex) {
      const pending = /already.?pending/i.test(ex.code + " " + ex.message);
      setError(pending ? "Your documents are already under review." : requestError(ex, t));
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
        </div>
      </div>
      {error && (
        <p className="op-alert" role="alert">
          <Icon name="alertTriangle" size={16} />
          {t(error)}
        </p>
      )}
      <div className="ov-grid">
        <div className="ov-left">
          <section className="ov-card">
            <h3 className="ov-h">
              <span>
                <b>1</b>
                {t("Identity Document Submission")}
              </span>
            </h3>
            <IdentityEvidence value={ident} onChange={setIdent} onError={setError} disabled={busy} />
          </section>
          <SupportingEvidenceUpload value={supporting} onChange={setSupporting} identityType={ident.type} onError={setError} disabled={busy} />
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
                "Your documents are stored securely.",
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
                "Your documents are private. Customers never see them.",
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
          <button type="button" className="ov-submit" onClick={submit} disabled={busy}>
            {t("ob.submitReview")}
            <Icon name="arrowRight" size={15} />
          </button>
        </div>
        <p className="ov-skip">
          <span>
            <Icon name="info" size={14} />
            {t(
              "You can verify later. Until you're Approved, you can't send proposals or receive invitations.",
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
