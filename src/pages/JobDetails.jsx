import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import useRefresh from "../utils/useRefresh.js";
import PostingFee from "../components/PostingFee.jsx";
import { useT, useLanguage } from "../utils/language.js";
import { getCategories, categoryOptions } from "../api/profiles.js";
import {
  getRequest,
  cancelRequest,
  publishRequest,
  listRequestProposals,
  rejectProposal,
  acceptProposal,
  listBookings,
  getBooking,
  cancelBooking,
  confirmCompletion,
  rateProvider,
  proposeReschedule,
  respondReschedule,
} from "../api/requests.js";
import { openConversation } from "../api/social.js";
import { requestError } from "../utils/requestErrors.js";
import { requestStatus, BOOKING_TEXT, PROPOSAL_TEXT, when, money, budgetText, hasAction, historyReason } from "../utils/jobText.js";
import { Sessions, MapCard, WeeklyBadge } from "../components/BookingExtras.jsx";
import Reschedule, { RESCHEDULE_OK } from "../components/Reschedule.jsx";
import { DateTimeField } from "../components/TimeSelect.jsx";
import { clock } from "../utils/time.js";
import RatingStars from "../components/RatingStars.jsx";
import ProviderRating from "../components/ProviderRating.jsx";
import { getRated, setRated } from "../utils/rated.js";
import useReceivedReviews from "../utils/useReceivedReviews.js";
import useFileViewer from "../components/FileViewer.jsx";
// Makes a date-time for the backend with the Ethiopia offset (+03:00), so the time is the same for everyone.
const toIso = (local) => (local ? `${local.length === 16 ? local + ":00" : local}+03:00` : "");
// Fills the accept form with the date and time the customer asked for.
const defaultSlot = (r) => {
  const date = r && r.preferredDate ? String(r.preferredDate).slice(0, 10) : "";
  const at = (time) => (date && time ? date + "T" + String(time).slice(0, 5) : "");
  return { start: at(r && r.preferredStartTime), end: at(r && r.preferredEndTime) };
};
// Job page of the customer: details, proposals, booking, cancel, confirm and rating.
export default function JobDetails() {
  const { id } = useParams();
  const t = useT();
  const nav = useNavigate();
  const [lang] = useLanguage();
  const [req, setReq] = useState(null);
  const [cats, setCats] = useState([]);
  const [props, setProps] = useState([]);
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");
  const [viewer, openFile] = useFileViewer();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [fee, setFee] = useState(false);
  const [accepting, setAccepting] = useState(null);
  const [slot, setSlot] = useState({ start: "", end: "" });
  const [slotError, setSlotError] = useState("");
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [rating, setRating] = useState({ stars: 0, comment: "", done: false });
  const received = useReceivedReviews();
  const load = useCallback(async (quiet) => {
    if (quiet !== true) setError("");
    try {
      const r = await getRequest(id);
      setReq(r);
      if (r.type === "JOB_POSTING" || r.invitationStatus === "ACCEPTED") {
        listRequestProposals(id)
          .then((p) => setProps(Array.isArray(p) ? p : p.items || []))
          .catch(() => setProps([]));
      }
      if (r.status === "PROVIDER_SELECTED") {
        const list = await listBookings(0, 100);
        const b = list.items.find((x) => x.requestId === id);
        setBooking(b ? await getBooking(b.id) : null);
      } else setBooking(null);
    } catch (e) {
      if (quiet !== true) setError(requestError(e, t));
    }
  }, [id]);
  useEffect(() => {
    getCategories()
      .then(setCats)
      .catch(() => {});
    load();
  }, [load]);
  // Keeps the job up to date, except while the user is busy with a button or a form.
  useRefresh(() => {
    if (!busy && !accepting && !cancelling && !fee) load(true);
  });
  // Runs an action, shows a message, and reloads the job so the screen matches the backend.
  async function run(name, fn, okText) {
    setBusy(name);
    setError("");
    setNotice("");
    try {
      await fn();
      if (okText) setNotice(t(okText));
      await load();
      return true;
    } catch (e) {
      setError(requestError(e, t));
      if (e.code === "BOOKING_UNAVAILABLE") load();
      return false;
    } finally {
      setBusy("");
    }
  }
  // Opens a chat with the provider of a proposal.
  const messageProposal = (p) =>
    run("mp" + p.id, async () => {
      const c = await openConversation({ proposalId: p.id });
      nav(`/messages?c=${c.id}`);
    });
  // Accepts the proposal with the date and time picked. Weekly jobs send how many weeks.
  async function accept() {
    setSlotError("");
    if (!slot.start || !slot.end || slot.end <= slot.start) {
      setSlotError(t("End time must be after start time."));
      return;
    }
    const ok = await run(
      "accept",
      () =>
        acceptProposal(accepting.proposal.id, toIso(slot.start), toIso(slot.end), accepting.proposal.weeklyOccurrences),
      "Proposal accepted. Your booking is confirmed.",
    );
    if (ok) setAccepting(null);
  }
  if (!req) {
    return (
      <div className="jd">
        <div className="jd-wrap">
          {error ? (
            <p className="jd-missing" role="alert">
              {error} <Link to="/jobs">{t("Back to My Jobs")}</Link>
            </p>
          ) : (
            <p>{t("Loading…")}</p>
          )}
        </div>
      </div>
    );
  }
  const cat = (categoryOptions(cats, lang).find((o) => o.id === req.categoryId) || {}).label || t("Service");
  const canCancel = ["DRAFT", "AWAITING_POSTING_FEE", "OPEN"].includes(req.status);
  const pending = props.filter((p) => (p.proposal || p).status === "PENDING");
  return (
    <div className="jd">
      {viewer}
      <div className="jd-wrap">
        <nav className="jd-crumbs" aria-label={t("Breadcrumb")}>
          <Link to="/home">{t("Home")}</Link>
          <span>›</span>
          <Link to="/jobs">{t("My Jobs")}</Link>
          <span>›</span>
          <b>{cat}</b>
        </nav>
        <header className="jd-head">
          <div>
            <h1>{cat}</h1>
            <p className="jd-meta">
              {req.type === "DIRECT_INVITATION" ? t("Direct invitation") : t("Job posting")} · {t("Posted")}{" "}
              {when(req.createdAt, lang)}
            </p>
          </div>
          <div className="jd-head__right">
            <span className="jd-status">{requestStatus(req, t)}</span>
          </div>
        </header>
        {error && (
          <p className="pj-error" role="alert">
            {error}
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
        <div className="jd-grid">
          <div className="jd-col">
            <section className="jd-card">
              <p className="jd-label">{t("Description of issue")}</p>
              <p className="jd-quote">"{req.description}"</p>
              <div className="jd-two">
                <div className="jd-box">
                  <p className="jd-label">{t("Service address")}</p>
                  <p className="jd-box__strong">{req.exactLocation || (req.locationUrl ? t("Map link") : "-")}</p>
                  <p className="jd-box__sub">{req.generalArea}</p>
                  <MapCard url={req.locationUrl} address={req.exactLocation} area={req.generalArea} />
                </div>
                <div className="jd-box">
                  <p className="jd-label">{t("Preferred Date")}</p>
                  <p className="jd-date">{when(req.preferredDate, lang)}</p>
                  {req.preferredStartTime && (
                    <p className="jd-time">
                      {clock(req.preferredStartTime)} – {clock(req.preferredEndTime)}
                    </p>
                  )}
                </div>
              </div>
              {req.specialInstructions && (
                <>
                  <p className="jd-label">{t("Special access instructions")}</p>
                  <p className="jd-note">{req.specialInstructions}</p>
                </>
              )}
              {(req.attachments || []).length > 0 && (
                <>
                  <p className="jd-label">{t("Photos / Attachments")}</p>
                  <div className="jd-files">
                    {req.attachments.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        className="jd-file"
                        onClick={() =>
                          openFile(a.downloadPath, a.originalFilename).catch(() => setError(t("Could not open the file.")))
                        }
                      >
                        <svg className="jd-file__ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" />
                        </svg>
                        <span className="jd-file__name">{a.originalFilename}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>
            {req.type === "JOB_POSTING" && req.status !== "CANCELLED" && req.status !== "PROVIDER_SELECTED" && (
              <section className="jd-card">
                <h2 className="jd-h2s">
                  {t("Proposals")} ({props.length})
                </h2>
                {req.status !== "OPEN" && <p>{t("Proposals arrive after your job is published.")}</p>}
                {req.status === "OPEN" && props.length === 0 && (
                  <p>{t("No proposals yet. Approved providers can now see your job.")}</p>
                )}
                {props.map((cp) => {
                  const p = cp.proposal || cp;
                  const pv = cp.provider;
                  return (
                    <article key={p.id} className="jd-prov">
                      <div className="jd-prov__info">
                        <p>
                          <b>{money(p.proposedPrice)}</b> · {p.expectedTimeline} ·{" "}
                          <span>{t(PROPOSAL_TEXT[p.status] || p.status)}</span>
                        </p>
                        <WeeklyBadge count={p.weeklyOccurrences} />
                        <p>"{p.providerMessage}"</p>
                        {p.conditions && (
                          <p>
                            {t("Conditions")}: {p.conditions}
                          </p>
                        )}
                        {pv && <ProviderRating providerId={pv.providerId} />}
                        {pv && (
                          <p className="jd-prov__meta">
                            {pv.experienceYears} {t("years")} · {pv.serviceArea}
                            {pv.skills && pv.skills.length > 0 && " · " + pv.skills.slice(0, 4).join(", ")}
                          </p>
                        )}
                      </div>
                      <div className="jd-prov__actions">
                        <button
                          type="button"
                          className="jd-btn jd-btn--light"
                          disabled={busy === "mp" + p.id}
                          onClick={() => messageProposal(p)}
                        >
                          {t("Message provider")}
                        </button>
                        {pv && (
                          <Link to={`/providers/${pv.providerId}`} className="jd-btn jd-btn--light">
                            {t("View profile")}
                          </Link>
                        )}
                        {p.status === "PENDING" && req.status === "OPEN" && (
                          <>
                            <button
                              type="button"
                              className="jd-btn jd-btn--blue"
                              onClick={() => {
                                setAccepting(cp);
                                setSlot(defaultSlot(req));
                                setSlotError("");
                              }}
                            >
                              {t("Accept proposal")}
                            </button>
                            <button
                              type="button"
                              className="jd-btn jd-btn--light"
                              disabled={busy === "rej" + p.id}
                              onClick={() => run("rej" + p.id, () => rejectProposal(p.id), "Proposal rejected.")}
                            >
                              {t("Reject")}
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </section>
            )}
            {req.type === "DIRECT_INVITATION" && req.status !== "PROVIDER_SELECTED" && req.status !== "CANCELLED" && (
              <section className="jd-card jd-invcard">
                <h2 className="jd-h2s">{t("Invitation")}</h2>
                <div className="jd-inv">
                  <p className="jd-inv__status">{requestStatus(req, t)}</p>
                  {req.providerId && <ProviderRating providerId={req.providerId} />}
                  {req.providerId && (
                    <Link to={`/providers/${req.providerId}`} className="jd-btn jd-btn--light">
                      {t("View profile")}
                    </Link>
                  )}
                </div>
                {pending.length > 0 && <p className="jd-invcard__lead">{t("The provider sent a proposal.")}</p>}
                {props.length > 0 &&
                  props.map((cp) => {
                    const p = cp.proposal || cp;
                    return (
                      <article key={p.id} className="jd-prov">
                        <div className="jd-prov__info">
                          <p>
                            <b>{money(p.proposedPrice)}</b> · {p.expectedTimeline} ·{" "}
                            {t(PROPOSAL_TEXT[p.status] || p.status)}
                          </p>
                          <WeeklyBadge count={p.weeklyOccurrences} />
                          <p>"{p.providerMessage}"</p>
                          <button
                            type="button"
                            className="jd-btn jd-btn--light"
                            disabled={busy === "mp" + p.id}
                            onClick={() => messageProposal(p)}
                          >
                            {t("Message provider")}
                          </button>
                        </div>
                        {p.status === "PENDING" && (
                          <div className="jd-prov__actions">
                            <button
                              type="button"
                              className="jd-btn jd-btn--blue jd-btn--primary"
                              onClick={() => {
                                setAccepting(cp);
                                setSlot(defaultSlot(req));
                                setSlotError("");
                              }}
                            >
                              {t("Accept proposal")}
                            </button>
                            <button
                              type="button"
                              className="jd-btn jd-btn--light"
                              onClick={() => run("rej" + p.id, () => rejectProposal(p.id), "Proposal rejected.")}
                            >
                              {t("Reject")}
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
              </section>
            )}
            {booking && (
              <section className="jd-card">
                <h2 className="jd-h2s">{t("Booking")}</h2>
                <div className="jd-bk">
                  <span className={"jd-bk-status jd-bk-status--" + String(booking.status).toLowerCase()}>
                    {t(BOOKING_TEXT[booking.status] || booking.status)}
                  </span>
                  {(booking.sessions || []).length > 1 ? (
                    <Sessions booking={booking} />
                  ) : (
                    <div className="jd-bk__when">
                      <div>
                        <small>{t("Starts")}</small>
                        <b>{when(booking.scheduledStart, lang, true)}</b>
                      </div>
                      <div>
                        <small>{t("Ends")}</small>
                        <b>{when(booking.scheduledEnd, lang, true)}</b>
                      </div>
                    </div>
                  )}
                </div>
                {(booking.statusHistory || []).length > 0 && (
                  <>
                    <p className="jd-label jd-bk__h">{t("History")}</p>
                    <ul className="jd-history">
                      {(booking.statusHistory || []).map((h, i) => (
                        <li key={i}>
                          <b>{t(BOOKING_TEXT[h.toStatus] || h.toStatus)}</b>
                          <span>{when(h.occurredAt, lang, true)}</span>
                          {h.reason ? <em>{historyReason(h.reason, t)}</em> : null}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            )}
          </div>
          <aside className="jd-side">
            <section className="jd-sum">
              <p className="jd-label">{booking ? t("Agreed price") : t("Est. Service Budget:")}</p>
              <div className="jd-price">
                {booking ? money(booking.agreedPrice, booking.currency) : budgetText(req) || t("Not specified")}
              </div>
              <dl className="jd-rows">
                <div>
                  <dt>{t("Urgency Level")}</dt>
                  <dd>
                    {req.urgency
                      ? t(req.urgency === "URGENT" ? "Urgent" : req.urgency === "FLEXIBLE" ? "Flexible" : "Normal")
                      : "-"}
                  </dd>
                </div>
              </dl>
              <div className="jd-pay">
                {req.type === "JOB_POSTING" && req.status === "DRAFT" && (
                  <button
                    type="button"
                    className="jd-pay__btn jd-pay__btn--dark"
                    disabled={busy === "pub"}
                    onClick={async () => (await run("pub", () => publishRequest(id))) && setFee(true)}
                  >
                    {t("Continue to Posting Fee")}
                  </button>
                )}
                {req.status === "AWAITING_POSTING_FEE" && (
                  <button type="button" className="jd-pay__btn jd-pay__btn--dark" onClick={() => setFee(true)}>
                    {t("Pay Posting Fee")}
                  </button>
                )}
                {canCancel && (
                  <button
                    type="button"
                    className="jd-pay__btn"
                    disabled={busy === "cancel"}
                    onClick={() =>
                      window.confirm(t("Cancel this job?")) && run("cancel", () => cancelRequest(id), "Job cancelled.")
                    }
                  >
                    {t("Cancel job")}
                  </button>
                )}
                {booking && (
                  <button
                    type="button"
                    className="jd-pay__btn"
                    onClick={() =>
                      run("msg", async () => {
                        const c = await openConversation({ bookingId: booking.id });
                        nav(`/messages?c=${c.id}`);
                      })
                    }
                  >
                    {t("Message provider")}
                  </button>
                )}
                {booking && hasAction(booking, "CANCEL", booking.status === "CONFIRMED") && (
                  <button type="button" className="jd-pay__btn" onClick={() => setCancelling(true)}>
                    {t("Cancel booking")}
                  </button>
                )}
                {booking && (
                  <Reschedule
                    booking={booking}
                    other="The provider"
                    busy={busy}
                    onPropose={(start, why) =>
                      run("rs", () => proposeReschedule(booking.id, start, why), "Time change request sent.")
                    }
                    onRespond={(rid, d) =>
                      run("rs", () => respondReschedule(booking.id, rid, d), RESCHEDULE_OK[d])
                    }
                  />
                )}
                {booking && hasAction(booking, "CONFIRM_COMPLETION", booking.status === "COMPLETION_PENDING") && (
                  <button
                    type="button"
                    className="jd-pay__btn jd-pay__btn--dark"
                    disabled={busy === "done"}
                    onClick={() =>
                      run("done", () => confirmCompletion(booking.id), "Thank you. The job is marked complete.")
                    }
                  >
                    {t("Confirm the job is done")}
                  </button>
                )}
                {booking && booking.status === "COMPLETED" && !getRated("customer", booking.id) && !rating.done && (
                  <div className="rate-box">
                    <p className="jd-label">{t("Rate the provider")}</p>
                    <div className="rate-stars" role="radiogroup" aria-label={t("Rating")}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          role="radio"
                          aria-checked={rating.stars === n}
                          aria-label={`${n}`}
                          className={rating.stars >= n ? "rate-star is-on" : "rate-star"}
                          onClick={() => setRating((r) => ({ ...r, stars: n }))}
                        >
                          {rating.stars >= n ? "★" : "☆"}
                        </button>
                      ))}
                    </div>
                    <textarea
                      className="rate-text"
                      rows="3"
                      placeholder={t("Add a comment (optional)")}
                      aria-label={t("Comment")}
                      maxLength="2000"
                      value={rating.comment}
                      onChange={(e) => setRating((r) => ({ ...r, comment: e.target.value }))}
                    />
                    <button
                      type="button"
                      className="jd-pay__btn jd-pay__btn--dark"
                      disabled={!rating.stars || busy === "rate"}
                      onClick={async () => {
                        // A rating that already exists (for example made on another device) also closes the form.
                        let again = false;
                        const ok = await run(
                          "rate",
                          () =>
                            rateProvider(booking.id, rating.stars, rating.comment.trim()).catch((e) => {
                              if (e.code !== "FEEDBACK_ALREADY_EXISTS") throw e;
                              again = true;
                            }),
                        );
                        if (ok) {
                          setRated("customer", booking.id, again ? 0 : rating.stars);
                          setRating((r) => ({ ...r, done: true }));
                          setNotice(t(again ? "You have already rated this job." : "Thank you for your feedback."));
                        }
                      }}
                    >
                      {t("Submit rating")}
                    </button>
                  </div>
                )}
                {booking && booking.status === "COMPLETED" && (
                  <div className="rt-summary">
                    {getRated("customer", booking.id) && (
                      <p className="rt-line">
                        <span className="rt-line__label">{t("Your rating")}</span>
                        {getRated("customer", booking.id).stars > 0 ? (
                          <RatingStars value={getRated("customer", booking.id).stars} />
                        ) : (
                          <span>{t("Submitted")}</span>
                        )}
                      </p>
                    )}
                    {received && received[booking.id] && (
                      <div className="rt-line rt-line--got">
                        <span className="rt-line__label">{t("Rating you received")}</span>
                        <RatingStars value={received[booking.id].rating} />
                        {received[booking.id].comment && <p>{received[booking.id].comment}</p>}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          </aside>
        </div>
      </div>
      {fee && (
        <div className="pj-modal" role="dialog" aria-modal="true">
          <div className="pj-modal__card">
            <PostingFee
              requestId={id}
              onPublished={() => {
                setFee(false);
                load();
                setNotice(t("Your job is open"));
              }}
              onClose={() => {
                setFee(false);
                load();
              }}
            />
          </div>
        </div>
      )}
      {accepting && (
        <div className="pj-modal" role="dialog" aria-modal="true">
          <div className="pj-modal__card">
            <h2>{t("Accept proposal")}</h2>
            <p>
              {money(accepting.proposal.proposedPrice)} · {accepting.proposal.expectedTimeline}
            </p>
            {accepting.proposal.weeklyOccurrences > 1 && (
              <p className="bx-weekly">
                {accepting.proposal.weeklyOccurrences} {t("weekly sessions")} ·{" "}
                {t("The same day and time repeat weekly.")}
              </p>
            )}
            <div className="pj-field">
              <label htmlFor="acc-start">{t("Start time")}</label>
              <DateTimeField
                id="acc-start"
                value={slot.start}
                dateLabel={t("Start date")}
                timeLabel={t("Start time")}
                empty={t("Choose a time")}
                onChange={(v) => setSlot((s) => ({ ...s, start: v }))}
              />
            </div>
            <div className="pj-field">
              <label htmlFor="acc-end">{t("End time")}</label>
              <DateTimeField
                id="acc-end"
                value={slot.end}
                dateLabel={t("End date")}
                timeLabel={t("End time")}
                empty={t("Choose a time")}
                onChange={(v) => setSlot((s) => ({ ...s, end: v }))}
              />
            </div>
            <p className="bx-tz">{t("Ethiopia time. The provider must be available.")}</p>
            {slotError && (
              <p className="pj-error" role="alert">
                {slotError}
              </p>
            )}
            {error && (
              <p className="pj-error" role="alert">
                {error}
              </p>
            )}
            <div className="pj-modal__actions">
              <button type="button" className="pj-btn pj-btn--dark" onClick={accept} disabled={busy === "accept"}>
                {busy === "accept" ? t("Please wait…") : t("Confirm booking")}
              </button>
              <button type="button" className="pj-btn pj-btn--soft" onClick={() => setAccepting(null)}>
                {t("Close")}
              </button>
            </div>
          </div>
        </div>
      )}
      {cancelling && (
        <div className="pj-modal" role="dialog" aria-modal="true">
          <div className="pj-modal__card">
            <h2>{t("Cancel booking")}</h2>
            <div className="pj-field">
              <label htmlFor="cb-reason">{t("Reason (optional)")}</label>
              <textarea
                id="cb-reason"
                rows="2"
                maxLength="500"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
            <div className="pj-modal__actions">
              <button
                type="button"
                className="pj-btn pj-btn--dark"
                disabled={busy === "cb"}
                onClick={async () =>
                  (await run("cb", () => cancelBooking(booking.id, reason.trim()), "Booking cancelled.")) &&
                  setCancelling(false)
                }
              >
                {t("Cancel booking")}
              </button>
              <button type="button" className="pj-btn pj-btn--soft" onClick={() => setCancelling(false)}>
                {t("Close")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
