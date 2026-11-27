import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import { useT, useLanguage } from "../utils/language.js";
import { getCustomerVerification, submitCustomerVerification, isSubmitted } from "../api/profiles.js";
import { openProtectedFile } from "../api/client.js";
import { setVerification } from "../utils/verification.js";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
const MAX_MB = 10;
const TYPES = ["application/pdf", "image/png", "image/jpeg"];
const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
function problem(file) {
  if (!TYPES.includes(file.type)) return "Upload a PDF, JPG or PNG file.";
  if (file.size > MAX_MB * 1048576) return `File is too large. The limit is ${MAX_MB} MB.`;
  return "";
}
export default function CustomerVerification() {
  const t = useT();
  const [lang] = useLanguage();
  const idRef = useRef(null);
  const extraRef = useRef(null);
  const [state, setState] = useState({ loaded: false, v: null });
  const [idDoc, setIdDoc] = useState(null);
  const [extra, setExtra] = useState(null);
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
  const pick = (setter) => (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const bad = problem(file);
    if (bad) return setError(t(bad));
    setError("");
    setter(file);
  };
  async function submit() {
    if (!idDoc) return setError(t("Please upload your government ID document."));
    setBusy(true);
    setError("");
    try {
      const items = [{ file: idDoc, identifier: "identity", type: "Identity evidence" }];
      if (extra) items.push({ file: extra, identifier: "additional", type: "Additional document" });
      await submitCustomerVerification(items);
      setIdDoc(null);
      setExtra(null);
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
  const decisions = (v && v.decisions) || [];
  const last = decisions[decisions.length - 1];
  const reason = (v && v.decisionReason) || (last && last.reason) || "";
  const files = v ? (v.submissions || []).flatMap((s) => s.evidence || []) : [];
  const docs = files.length;
  const waiting = status === "PENDING" && isSubmitted(v);
  const slot = (file, setFile, ref, title, optional) => (
    <div className="cv-slot">
      <p className="cv-lab">
        {t(title)} {optional && <small>{t("Optional")}</small>}
      </p>
      {file ? (
        <div className="cv-file">
          <Icon name="fileText" size={20} />
          <div>
            <b>{file.name}</b>
            <small>{kb(file.size)}</small>
          </div>
          <button type="button" className="fjd-link rm-red" onClick={() => setFile(null)}>
            {t("Remove")}
          </button>
        </div>
      ) : (
        <button type="button" className="cv-drop" onClick={() => ref.current.click()}>
          <Icon name="upload" size={20} />
          <b>{t("Choose a file")}</b>
          <small>{t("PDF, JPG or PNG (max 10 MB)")}</small>
        </button>
      )}
      <input ref={ref} type="file" accept=".pdf,image/png,image/jpeg" hidden onChange={pick(setFile)} />
    </div>
  );
  return (
    <div className="cv">
      <nav className="av-crumbs">
        <Link to="/home">{t("Home")}</Link> <Icon name="chevronRight" size={11} /> <b>{t("Verify your account")}</b>
      </nav>
      <h1>{t("Verify your account")}</h1>
      <p className="cv-sub">
        {t(
          "Upload a government ID so a LENNY administrator can approve your account. Until you are approved you cannot send invitations or post jobs.",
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
          {slot(idDoc, setIdDoc, idRef, "Government ID", false)}
          {slot(extra, setExtra, extraRef, "Additional document", true)}
          <button type="button" className="fjd-btn cv-submit" onClick={submit} disabled={busy}>
            {t("Submit for review")}
          </button>
        </section>
      )}
    </div>
  );
}
