import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ProposalForm from "../components/ProposalForm.jsx";
import CustomerCard from "../components/CustomerCard.jsx";
import { useT, useLanguage } from "../utils/language.js";
import { getCategories, categoryOptions } from "../api/profiles.js";
import {
  listInvitations,
  acceptInvitation,
  declineInvitation,
  listProviderBookings,
  listCurrentBookings,
  startBooking,
  proposeProviderReschedule,
  respondProviderReschedule,
  reportComplete,
  rateCustomer,
} from "../api/providerJobs.js";
import useFileViewer from "../components/FileViewer.jsx";
import { openConversation } from "../api/social.js";
import { requestError } from "../utils/requestErrors.js";
import useRefresh from "../utils/useRefresh.js";
import Reschedule, { RESCHEDULE_OK } from "../components/Reschedule.jsx";
import { INVITE_TEXT, BOOKING_TEXT, budgetText, when, money, hasAction } from "../utils/jobText.js";
import { Sessions, MapCard } from "../components/BookingExtras.jsx";
import { clock } from "../utils/time.js";
import RatingStars from "../components/RatingStars.jsx";
import { getRated, setRated } from "../utils/rated.js";
import useReceivedReviews from "../utils/useReceivedReviews.js";
// Names of the urgency values.
const URGENCY_TEXT = { FLEXIBLE: "Flexible", NORMAL: "Normal", URGENT: "Urgent" };
// Cuts a time to hours and minutes.
const hm = (v) => clock(v);
// Time range as text, or "Any time".
const timeText = (a, b, t) => (a && b ? `${hm(a)} – ${hm(b)}` : a ? hm(a) : t("Any time"));
// A label and a value in the job details.
function Fact({ label, children }) {
  return (
    <div className="pjc-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
// My Jobs page of the provider: invitations, proposals and bookings, with start, complete and rating.
export default function ProviderJobs() {
  const t = useT();
  const [viewer, openFile] = useFileViewer();
  const nav = useNavigate();
  const [lang] = useLanguage();
  const [tab, setTab] = useState("invitations");
  const [cats, setCats] = useState([]);
  const [inv, setInv] = useState(null);
  const [books, setBooks] = useState(null);
  const [activeTotal, setActiveTotal] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [rating, setRating] = useState({});
  const received = useReceivedReviews();
  const loadInv = useCallback(
    (quiet) =>
      listInvitations()
        .then((p) => setInv(p.items))
        .catch((e) => {
          if (quiet === true) return;
          setInv([]);
          setError(requestError(e, t));
        }),
    [],
  );
  const loadBooks = useCallback(
    (quiet) =>
      Promise.all([
        listProviderBookings()
          .then((p) => setBooks(p.items))
          .catch((e) => {
            if (quiet === true) return;
            setBooks([]);
            setError(requestError(e, t));
          }),
        listCurrentBookings()
          .then((p) => setActiveTotal(p.totalItems))
          .catch(() => setActiveTotal(null)),
      ]),
    [],
  );
  useEffect(() => {
    if (tab === "bookings") loadBooks();
    else loadInv();
  }, [tab, loadBooks, loadInv]);
  useEffect(() => {
    getCategories()
      .then(setCats)
      .catch(() => {});
    loadInv();
    loadBooks();
  }, [loadInv, loadBooks]);
  // Keeps the open tab up to date, except while a button is working.
  useRefresh(() => {
    if (busy) return;
    if (tab === "bookings") loadBooks(true);
    else loadInv(true);
  });
  // Runs an action, shows a message and reloads the lists.
  async function run(name, fn, reload, okText) {
    setBusy(name);
    setError("");
    setNotice("");
    try {
      await fn();
      if (okText) setNotice(t(okText));
      await reload();
      return true;
    } catch (e) {
      setError(requestError(e, t));
      if (e.code === "BOOKING_UNAVAILABLE") reload();
      return false;
    } finally {
      setBusy("");
    }
  }
  // Category name for a job.
  const label = (id) => (categoryOptions(cats, lang).find((o) => o.id === id) || {}).label || t("Service");
  // Number for the Invitations tab.
  const pendingCount = (inv || []).filter((i) => i.invitationStatus === "PENDING").length;
  const activeCount =
    activeTotal !== null
      ? activeTotal
      : (books || []).filter((b) => ["CONFIRMED", "IN_PROGRESS", "COMPLETION_PENDING"].includes(b.status)).length;
  return (
    <div className="pmj">
      <nav className="pmj-crumbs">
        <Link to="/provider">{t("Dashboard")}</Link>
        <span>›</span>
        <b>{t("My Jobs")}</b>
      </nav>
      <header className="pmj-head">
        <div>
          <h1>{t("My Jobs")}</h1>
          <p>
            {pendingCount} {t("Invitation Pending")} · {activeCount} {t("Active Bookings")}
          </p>
        </div>
        <Link to="/find-jobs" className="pmj-find">
          {t("Find Jobs")}
        </Link>
      </header>
      <div className="pmj-bar">
        <div className="pmj-tabs" role="tablist">
          {[
            ["invitations", "Invitations"],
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
      </div>
      {viewer}
      {error && (
        <p className="pj-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="pj-notice">
          {notice}
        </p>
      )}
      {tab === "invitations" && (
        <div>
          {inv === null && <p>{t("Loading…")}</p>}
          {inv && inv.length === 0 && <p>{t("No invitations yet.")}</p>}
          {(inv || []).map((i) => (
            <article key={i.invitationId} className="pmj-card pjc">
              <div className="pjc-top">
                <span className="fjd-chip">{label(i.categoryId)}</span>
                <span className={"pjc-status pjc-status--" + String(i.invitationStatus).toLowerCase()}>
                  {t(i.invitationStatus === "PENDING" ? "Awaiting your response" : INVITE_TEXT[i.invitationStatus] || i.invitationStatus)}
                </span>
                {i.createdAt && (
                  <span className="pjc-received">
                    {t("Received")} {when(i.createdAt, lang)}
                  </span>
                )}
              </div>
              {i.title && <h2 className="pjc-title">{i.title}</h2>}
              <CustomerCard url={i.customerProfileUrl} fallbackName={i.customerName} />
              <p className="pjc-desc">{i.description}</p>
              <dl className="pjc-facts">
                <Fact label={t("Area")}>{i.generalArea || "-"}</Fact>
                <Fact label={t("Date")}>{when(i.preferredDate, lang) || "-"}</Fact>
                <Fact label={t("Time")}>{timeText(i.preferredStartTime, i.preferredEndTime, t)}</Fact>
                <Fact label={t("Budget")}>{budgetText(i) || t("Not specified")}</Fact>
                <Fact label={t("Urgency")}>{i.urgency ? t(URGENCY_TEXT[i.urgency] || i.urgency) : "-"}</Fact>
              </dl>
              {i.specialInstructions && (
                <div className="pjc-note">
                  <b>{t("Special instructions")}</b>
                  <p>{i.specialInstructions}</p>
                </div>
              )}
              {(i.attachments || []).length > 0 && (
                <div className="pjc-files">
                  <b>{t("Attachments")}</b>
                  {i.attachments.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className="jd-file"
                      onClick={() =>
                        openFile(f.downloadPath, f.originalFilename).catch(() => setError(t("Could not open the file.")))
                      }
                    >
                      <svg className="jd-file__ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" />
                      </svg>
                      <span className="jd-file__name">{f.originalFilename}</span>
                    </button>
                  ))}
                </div>
              )}
              {i.invitationStatus === "PENDING" && (
                <div className="pjc-actions">
                  <button
                    type="button"
                    className="fjd-btn"
                    disabled={busy === "a" + i.invitationId}
                    onClick={() =>
                      run(
                        "a" + i.invitationId,
                        () => acceptInvitation(i.invitationId),
                        loadInv,
                        "Invitation accepted. You can now send a proposal.",
                      )
                    }
                  >
                    {t("Accept invitation")}
                  </button>
                  <button
                    type="button"
                    className="pjc-decline"
                    disabled={busy === "d" + i.invitationId}
                    onClick={() =>
                      run(
                        "d" + i.invitationId,
                        () => declineInvitation(i.invitationId),
                        loadInv,
                        "Invitation declined.",
                      )
                    }
                  >
                    {t("Decline")}
                  </button>
                </div>
              )}
              {i.invitationStatus === "ACCEPTED" && (
                <ProposalForm requestId={i.requestId} existing={i.myProposal} categoryId={i.categoryId} />
              )}
            </article>
          ))}
        </div>
      )}
      {tab === "bookings" && (
        <div>
          {books === null && <p>{t("Loading…")}</p>}
          {books && books.length === 0 && <p>{t("No bookings yet.")}</p>}
          {(books || []).map((b) => (
            <article key={b.id} className="pmj-card pjc">
              <div className="pjc-top">
                <span className={"pjc-status pjc-status--" + String(b.status).toLowerCase()}>
                  {t(BOOKING_TEXT[b.status] || b.status)}
                </span>
                <span className="pjc-price">{money(b.agreedPrice, b.currency)}</span>
              </div>
              {b.title && <h2 className="pjc-title">{b.title}</h2>}
              <p className="pjc-desc">{b.description}</p>
              <dl className="pjc-facts">
                {(b.sessions || []).length > 1 ? (
                  <Fact label={t("Sessions")}>
                    <Sessions booking={b} />
                  </Fact>
                ) : (
                  <>
                    <Fact label={t("Start")}>{when(b.scheduledStart, lang, true) || "-"}</Fact>
                    <Fact label={t("End")}>{when(b.scheduledEnd, lang, true) || "-"}</Fact>
                  </>
                )}
                <Fact label={t("Service address")}>
                  {b.exactLocation ? `${b.exactLocation} (${b.generalArea})` : b.generalArea}
                  <MapCard url={b.locationUrl} address={b.exactLocation} area={b.generalArea} />
                </Fact>
                {b.customerPhone && <Fact label={t("Phone number")}>{b.customerPhone}</Fact>}
              </dl>
              <ul className="pjc-history">
                {(b.statusHistory || []).map((h, k) => (
                  <li key={k}>
                    {when(h.occurredAt, lang, true)} · {t(BOOKING_TEXT[h.toStatus] || h.toStatus)}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="fjd-link pjc-msg"
                onClick={() =>
                  run("m" + b.id, async () => {
                    const c = await openConversation({ bookingId: b.id });
                    nav(`/messages?c=${c.id}`);
                  })
                }
              >
                {t("Message customer")}
              </button>
              <Reschedule
                booking={b}
                other="The customer"
                busy={busy}
                onPropose={(start, why) =>
                  run("r" + b.id, () => proposeProviderReschedule(b.id, start, why), loadBooks, "Time change request sent.")
                }
                onRespond={(rid, d) =>
                  run("r" + b.id, () => respondProviderReschedule(b.id, rid, d), loadBooks, RESCHEDULE_OK[d])
                }
              />
              {hasAction(b, "START", b.status === "CONFIRMED") && (
                <button
                  type="button"
                  className="fjd-btn"
                  disabled={busy === "s" + b.id}
                  onClick={() => run("s" + b.id, () => startBooking(b.id), loadBooks, "Job started.")}
                >
                  {t("Start job")}
                </button>
              )}
              {hasAction(b, "REPORT_COMPLETE", b.status === "IN_PROGRESS") && (
                <button
                  type="button"
                  className="fjd-btn"
                  disabled={busy === "c" + b.id}
                  onClick={() =>
                    run("c" + b.id, () => reportComplete(b.id), loadBooks, "Marked as done. The customer will confirm.")
                  }
                >
                  {t("Report job complete")}
                </button>
              )}
              {b.status === "COMPLETION_PENDING" && <p>{t("Waiting for the customer to confirm.")}</p>}
              {b.status === "COMPLETED" && !getRated("provider", b.id) && !(rating[b.id] || {}).done && (
                <div className="rate-box">
                  <p className="jd-label">{t("Rate the customer")}</p>
                  <div className="rate-stars" role="radiogroup" aria-label={t("Rating")}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={(rating[b.id] || {}).stars === n}
                        aria-label={`${n}`}
                        className={((rating[b.id] || {}).stars || 0) >= n ? "rate-star is-on" : "rate-star"}
                        onClick={() => setRating((r) => ({ ...r, [b.id]: { ...r[b.id], stars: n } }))}
                      >
                        {((rating[b.id] || {}).stars || 0) >= n ? "★" : "☆"}
                      </button>
                    ))}
                  </div>
                  <textarea
                    className="rate-text"
                    rows="3"
                    placeholder={t("Add a comment (optional)")}
                    aria-label={t("Comment")}
                    maxLength="2000"
                    value={(rating[b.id] || {}).comment || ""}
                    onChange={(e) => setRating((r) => ({ ...r, [b.id]: { ...r[b.id], comment: e.target.value } }))}
                  />
                  <button
                    type="button"
                    className="fjd-btn"
                    disabled={!(rating[b.id] || {}).stars || busy === "r" + b.id}
                    onClick={async () => {
                      const r = rating[b.id];
                      // A rating that already exists (for example made on another device) also closes the form.
                      let again = false;
                      const ok = await run(
                        "r" + b.id,
                        () =>
                          rateCustomer(b.id, r.stars, (r.comment || "").trim()).catch((e) => {
                            if (e.code !== "FEEDBACK_ALREADY_EXISTS") throw e;
                            again = true;
                          }),
                        loadBooks,
                      );
                      if (ok) {
                        setRated("provider", b.id, again ? 0 : r.stars);
                        setRating((x) => ({ ...x, [b.id]: { ...x[b.id], done: true } }));
                        setNotice(t(again ? "You have already rated this job." : "Thank you for your feedback."));
                      }
                    }}
                  >
                    {t("Submit rating")}
                  </button>
                </div>
              )}
              {b.status === "COMPLETED" && (
                <div className="rt-summary">
                  {getRated("provider", b.id) && (
                    <p className="rt-line">
                      <span className="rt-line__label">{t("Your rating")}</span>
                      {getRated("provider", b.id).stars > 0 ? (
                        <RatingStars value={getRated("provider", b.id).stars} />
                      ) : (
                        <span>{t("Submitted")}</span>
                      )}
                    </p>
                  )}
                  {received && received[b.id] && (
                    <div className="rt-line rt-line--got">
                      <span className="rt-line__label">{t("Rating you received")}</span>
                      <RatingStars value={received[b.id].rating} />
                      {received[b.id].comment && <p>{received[b.id].comment}</p>}
                    </div>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
