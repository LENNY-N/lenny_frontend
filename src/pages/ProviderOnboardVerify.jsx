import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { OnbProgress } from "../components/OnboardingLayout.jsx";
import { fileInfo } from "../data/onboarding.js";
import { useT } from "../utils/language.js";
import { advantages } from "../data/onboardingProvider.js";
import { submitProviderVerification } from "../api/profiles.js";
import { requestError } from "../utils/requestErrors.js";
import IdentityEvidence from "../components/IdentityEvidence.jsx";
import { CERT_TYPES, checkFile, emptyIdentity, identityItems, identityMissing } from "../utils/identityEvidence.js";
// One chosen file with its buttons.
function FileRow({ icon, item, actions }) {
  const t = useT();
  return (
    <div className="ov-file">
      <span className="ov-file__ic">
        <Icon name={icon} size={22} />
      </span>
      <div className="ov-file__body">
        <b>{item.name}</b>
        <small>{t(item.meta)}</small>
      </div>
      <div className="ov-file__btns">{actions}</div>
    </div>
  );
}
// Step 2 of provider onboarding: upload the ID and optional certificates.
export default function ProviderOnboardVerify() {
  const navigate = useNavigate();
  const t = useT();
  const certRef = useRef(null);
  const extraRef = useRef(null);
  const [ident, setIdent] = useState(emptyIdentity());
  const [cert, setCert] = useState(null);
  const [extra, setExtra] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Takes the chosen file after checking it.
  const pick = (setter) => (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const bad = checkFile(file, CERT_TYPES);
    if (bad) return setError(bad);
    setError("");
    setter({ file, ...fileInfo(file) });
  };
  // Sends the documents. If they were already sent, it says they are under review.
  async function submit() {
    const missing = identityMissing(ident);
    if (missing) return setError(missing);
    if (!cert) return setError("Upload your trade certificate.");
    setError("");
    setBusy(true);
    try {
      const items = [...identityItems(ident), { file: cert.file, identifier: "qualification-1", type: "QUALIFICATION" }];
      if (extra) items.push({ file: extra.file, identifier: "qualification-2", type: "QUALIFICATION" });
      await submitProviderVerification(items);
      navigate("/onboarding/provider/availability");
    } catch (ex) {
      const pending = /already.?pending/i.test(ex.code + " " + ex.message);
      setError(pending ? "Your documents are already under review." : requestError(ex, t));
    } finally {
      setBusy(false);
    }
  }
  // One upload box.
  const slot = (item, setItem, ref, icon, title, hint, optional) =>
    item ? (
      <FileRow
        icon={icon}
        item={item}
        actions={
          <>
            {!optional && (
              <button type="button" className="ov-btn" onClick={() => ref.current.click()}>
                {t("Replace")}
              </button>
            )}
            <button type="button" className="ov-btn ov-btn--red" onClick={() => setItem(null)}>
              {t("Remove")}
            </button>
          </>
        }
      />
    ) : (
      <button
        type="button"
        className={"ov-drop" + (optional ? " ov-drop--big" : "")}
        onClick={() => ref.current.click()}
      >
        <Icon name="upload" size={22} />
        <b>{t(title)}</b>
        <small>{t(hint)}</small>
      </button>
    );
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
            <IdentityEvidence value={ident} onChange={setIdent} onError={setError} />
          </section>
          <section className="ov-card">
            <h3 className="ov-h">
              <span>
                <b>2</b>
                {t("Professional Qualifications & Trade Certification")}
              </span>
            </h3>
            <p className="ov-lab">{t("Primary Trade Certificate Upload")}</p>
            {slot(cert, setCert, certRef, "award", "Upload your trade certificate", "PDF, JPG or PNG (max 5 MB)")}
            <input ref={certRef} type="file" accept=".pdf,image/png,image/jpeg" hidden onChange={pick(setCert)} />
            <p className="ov-lab ov-lab--split">
              {t("Secondary / Apprenticeship Document")} <small>{t("Optional")}</small>
            </p>
            {slot(
              extra,
              setExtra,
              extraRef,
              "fileText",
              "Upload Additional Training or Trade Guild License",
              "Add apprenticeship log, OSHA clearance or Guild ID",
              true,
            )}
            <input ref={extraRef} type="file" accept=".pdf,image/png,image/jpeg" hidden onChange={pick(setExtra)} />
          </section>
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
