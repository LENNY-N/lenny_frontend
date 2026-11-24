import { STATUS_TEXT } from "../api/requests.js";
export const INVITE_TEXT = {
  PENDING: "Waiting for the provider",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  WITHDRAWN: "Withdrawn",
  EXPIRED: "Expired",
};
export const BOOKING_TEXT = {
  CONFIRMED: "Confirmed",
  IN_PROGRESS: "In progress",
  COMPLETION_PENDING: "Waiting for your confirmation",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
export const PROPOSAL_TEXT = {
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  EXPIRED: "Expired",
};
export const requestStatus = (r, t) => {
  if (
    r.type === "DIRECT_INVITATION" &&
    r.invitationStatus &&
    r.status !== "PROVIDER_SELECTED" &&
    r.status !== "CANCELLED"
  )
    return t(INVITE_TEXT[r.invitationStatus] || r.invitationStatus);
  return t(STATUS_TEXT[r.status] || r.status);
};
export const when = (iso, lang, withTime = false) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return String(iso);
  return d.toLocaleString(
    lang === "am" ? "am-ET" : "en-GB",
    withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" },
  );
};
export const money = (n, cur = "ETB") => `${cur} ${Number(n).toLocaleString("en-US")}`;
export const budgetText = (r) => {
  const lo = r.budgetMin,
    hi = r.budgetMax;
  if (lo != null && hi != null) return `ETB ${lo} – ${hi}`;
  if (lo != null) return `ETB ${lo}+`;
  if (hi != null) return `ETB ≤ ${hi}`;
  return "-";
};
