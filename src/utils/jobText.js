import { STATUS_TEXT } from "../api/requests.js";
// Names for invitation statuses.
export const INVITE_TEXT = {
  PENDING: "Waiting for the provider",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  WITHDRAWN: "Withdrawn",
  EXPIRED: "Expired",
  UNAVAILABLE: "Unavailable",
};
// Names for booking statuses.
export const BOOKING_TEXT = {
  CONFIRMED: "Confirmed",
  IN_PROGRESS: "In progress",
  COMPLETION_PENDING: "Waiting for your confirmation",
  UNDER_REVIEW: "Under review",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
// Names for proposal statuses.
export const PROPOSAL_TEXT = {
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  EXPIRED: "Expired",
};
// Status text of a job. For a direct invitation it shows the invitation status until a provider is chosen.
// Text after a status in the booking history. A support case id means nothing to the user, so it is replaced with a sentence.
export const historyReason = (reason, t) =>
  !reason ? "" : /^support case\b/i.test(reason.trim()) ? t("A support case was opened for this booking.") : reason;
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
// Formats a date in Ethiopia time, in English or Amharic.
export const when = (iso, lang, withTime = false) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return String(iso);
  const zone = { timeZone: "Africa/Addis_Ababa" };
  if (lang === "am")
    return d.toLocaleString(
      "am-ET",
      withTime ? { dateStyle: "medium", timeStyle: "short", ...zone } : { dateStyle: "medium", ...zone },
    );
  const day = d.toLocaleDateString("en-GB", { dateStyle: "medium", ...zone });
  if (!withTime) return day;
  // English always shows a 12-hour time like 2:30 PM, never 14:30.
  return `${day}, ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, ...zone })}`;
};
// Shows a price like ETB 1,500.
export const money = (n, cur = "ETB") => `${cur} ${Number(n).toLocaleString("en-US")}`;
// Budget as text: a range, a minimum or a maximum.
export const budgetText = (r) => {
  const lo = r.budgetMin,
    hi = r.budgetMax;
  if (lo != null && hi != null) return `ETB ${lo} – ${hi}`;
  if (lo != null) return `ETB ${lo}+`;
  if (hi != null) return `ETB ≤ ${hi}`;
  return "";
};
// The job title. If there is none, the first part of the description is used.
export const titleText = (x, max = 90) => {
  if (x.title) return x.title;
  const d = x.description || "";
  return d.length > max ? d.slice(0, max) + "…" : d;
};
// Categories where a weekly repeat is allowed: tutoring and house cleaning.
const WEEKLY_ROOTS = ["10000000-0000-4000-8000-000000000003", "10000000-0000-4000-8000-000000000009"];
// Checks if the chosen category (or its parent) allows weekly jobs.
export function supportsWeekly(cats, categoryId) {
  for (const c of cats || []) {
    const kids = c.subcategories || [];
    if (c.id === categoryId || kids.some((s) => s.id === categoryId)) {
      const name = String((c.name && c.name.en) || "")
        .trim()
        .toLowerCase();
      return WEEKLY_ROOTS.includes(c.id) || name === "tutoring" || name === "house cleaning";
    }
  }
  return false;
}
// Checks if the backend allows an action on a booking. If it does not send the list, we use the fallback.
export const hasAction = (b, action, fallback) =>
  Array.isArray(b.availableActions) ? b.availableActions.some((a) => a.action === action) : fallback;
// Only accepts real Google Maps links (https). The backend has the same rule.
export const isMapUrl = (u) => {
  try {
    const x = new URL(String(u).trim());
    const p = x.pathname || "";
    if (x.protocol !== "https:" || x.username || x.password || (x.port && x.port !== "443")) return false;
    const h = x.hostname.toLowerCase();
    if (h === "maps.app.goo.gl") return p.replace(/\//g, "") !== "";
    if (h === "goo.gl") return p.startsWith("/maps/") && p.length > 6;
    if (h === "google.com" || h === "www.google.com") return p === "/maps" || p.startsWith("/maps/");
    if (h === "maps.google.com") return p === "" || p === "/" || p === "/maps" || p.startsWith("/maps/");
    return false;
  } catch (e) {
    return false;
  }
};
// Joins small pieces of text with a dot between them and skips the empty ones.
export const joinMeta = (...parts) => parts.filter(Boolean).join(" · ");
