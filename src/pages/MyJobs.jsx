import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useT, useLanguage } from "../utils/language.js";
import { getCategories, categoryOptions } from "../api/profiles.js";
import { listRequests, listBookings } from "../api/requests.js";
import { requestError } from "../utils/requestErrors.js";
import { requestStatus, BOOKING_TEXT, when, money, budgetText } from "../utils/jobText.js";
const FILTERS = ["ALL", "DRAFT", "AWAITING_POSTING_FEE", "OPEN", "PROVIDER_SELECTED", "CANCELLED"];
const FILTER_TEXT = {
  ALL: "All",
  DRAFT: "Draft",
  AWAITING_POSTING_FEE: "Awaiting posting fee",
  OPEN: "Open",
  PROVIDER_SELECTED: "Provider selected",
  CANCELLED: "Cancelled",
};
export default function MyJobs() {
  const t = useT();
  const [lang] = useLanguage();
  const [tab, setTab] = useState("jobs");
  const [filter, setFilter] = useState("ALL");
  const [cats, setCats] = useState([]);
  const [jobs, setJobs] = useState({ items: [], page: -1, hasNext: false, loaded: false });
  const [books, setBooks] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const label = (id) => (categoryOptions(cats, lang).find((o) => o.id === id) || {}).label || t("Service");
  function more(reset) {
    setBusy(true);
    setError("");
    const next = reset ? 0 : jobs.page + 1;
    listRequests(next)
      .then((p) =>
        setJobs((j) => ({
          items: reset ? p.items : [...j.items, ...p.items],
          page: p.page,
          hasNext: p.hasNext,
          loaded: true,
        })),
      )
      .catch((e) => setError(requestError(e, t)))
      .finally(() => setBusy(false));
  }
  useEffect(() => {
    getCategories()
      .then(setCats)
      .catch(() => {});
    more(true);
  }, []);
  useEffect(() => {
    if (tab === "bookings" && books === null) {
      listBookings()
        .then((p) => setBooks(p.items))
        .catch((e) => {
          setBooks([]);
          setError(requestError(e, t));
        });
    }
  }, [tab]);
  const shown = jobs.items.filter((j) => filter === "ALL" || j.status === filter);
  return (
    <div className="mj">
      <nav className="mj-crumbs" aria-label={t("Breadcrumb")}>
        <Link to="/home">{t("Home")}</Link>
        <span>›</span>
        <b>{t("My Jobs")}</b>
      </nav>
      <div className="mj-head">
        <div>
          <h1>{t("My Jobs")}</h1>
          <p>{t("Track your job posts, invitations, proposals and bookings.")}</p>
        </div>
        <Link to="/post-job" className="mj-post">
          {t("Post a Job")}
        </Link>
      </div>
      <div className="mj-tabs" role="tablist">
        {[
          ["jobs", "Jobs"],
          ["bookings", "Bookings"],
        ].map(([id, name]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? "is-on" : ""}
            onClick={() => setTab(id)}
          >
            {t(name)}
          </button>
        ))}
      </div>
      {error && (
        <p className="mj-conflict" role="alert">
          {error}
        </p>
      )}
      {tab === "jobs" && (
        <>
          <div className="mj-filters">
            <label className="mj-select">
              <span className="sr-only">{t("Status")}</span>
              <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label={t("Status")}>
                {FILTERS.map((f) => (
                  <option key={f} value={f}>
                    {t(FILTER_TEXT[f])}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="mj-list">
            {jobs.loaded && shown.length === 0 && <p className="mj-empty">{t("No jobs yet.")}</p>}
            {shown.map((j) => (
              <article key={j.id} className="mj-card">
                <div className="mj-card__main">
                  <p className="mj-badges">
                    <span className="mj-badge mj-badge--ok">{requestStatus(j, t)}</span>{" "}
                    <span className="mj-badge">
                      {j.type === "DIRECT_INVITATION" ? t("Direct invitation") : t("Job posting")}
                    </span>
                  </p>
                  <h2>{label(j.categoryId)}</h2>
                  <p className="mj-meta">
                    {j.generalArea} · {when(j.preferredDate, lang)} · {budgetText(j)}
                  </p>
                  <p>{j.description.length > 160 ? j.description.slice(0, 160) + "…" : j.description}</p>
                </div>
                <Link to={`/jobs/${j.id}`} className="mj-btn mj-btn--soft">
                  {t("View details")}
                </Link>
              </article>
            ))}
          </div>
          {jobs.hasNext && (
            <p>
              <button type="button" className="mj-btn mj-btn--soft" onClick={() => more(false)} disabled={busy}>
                {busy ? t("Loading…") : t("Load more")}
              </button>
            </p>
          )}
          {!jobs.loaded && !error && <p className="mj-empty">{t("Loading…")}</p>}
        </>
      )}
      {tab === "bookings" && (
        <div className="mj-bookings">
          {books === null && <p className="mj-empty">{t("Loading…")}</p>}
          {books && books.length === 0 && <p className="mj-empty">{t("No bookings yet.")}</p>}
          {(books || []).map((b) => (
            <article key={b.id} className="mj-booking">
              <div>
                <p className="mj-booking__tags">
                  <span className={"mj-booking__status mj-booking__status--" + b.status}>
                    {t(BOOKING_TEXT[b.status] || b.status)}
                  </span>
                </p>
                <h2>{b.description.length > 80 ? b.description.slice(0, 80) + "…" : b.description}</h2>
                <p className="mj-booking__meta">
                  {when(b.scheduledStart, lang, true)} · {money(b.agreedPrice, b.currency)}
                </p>
              </div>
              <Link to={`/jobs/${b.requestId}`} className="mj-btn mj-btn--soft">
                {t("View details")}
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
