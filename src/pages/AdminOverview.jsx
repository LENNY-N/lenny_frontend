import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useT, useLanguage } from "../utils/language.js";
import { getDashboard } from "../api/admin.js";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
import { readable } from "../components/AdminUI.jsx";
import useRefresh from "../utils/useRefresh.js";
import { LoadError } from "../components/Recovery.jsx";
// A small card that lists numbers by status.
const Counts = ({ title, data, to }) => (
  <section className="admin-card">
    <h2>{to ? <Link to={to}>{title} ›</Link> : title}</h2>
    <ul>
      {Object.entries(data || {}).map(([k, v]) => (
        <li key={k}>
          {readable(k)}: <b>{v}</b>
        </li>
      ))}
      {Object.keys(data || {}).length === 0 && <li>-</li>}
    </ul>
  </section>
);
// Admin home with the real numbers from the backend.
export default function AdminOverview() {
  const t = useT();
  const [lang] = useLanguage();
  const [m, setM] = useState(null);
  const [error, setError] = useState("");
  // Loads the numbers. A quiet load keeps what is on screen if the backend does not answer.
  function load(quiet) {
    return getDashboard()
      .then(data => { if (!data || typeof data !== "object") throw new Error(t("Couldn’t load the dashboard.")); setM(data); setError(""); })
      .catch((e) => {
        setError(requestError(e, t));
      });
  }
  useEffect(() => {
    load(false);
  }, []);
  useRefresh(() => load(true));
  if (error && !m) return <LoadError message={error} onRetry={() => load(false)} />;
  if (!m) return <p>{t("Loading…")}</p>;
  // One number card. If it has a link, it opens the matching admin page.
  const stat = (label, v, to) =>
    to ? (
      <Link to={to} className="admin-stat admin-stat--link" key={label}>
        <span>{t(label)}</span>
        <b>{v}</b>
        <i aria-hidden="true">›</i>
      </Link>
    ) : (
      <div className="admin-stat" key={label}>
        <span>{t(label)}</span>
        <b>{v}</b>
      </div>
    );
  return (
    <div className="admin-page">
      {error && <LoadError message={t("Showing the last loaded dashboard.") + " " + error} onRetry={() => load(false)} />}
      <section className="au-priorities" aria-label={t("Needs attention")}>
        <div><p className="au-eyebrow">{t("Needs attention")}</p><h2>{t("Start with your review queues")}</h2></div>
        <div className="au-priority-grid">
          <Link to="/admin/verifications"><span>{t("Pending verifications")}</span><strong>{m.verificationCounts?.PENDING ?? "—"}</strong><small>{t("Review submissions")} →</small></Link>
          <Link to="/admin/reports"><span>{t("Open reports")}</span><strong>{m.openReports ?? "—"}</strong><small>{t("Investigate reports")} →</small></Link>
          <Link to="/admin/support"><span>{t("Open support cases")}</span><strong>{m.openSupportCases ?? "—"}</strong><small>{t("Help your users")} →</small></Link>
        </div>
      </section>
      <h2 className="au-section-title">{t("Marketplace overview")}</h2>
      <div className="admin-stats">
        {stat("Customers", m.totalCustomers)}
        {stat("Providers", m.totalProviders)}
        {stat("Active categories", m.activeCategories, "/admin/settings")}
        {stat("Completed services", m.completedServices)}
        {stat("Cancellations", m.cancellationCount)}
        {m.averageProviderRating != null && stat("Average provider rating", Number(m.averageProviderRating).toFixed(1))}
      </div>
      <div className="admin-grid">
        <Counts title={t("Verifications")} data={m.verificationCounts} to="/admin/verifications" />
        <Counts title={t("Requests")} data={m.requestCounts} />
        <Counts title={t("Bookings")} data={m.bookingCounts} />
        <Counts title={t("Posting fees")} data={m.postingFeeCounts} />
      </div>
      <section className="admin-card">
        <h2>{t("Recent activity")}</h2>
        <ul>
          {(m.recentActivity || []).map((e) => (
            <li key={e.id}>
              {when(e.occurredAt, lang, true)} · {readable(e.eventType)} · {readable(e.subjectType)}
            </li>
          ))}
          {(m.recentActivity || []).length === 0 && <li className="empty">{t("No activity yet.")}</li>}
        </ul>
      </section>
    </div>
  );
}
