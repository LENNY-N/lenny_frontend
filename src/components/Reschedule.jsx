import { useState } from "react";
import { useT, useLanguage } from "../utils/language.js";
import { when } from "../utils/jobText.js";
import { Sessions } from "./BookingExtras.jsx";
import { DateTimeField } from "./TimeSelect.jsx";
// Makes a date-time for the backend with the Ethiopia offset (+03:00).
const toIso = (local) => (local ? `${local.length === 16 ? local + ":00" : local}+03:00` : "");
const DECISION = { ACCEPT: "Accept", DECLINE: "Decline", WITHDRAW: "Withdraw" };
// Message shown after the other person's request is answered.
export const RESCHEDULE_OK = { ACCEPT: "Booking time changed.", DECLINE: "Time change declined.", WITHDRAW: "Time change withdrawn." };
const CLOSED = { DECLINED: "Time change declined.", WITHDRAWN: "Time change withdrawn.", EXPIRED: "Time change expired." };
// Asking for a new time, and answering such a request. Same for the customer and the provider.
// onPropose(startIso, reason) and onRespond(id, decision) give back true when they worked.
export default function Reschedule({ booking, other, onPropose, onRespond, busy }) {
  const t = useT();
  const [lang] = useLanguage();
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const r = booking.reschedule;
  const decisions = (r && r.allowedDecisions) || [];
  const pending = r && r.status === "PENDING";
  if (!r && !booking.canProposeReschedule) return null;
  // Sends the new time. The form closes only when the backend accepts it.
  async function send() {
    setError("");
    if (!start) return setError(t("Choose the new start time."));
    if (new Date(toIso(start)) <= new Date()) return setError(t("Choose a future time."));
    if (await onPropose(toIso(start), reason.trim())) {
      setOpen(false);
      setStart("");
      setReason("");
    }
  }
  return (
    <div className="rs">
      {pending && (
        <div className="rs-card">
          <p className="rs-title">
            {decisions.includes("WITHDRAW") ? t("You asked for a new time") : `${t(other)} ${t("asked for a new time")}`}
          </p>
          <p className="rs-time">
            {when(r.scheduledStart, lang, true)} – {when(r.scheduledEnd, lang, true)}
          </p>
          <Sessions booking={{ sessions: r.sessions }} />
          {r.reason && <p className="rs-reason">{r.reason}</p>}
          <p className="rs-exp">
            {t("Expires")} {when(r.expiresAt, lang, true)}
          </p>
          <div className="rs-btns">
            {decisions.map((d) => (
              <button
                key={d}
                type="button"
                className={d === "ACCEPT" ? "pj-btn pj-btn--dark" : "pj-btn pj-btn--soft"}
                disabled={!!busy}
                onClick={() => onRespond(r.id, d)}
              >
                {t(DECISION[d])}
              </button>
            ))}
          </div>
        </div>
      )}
      {r && CLOSED[r.status] && <p className="rs-closed">{t(CLOSED[r.status])}</p>}
      {booking.canProposeReschedule && !open && (
        <button type="button" className="pj-btn pj-btn--soft" onClick={() => setOpen(true)}>
          {t("Change time")}
        </button>
      )}
      {booking.canProposeReschedule && open && (
        <div className="rs-form">
          <div className="pj-field">
            <label htmlFor={`rs-start-${booking.id}`}>{t("New start time")}</label>
            <DateTimeField
              id={`rs-start-${booking.id}`}
              value={start}
              dateLabel={t("New start date")}
              timeLabel={t("New start time")}
              empty={t("Choose a time")}
              onChange={setStart}
            />
          </div>
          <div className="pj-field">
            <label htmlFor={`rs-reason-${booking.id}`}>{t("Reason (optional)")}</label>
            <textarea id={`rs-reason-${booking.id}`} rows="2" maxLength="500" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <p className="bx-tz">{t("Ethiopia time. The end time moves with it.")}</p>
          {error && (
            <p className="pj-error" role="alert">
              {error}
            </p>
          )}
          <div className="rs-btns">
            <button type="button" className="pj-btn pj-btn--dark" disabled={!!busy} onClick={send}>
              {t("Send request")}
            </button>
            <button type="button" className="pj-btn pj-btn--soft" onClick={() => setOpen(false)}>
              {t("Close")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
