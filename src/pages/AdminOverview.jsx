import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useT, useLanguage } from "../utils/language.js";
import { getDashboard } from "../api/admin.js";
import { requestError } from "../utils/requestErrors.js";
import { when } from "../utils/jobText.js";
import useRefresh from "../utils/useRefresh.js";
// A small card that lists numbers by status.
const Counts = ({ title, data, to }) => (
  <section className="ad-card">
    <h2>{to ? <Link to={to}>{title} ›</Link> : title}</h2>
    <ul>
      {Object.entries(data || {}).map(([k, v]) => (
        <li key={k}>
          {k.replace(/_/g, " ").toLowerCase()}: <b>{v}</b>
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
    getDashboard()
      .then(setM)
      .catch((e) => {
        if (!quiet) setError(requestError(e, t));
      });
  }
  useEffect(() => {
    load(false);
  }, []);
  useRefresh(() => load(true));
  if (error)
    return (
      <p className="pj-error" role="alert">
        {error}
      </p>
    );
  if (!m) return <p>{t("Loading…")}</p>;
  // One number card. If it has a link, it opens the matching admin page.
  const stat = (label, v, to) =>
    to ? (
      <Link to={to} className="ad-stat ad-stat--link" key={label}>
        <span>{t(label)}</span>
        <b>{v}</b>
        <i aria-hidden="true">›</i>
      </Link>
    ) : (
      <div className="ad-stat" key={label}>
        <span>{t(label)}</span>
        <b>{v}</b>
      </div>
    );
  return (
    <div className="ad-page">
      <div className="ad-stats">
        {stat("Customers", m.totalCustomers, "/admin/verifications?type=CUSTOMER&status=ALL")}
        {stat("Providers", m.totalProviders, "/admin/verifications?type=PROVIDER&status=ALL")}
        {stat("Active categories", m.activeCategories, "/admin/settings")}
        {stat("Completed services", m.completedServices)}
        {stat("Cancellations", m.cancellationCount)}
        {stat("Open reports", m.openReports, "/admin/reports")}
        {stat("Open support cases", m.openSupportCases, "/admin/support")}
        {m.averageProviderRating != null && stat("Average provider rating", Number(m.averageProviderRating).toFixed(1))}
      </div>
      <div className="ad-grid">
        <Counts title={t("Verifications")} data={m.verificationCounts} to="/admin/verifications" />
        <Counts title={t("Requests")} data={m.requestCounts} />
        <Counts title={t("Bookings")} data={m.bookingCounts} />
        <Counts title={t("Posting fees")} data={m.postingFeeCounts} />
      </div>
      <section className="ad-card">
        <h2>{t("Recent activity")}</h2>
        <ul>
          {(m.recentActivity || []).map((e) => (
            <li key={e.id}>
              {when(e.occurredAt, lang, true)} · {e.eventType} · {e.subjectType}
            </li>
          ))}
          {(m.recentActivity || []).length === 0 && <li className="empty">{t("No activity yet.")}</li>}
        </ul>
      </section>
    </div>
  );
}
