import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import VerificationBanner from "../components/VerificationBanner.jsx";
import useAuth from "../utils/auth.js";
import { useT, useLanguage } from "../utils/language.js";
import { listInvitations, listCurrentBookings, listJobs } from "../api/providerJobs.js";
import { BOOKING_TEXT, when, money, budgetText, joinMeta, titleText } from "../utils/jobText.js";
import useRefresh from "../utils/useRefresh.js";
import "./AccountHome.css";
import { LoadError } from "../components/Recovery.jsx";
// Provider home with real numbers: pending invitations and active bookings.
export default function ProviderHome() {
  const t = useT();
  const [lang] = useLanguage();
  const [account] = useAuth();
  const [inv, setInv] = useState(null);
  const [books, setBooks] = useState(null);
  const [jobs, setJobs] = useState(null);
  const [errors, setErrors] = useState({});
  const name = ((account && account.name) || "").split(" ")[0];
  // Loads the numbers. A quiet load keeps what is on screen if the backend does not answer.
  function load(quiet) {
    const receive = (key, setter, field, valid) => p => {
      if (!valid(p?.[field])) throw new Error(t("Couldn’t load your work. Please try again."));
      setter(p[field]); setErrors(previous => ({ ...previous, [key]: "" }));
    };
    const failed = key => e => setErrors(previous => ({ ...previous, [key]: e.message }));
    return Promise.all([
      listInvitations().then(receive("inv", setInv, "items", Array.isArray)).catch(failed("inv")),
      listCurrentBookings().then(receive("books", setBooks, "items", Array.isArray)).catch(failed("books")),
      listJobs(0, 1).then(receive("jobs", setJobs, "totalItems", Number.isFinite)).catch(failed("jobs")),
    ]);
  }
  useEffect(() => {
    load(false);
  }, []);
  useRefresh(() => load(true));
  // Invitations that still wait for an answer.
  const pending = (inv || []).filter((i) => i.invitationStatus === "PENDING").length;
  // Bookings that are still going on.
  const active = (books || []).filter((b) => ["CONFIRMED", "IN_PROGRESS", "COMPLETION_PENDING"].includes(b.status));
  // Shows ... while a number is loading.
  const val = (v) => (v === null ? "…" : v);
  return (
    <div className="ph provider-home">
      <VerificationBanner who="provider" action="send proposals" />
      <header className="ph-head">
        <div><h1>{name ? `${t("Welcome")}, ${name}` : t("Welcome")}</h1><p>{t("Your work, at a glance.")}</p></div>
        <Link to="/find-jobs" className="ph-home-action">{t("Find Jobs")} <Icon name="arrowRight" size={17} /></Link>
      </header>
      {Object.values(errors).some(Boolean) && <LoadError message={Object.values(errors).find(Boolean)} onRetry={() => load(false)} />}
      <div className="phx-stats">
        {[
          ["/provider/jobs", "mailOpen", "Invitation Pending", inv === null && errors.inv ? "—" : inv && pending, "phx-stat--warm"],
          ["/provider/jobs", "briefcase", "Active Bookings", books === null && errors.books ? "—" : books && active.length, "phx-stat--mint"],
          ["/find-jobs", "search", "Open jobs for you", jobs === null && errors.jobs ? "—" : jobs, "phx-stat--blue"],
        ].map(([to, icon, text, value, tone]) => (
          <Link key={text} to={to} className={"phx-stat " + tone}>
            <span className="phx-stat__icon">
              <Icon name={icon} />
            </span>
            <span className="phx-stat__text">
              <b>{val(value)}</b>
              <small>{t(text)}</small>
            </span>
          </Link>
        ))}
      </div>
      {pending > 0 && (
        <section className="phx-card">
          <div className="ph-section__head">
            <h2>{t("Invitation Pending")}</h2>
            <Link to="/provider/jobs" className="ph-link">
              {t("View all")}
            </Link>
          </div>
          {(inv || [])
            .filter((i) => i.invitationStatus === "PENDING")
            .slice(0, 3)
            .map((i) => (
              <Link key={i.invitationId} to="/provider/jobs" className="phx-row">
                <span className="phx-row__main">
                  <b>{titleText(i, 90)}</b>
                  <small>{joinMeta(i.generalArea, when(i.preferredDate, lang), budgetText(i))}</small>
                </span>
                <span className="phx-row__tag">{t("New invitation")}</span>
              </Link>
            ))}
        </section>
      )}
      <section className="phx-card">
        <div className="ph-section__head">
          <h2>{t("Upcoming bookings")}</h2>
          <Link to="/provider/jobs" className="ph-link">
            {t("View all")}
          </Link>
        </div>
        {books === null && !errors.books && <p className="home-loading" role="status">{t("Loading…")}</p>}
        {books && active.length === 0 && <div className="home-empty"><Icon name="calendar" size={26} /><div><h3>{t("No bookings yet.")}</h3><p>{t("Your confirmed work will appear here.")}</p></div></div>}
        {active.slice(0, 3).map((b) => (
          <Link key={b.id} to="/provider/jobs" className="phx-row">
            <span className="phx-row__main">
              <b>{titleText(b, 90)}</b>
              <small>
                {when(b.scheduledStart, lang, true)} · {b.generalArea} · {money(b.agreedPrice, b.currency)}
              </small>
            </span>
            <span className="phx-row__tag">{t(BOOKING_TEXT[b.status] || b.status)}</span>
          </Link>
        ))}
      </section>
      <section className="phx-card phx-avail">
        <span className="phx-stat__icon">
          <Icon name="calendar" />
        </span>
        <span className="phx-avail__text">
          <b>{t("Availability")}</b>
          <small>{t("Tell customers when you can take jobs.")}</small>
        </span>
        <Link to="/provider/availability" className="ph-manage">
          {t("Manage availability")}
        </Link>
      </section>
    </div>
  );
}
