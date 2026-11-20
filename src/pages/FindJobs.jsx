import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import VerificationBanner from "../components/VerificationBanner.jsx";
import { useT, useLanguage } from "../utils/language.js";
import { getCategories, categoryOptions } from "../api/profiles.js";
import { listJobs } from "../api/providerJobs.js";
import { requestError } from "../utils/requestErrors.js";
import { budgetText, when } from "../utils/jobText.js";
export default function FindJobs() {
  const t = useT();
  const [lang] = useLanguage();
  const [cats, setCats] = useState([]);
  const [data, setData] = useState({ items: [], page: -1, hasNext: false, loaded: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function more(reset) {
    setBusy(true);
    setError("");
    listJobs(reset ? 0 : data.page + 1)
      .then((p) =>
        setData((d) => ({
          items: reset ? p.items : [...d.items, ...p.items],
          page: p.page,
          hasNext: p.hasNext,
          loaded: true,
        })),
      )
      .catch((e) => {
        setError(requestError(e, t));
        setData((d) => ({ ...d, loaded: true }));
      })
      .finally(() => setBusy(false));
  }
  useEffect(() => {
    getCategories()
      .then(setCats)
      .catch(() => {});
    more(true);
  }, []);
  const label = (id) => (categoryOptions(cats, lang).find((o) => o.id === id) || {}).label || t("Service");
  return (
    <div className="fjl">
      <VerificationBanner who="provider" action="send proposals" />
      <h1>{t("Find Jobs")}</h1>
      <p className="fjl-sub">
        {t("Open jobs from customers across Addis Ababa. Only Approved providers can send proposals.")}
      </p>
      {error && (
        <p className="pj-error" role="alert">
          {error}
        </p>
      )}
      {data.loaded && !error && data.items.length === 0 && (
        <p>{t("No open jobs match your categories and service area right now.")}</p>
      )}
      <div className="fjl-list">
        {data.items.map((j) => (
          <article key={j.requestId} className="fjl-card">
            <div>
              <span className="fjd-chip">{label(j.categoryId)}</span>
              <h2>{j.description.length > 90 ? j.description.slice(0, 90) + "…" : j.description}</h2>
              <p>
                {j.generalArea} · {when(j.preferredDate, lang)}
                {j.urgency === "URGENT" ? " · " + t("Urgent") : ""}
              </p>
            </div>
            <div className="fjl-right">
              <b>{budgetText(j)}</b>
              <Link to={`/find-jobs/${j.requestId}`} className="fjd-btn">
                {t("View Job")}
              </Link>
            </div>
          </article>
        ))}
      </div>
      {data.hasNext && (
        <button type="button" className="fjd-btn" onClick={() => more(false)} disabled={busy}>
          {busy ? t("Loading…") : t("Load more")}
        </button>
      )}
    </div>
  );
}
