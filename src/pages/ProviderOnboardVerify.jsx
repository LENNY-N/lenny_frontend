import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { OnbProgress } from "../components/OnboardingLayout.jsx";
import { fileInfo } from "../data/onboarding.js";
import { useT } from "../utils/language.js";
import { advantages } from "../data/onboardingProvider.js";
import { submitProviderVerification } from "../api/profiles.js";
const MAX_MB = 10;
const TYPES = ["application/pdf", "image/png", "image/jpeg"];
function problem(file) {
  if (!TYPES.includes(file.type)) return "Upload a PDF, JPG or PNG file.";
  if (file.size > MAX_MB * 1048576) return `File is too large. The limit is ${MAX_MB} MB.`;
  return "";
}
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
export default function ProviderOnboardVerify() {
  const navigate = useNavigate();
  const t = useT();
  const idRef = useRef(null);
  const certRef = useRef(null);
  const extraRef = useRef(null);
  const [idDoc, setIdDoc] = useState(null);
  const [cert, setCert] = useState(null);
  const [extra, setExtra] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pick = (setter) => (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const bad = problem(file);
    if (bad) return setError(bad);
    setError("");
    setter({ file, ...fileInfo(file) });
  };
  async function submit() {
    if (!idDoc) return setError("Please upload your government ID document.");
    if (!cert) return setError("Please upload your primary trade certificate.");
    setError("");
    setBusy(true);
    try {
      const items = [
        { file: idDoc.file, identifier: "identity", type: "Identity evidence" },
        { file: cert.file, identifier: "qualification", type: "Professional qualification" },
      ];
      if (extra) items.push({ file: extra.file, identifier: "additional", type: "Additional document" });
      await submitProviderVerification(items);
      navigate("/onboarding/provider/availability");
    } catch (ex) {
      const pending = /already.?pending/i.test(ex.code + " " + ex.message);
      setError(pending ? "Your documents are already under review." : ex.message);
    } finally {
      setBusy(false);
    }
  }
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
            {t("STEP 2 OF 4 — VERIFICATION")}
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
            <p className="ov-lab">{t("Uploaded Government Document")}</p>
            {slot(idDoc, setIdDoc, idRef, "fileText", "Upload your government ID", "PDF, JPG or PNG (max 10 MB)")}
            <input ref={idRef} type="file" accept=".pdf,image/png,image/jpeg" hidden onChange={pick(setIdDoc)} />
          </section>
          <section className="ov-card">
            <h3 className="ov-h">
              <span>
                <b>2</b>
                {t("Professional Qualifications & Trade Certification")}
              </span>
            </h3>
            <p className="ov-lab">{t("Primary Trade Certificate Upload")}</p>
            {slot(cert, setCert, certRef, "award", "Upload your trade certificate", "PDF, JPG or PNG (max 10 MB)")}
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
                "Your government identification and qualification records are stored in an encrypted compliance vault. They are strictly private and will never be shown to customers or appear on your public profile.",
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
