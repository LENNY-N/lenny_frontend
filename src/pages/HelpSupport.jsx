import { useCallback, useEffect, useState } from "react";
import MyReports from "../components/MyReports.jsx";
import Icon from "../components/Icon.jsx";
import { useT, useLanguage } from "../utils/language.js";
import { listSupportCases, createSupportCase } from "../api/account.js";
import { listBookings } from "../api/requests.js";
import { listProviderBookings } from "../api/providerJobs.js";
import useAuth from "../utils/auth.js";
import { requestError } from "../utils/requestErrors.js";
import { customerFaqs, providerFaqs } from "../data/help.js";
import { when } from "../utils/jobText.js";
import useRefresh from "../utils/useRefresh.js";
// Names of the case statuses.
const STATUS = { OPEN: "Open", IN_REVIEW: "In review", RESOLVED: "Resolved", CLOSED: "Closed" };
// Names of the case types.
const TYPE = { SUPPORT: "Support request", BOOKING_DISPUTE: "Booking dispute" };
// Help page: questions for the role, search, and a form to open a support case or dispute.
export default function HelpSupport() {
  const t = useT();
  const [lang] = useLanguage();
  const [account] = useAuth();
  const isProvider = account && account.role === "provider";
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState(null);
  const [cases, setCases] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(
    (quiet) =>
      listSupportCases()
        .then((p) => setCases(p.items))
        .catch((e) => {
          if (quiet === true) return;
          setCases([]);
          setError(requestError(e, t));
        }),
    [],
  );
  useEffect(() => {
    load();
    (isProvider ? listProviderBookings() : listBookings()).then((p) => setBookings(p.items)).catch(() => {});
  }, [load, isProvider]);
  // Answers from support show up by themselves. Paused while the form is open.
  useRefresh(() => {
    if (!form) load(true);
  });
  const q = query.trim().toLowerCase();
  const faqs = isProvider ? providerFaqs : customerFaqs;
  const list = faqs.filter((f) => !q || `${f.q} ${f.a}`.toLowerCase().includes(q));
  // Checks the form and creates the case. A dispute needs a booking.
  async function submit(e) {
    e.preventDefault();
    if (form.description.trim().length < 10) {
      setForm((f) => ({ ...f, error: t("Describe the problem in at least 10 characters.") }));
      return;
    }
    if (form.type === "BOOKING_DISPUTE" && !form.bookingId) {
      setForm((f) => ({ ...f, error: t("Choose the booking this is about.") }));
      return;
    }
    try {
      const body = { type: form.type, description: form.description.trim() };
      if (form.bookingId) body.bookingId = form.bookingId;
      await createSupportCase(body);
      setForm(null);
      setNotice(t("Your request was sent to LENNY support."));
      load();
    } catch (ex) {
      setForm((f) => ({ ...f, error: requestError(ex, t) }));
    }
  }
  return (
    <div className="hs">
      <div className="hs-wrap">
        <header className="hs-head">
          <div>
            <h1>{t("Help & Support")}</h1>
            <p>
              {t(
                isProvider
                  ? "Answers about invitations, proposals, availability and getting paid."
                  : "Answers about hiring, proposals, bookings and payments.",
              )}
            </p>
          </div>
          <button
            type="button"
            className="hs-contact"
            onClick={() => setForm({ type: "SUPPORT", description: "", bookingId: "" })}
          >
            {t("Contact support")}
          </button>
        </header>
        {notice && (
          <p className="hs-banner" role="status">
            {notice}
          </p>
        )}
        <MyReports />
        <section className="hs-search">
          <label>
            <Icon name="search" size={18} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search help articles")}
              aria-label={t("Search help articles")}
            />
          </label>
        </section>
        <div className="hs-cols">
          <div className="hs-faqs">
            {list.length === 0 && (
              <p className="hs-empty">{t("No articles match your search. Try another word or contact support.")}</p>
            )}
            {list.map((f) => {
              const open = openId === f.id;
              return (
                <article key={f.id} className={open ? "hs-faq is-open" : "hs-faq"}>
                  <button
                    type="button"
                    className="hs-faq__q"
                    onClick={() => setOpenId(open ? null : f.id)}
                    aria-expanded={open}
                  >
                    <b>{t(f.q)}</b>
                    <Icon name={open ? "chevronUp" : "chevronDown"} size={18} />
                  </button>
                  {open && (
                    <div className="hs-faq__a">
                      <p>{t(f.a)}</p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          <div>
            <h2 className="hs-side-h">{t("Your support requests")}</h2>
            {error && (
              <p className="pj-error" role="alert">
                {error}
              </p>
            )}
            {cases === null && <p>{t("Loading…")}</p>}
            {cases && cases.length === 0 && <p className="hs-empty">{t("You have no support requests.")}</p>}
            {(cases || []).map((c) => (
              <article key={c.id} className="hs-case">
                <p>
                  <b>{t(TYPE[c.type] || c.type)}</b> · <span>{t(STATUS[c.status] || c.status)}</span> ·{" "}
                  {when(c.createdAt, lang)}
                </p>
                <p>{c.description}</p>
                {c.resolutionOutcome && (
                  <p>
                    {t("Outcome")}: {c.resolutionOutcome}
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>
      </div>
      {form && (
        <div className="pj-modal" role="dialog" aria-modal="true">
          <form className="pj-modal__card" onSubmit={submit}>
            <h2>{t("Contact support")}</h2>
            <div className="pj-field">
              <label htmlFor="sc-type">{t("Type")}</label>
              <select id="sc-type" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
                {Object.keys(TYPE).map((k) => (
                  <option key={k} value={k}>
                    {t(TYPE[k])}
                  </option>
                ))}
              </select>
            </div>
            <div className="pj-field">
              <label htmlFor="sc-booking">
                {t("Booking")} {form.type === "SUPPORT" ? `(${t("Optional")})` : ""}
              </label>
              <select
                id="sc-booking"
                value={form.bookingId}
                onChange={(e) => setForm((f) => ({ ...f, bookingId: e.target.value }))}
              >
                <option value="">{t("None")}</option>
                {bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {when(b.scheduledStart, lang)} · {b.description.slice(0, 40)}
                  </option>
                ))}
              </select>
            </div>
            <div className="pj-field">
              <label htmlFor="sc-desc">{t("What happened?")}</label>
              <textarea
                id="sc-desc"
                rows="4"
                maxLength="4000"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            {form.error && (
              <p className="pj-error" role="alert">
                {form.error}
              </p>
            )}
            <div className="pj-modal__actions">
              <button type="submit" className="pj-btn pj-btn--dark">
                {t("Send")}
              </button>
              <button type="button" className="pj-btn pj-btn--soft" onClick={() => setForm(null)}>
                {t("Close")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
