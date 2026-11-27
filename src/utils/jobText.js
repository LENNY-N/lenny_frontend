import { STATUS_TEXT } from "../api/requests.js";
export const INVITE_TEXT = {
  PENDING: "Waiting for the provider",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  WITHDRAWN: "Withdrawn",
  EXPIRED: "Expired",
  UNAVAILABLE: "Unavailable",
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
  const zone = { timeZone: "Africa/Addis_Ababa" };
  return d.toLocaleString(
    lang === "am" ? "am-ET" : "en-GB",
    withTime ? { dateStyle: "medium", timeStyle: "short", ...zone } : { dateStyle: "medium", ...zone },
  );
};
export const money = (n, cur = "ETB") => `${cur} ${Number(n).toLocaleString("en-US")}`;
export const budgetText = (r) => {
  const lo = r.budgetMin,
    hi = r.budgetMax;
  if (lo != null && hi != null) return `ETB ${lo} – ${hi}`;
  if (lo != null) return `ETB ${lo}+`;
  if (hi != null) return `ETB ≤ ${hi}`;
  return "";
};
export const titleText = (x, max = 90) => {
  if (x.title) return x.title;
  const d = x.description || "";
  return d.length > max ? d.slice(0, max) + "…" : d;
};
const WEEKLY_ROOTS = ["10000000-0000-4000-8000-000000000003", "10000000-0000-4000-8000-000000000009"];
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
export const hasAction = (b, action, fallback) =>
  Array.isArray(b.availableActions) ? b.availableActions.some((a) => a.action === action) : fallback;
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
export const joinMeta = (...parts) => parts.filter(Boolean).join(" · ");
