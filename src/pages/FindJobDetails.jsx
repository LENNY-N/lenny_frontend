import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ProposalForm from "../components/ProposalForm.jsx";
import CustomerCard from "../components/CustomerCard.jsx";
import VerificationBanner from "../components/VerificationBanner.jsx";
import { useT, useLanguage } from "../utils/language.js";
import { getCategories, categoryOptions } from "../api/profiles.js";
import { getJob } from "../api/providerJobs.js";
import { requestError } from "../utils/requestErrors.js";
import { budgetText, when } from "../utils/jobText.js";
import useRefresh from "../utils/useRefresh.js";
import { clock } from "../utils/time.js";
// Job page for providers. The exact address is not shown here, only after the booking.
export default function FindJobDetails() {
  const { id } = useParams();
  const t = useT();
  const [lang] = useLanguage();
  const [job, setJob] = useState(null);
  const [cats, setCats] = useState([]);
  const [error, setError] = useState("");
  // Loads the job. A quiet load keeps what is on screen if the backend does not answer.
  function load(quiet) {
    getJob(id)
      .then(setJob)
      .catch((e) => {
        if (!quiet) setError(requestError(e, t));
      });
  }
  useEffect(() => {
    getCategories()
      .then(setCats)
      .catch(() => {});
    load(false);
  }, [id]);
  useRefresh(() => load(true));
  if (!job) {
    return (
      <div className="fjd">
        <div className="fjd-wrap">
          {error ? (
            <>
              <h1 className="fjd-title">{t("Job not found")}</h1>
              <p role="alert">{error}</p>
              <Link to="/find-jobs" className="fjd-link">
                {t("Back to Find Jobs")}
              </Link>
            </>
          ) : (
            <p>{t("Loading…")}</p>
          )}
        </div>
      </div>
    );
  }
  const cat = (categoryOptions(cats, lang).find((o) => o.id === job.categoryId) || {}).label || t("Service");
  return (
    <div className="fjd">
      <div className="fjd-wrap">
        <nav className="fjd-crumbs" aria-label={t("Breadcrumb")}>
          <Link to="/find-jobs">{t("Find Jobs")}</Link>
          <span>›</span>
          <b>{cat}</b>
        </nav>
        <VerificationBanner who="provider" action="send proposals" />
        <header className="fjd-head">
          <span className="fjd-chip">{cat}</span>
          <h1 className="fjd-title">{job.title || cat}</h1>
          <p className="fjd-meta">
            {t("Posted")} {when(job.publishedAt, lang)}
          </p>
        </header>
        <div className="fjd-grid">
          <section className="fjd-card">
            <CustomerCard url={job.customerProfileUrl} fallbackName={job.customerName} />
            <h3 className="fjd-label">{t("Job Description")}</h3>
            <p className="fjd-desc">"{job.description}"</p>
            <div className="fjd-boxes">
              <div className="fjd-box">
                <h3 className="fjd-label">{t("Location:")}</h3>
                <b>{job.generalArea}</b>
                <span className="fjd-tag">{t("Exact address after booking confirmation")}</span>
              </div>
              <div className="fjd-box">
                <h3 className="fjd-label">{t("Preferred Date")}</h3>
                <b>{when(job.preferredDate, lang)}</b>
                {job.preferredStartTime && (
                  <span>
                    {clock(job.preferredStartTime)} – {clock(job.preferredEndTime)}
                  </span>
                )}
              </div>
              <div className="fjd-box">
                <h3 className="fjd-label">{t("Est. Service Budget:")}</h3>
                <b className="fjd-money">{budgetText(job) || t("Not specified")}</b>
              </div>
            </div>
            {job.specialInstructions && (
              <>
                <h3 className="fjd-label">{t("Additional Instructions")}</h3>
                <p className="fjd-note">{job.specialInstructions}</p>
              </>
            )}
            {(job.attachments || []).length > 0 && (
              <>
                <h3 className="fjd-label">{t("Photos / Attachments")}</h3>
                <ul>
                  {job.attachments.map((a) => (
                    <li key={a.id}>{a.originalFilename}</li>
                  ))}
                </ul>
              </>
            )}
          </section>
          <aside>
            <ProposalForm requestId={job.requestId} existing={job.myProposal} categoryId={job.categoryId} />
          </aside>
        </div>
      </div>
    </div>
  );
}
