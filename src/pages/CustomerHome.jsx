import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import VerificationBanner from "../components/VerificationBanner.jsx";
import useVerification from "../utils/verification.js";
import useAuth from "../utils/auth.js";
import { useT, useLanguage } from "../utils/language.js";
import { getCategories } from "../api/profiles.js";
import { listRequests } from "../api/requests.js";
import { requestStatus, budgetText, joinMeta, titleText, when } from "../utils/jobText.js";
import useRefresh from "../utils/useRefresh.js";
// Customer home: greeting, quick actions, categories and recent jobs from the backend.
export default function CustomerHome() {
  const t = useT();
  const [lang] = useLanguage();
  const [account] = useAuth();
  const [verification] = useVerification();
  const approved = verification === "approved";
  const [cats, setCats] = useState([]);
  const [jobs, setJobs] = useState(null);
  const name = ((account && account.name) || "").split(" ")[0];
  // Category name in the chosen language.
  const catName = (c) => (lang === "am" ? c.name.am || c.name.en : c.name.en || c.name.am);
  // Loads the categories and the latest jobs. A quiet load keeps what is on screen if the backend does not answer.
  function load(quiet) {
    if (!quiet)
      getCategories()
        .then(setCats)
        .catch(() => {});
    listRequests(0, 3)
      .then((p) => setJobs(p.items))
      .catch(() => {
        if (!quiet) setJobs([]);
      });
  }
  useEffect(() => {
    load(false);
  }, []);
  useRefresh(() => load(true));
  return (
    <div className="cust-container">
      <VerificationBanner who="customer" action="send invitations or post jobs" />
      <section className="cust-section cust-welcome">
        <div>
          <h1>{name ? `${t("Welcome")}, ${name}` : t("Welcome")}</h1>
          <p>{t("What service do you need today?")}</p>
        </div>
      </section>
      <section className="cust-section cust-actions">
        <article className="cust-action">
          <div>
            <h2>{t("Find a Provider")}</h2>
            <p>
              {t(
                "Browse skilled professionals, view verified credentials, and invite the right provider directly to your job.",
              )}
            </p>
          </div>
          <Link to="/providers" className="cust-btn">
            {t("Find Providers")}
          </Link>
        </article>
        <article className="cust-action">
          <div>
            <h2>{t("Post a Job")}</h2>
            <p>
              {t("Describe what you need done in minutes and receive proposals from Approved local professionals.")}
            </p>
          </div>
          <Link
            to="/post-job"
            className={approved ? "cust-btn" : "cust-btn vg-locked"}
            aria-disabled={!approved}
            tabIndex={approved ? 0 : -1}
          >
            {t("Post a Job")}
          </Link>
        </article>
      </section>
      <section className="cust-section">
        <div className="cust-head">
          <h2 className="cust-h2">{t("My Jobs")}</h2>
          <Link to="/jobs" className="cust-link">
            {t("View all")}
          </Link>
        </div>
        {jobs === null && <p>{t("Loading…")}</p>}
        {jobs && jobs.length === 0 && <p className="cust-sub">{t("No jobs yet.")}</p>}
        <div className="cust-jobs">
          {(jobs || []).map((j) => (
            <article key={j.id} className="cust-job">
              <div className="cust-job__badges">
                <span className="cust-chip">{requestStatus(j, t)}</span>
              </div>
              <h3 className="cust-job__title">{titleText(j, 100)}</h3>
              <p className="cust-job__loc">{joinMeta(j.generalArea, when(j.preferredDate, lang), budgetText(j))}</p>
              <Link to={`/jobs/${j.id}`} className="cust-job__more">
                {t("View details")} <span aria-hidden="true">→</span>
              </Link>
            </article>
          ))}
        </div>
      </section>
      <section className="cust-section cust-section--last">
        <div className="cust-head cust-head--end">
          <div>
            <h2 className="cust-h2">{t("Browse Services")}</h2>
          </div>
        </div>
        <div className="cust-cats">
          {cats.length === 0 && <p className="cust-sub">{t("No service categories yet.")}</p>}
          {cats.map((c) => (
            <Link key={c.id} to={`/providers?category=${encodeURIComponent(c.name.en)}`} className="cust-cat">
              <span className="cust-cat__left">{catName(c)}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
