import { api } from "./client.js";
import { confirmProviderEvidence } from "../utils/providerEvidence.js";
// Sub-cities list for the area dropdowns. No login needed.
export const getDistricts = () => api("/districts", { auth: false });
// Service categories for the dropdowns. No login needed.
export const getCategories = async () => {
  const list = await api("/categories", { auth: false });
  if (!Array.isArray(list) || list.some(c => !c?.id || !c?.name || (c.subcategories != null && !Array.isArray(c.subcategories))))
    throw new Error("Couldn’t load services. Please try again.");
  return list;
};
// Reads the customer profile.
export const getCustomerProfile = () => api("/customers/me/profile");
// Creates or updates the customer profile.
export const saveCustomerProfile = (body) => api("/customers/me/profile", { method: "PUT", body });
// Creates or updates the provider profile.
export const saveProviderProfile = (body) => api("/providers/me/profile", { method: "PUT", body });
// Saves the categories the provider works in.
export const saveProviderCategories = (categoryIds) =>
  api("/providers/me/categories", { method: "PUT", body: { categoryIds } });
// Makes a flat list for a dropdown: "Category" and "Category › Subcategory", in English or Amharic.
export function categoryOptions(categories, lang) {
  const name = (c) => (lang === "am" ? c.name.am || c.name.en : c.name.en || c.name.am);
  const out = [];
  for (const c of categories || []) {
    out.push({ id: c.id, label: name(c) });
    for (const s of c.subcategories || []) out.push({ id: s.id, label: name(c) + " › " + name(s) });
  }
  return out;
}
// Sends the ID documents. The backend wants the info (metadata) and the files in one form.
function submitVerification(path, items) {
  const form = new FormData();
  // The identifiers are fixed names such as identity-front and selfie, so they are sent as they are.
  const evidence = items.map((it) => ({ identifier: it.identifier, type: it.type }));
  form.append("metadata", new Blob([JSON.stringify({ evidence })], { type: "application/json" }));
  items.forEach((it) => form.append("files", it.file, it.file.name));
  return api(path, { method: "POST", body: form });
}
// Provider sends documents for verification.
export const submitProviderVerification = async (items) =>
  confirmProviderEvidence(await submitVerification("/providers/me/verification/submissions", items), items);
// Customer sends documents for verification.
export const submitCustomerVerification = (items) =>
  submitVerification("/customers/me/verification/submissions", items);
// Returns null when no verification exists yet (404), so the page can show the upload form.
export const getCustomerVerification = () =>
  api("/customers/me/verification").catch((e) => {
    if (e.status === 404) return null;
    throw e;
  });
// Same as the customer one but for the provider.
export const getProviderVerification = () =>
  api("/providers/me/verification").catch((e) => {
    if (e.status === 404) return null;
    throw e;
  });
// A verification counts as submitted only when it has a submittedAt date.
export const isSubmitted = (v) => Boolean(v && v.submittedAt);
// Provider weekly schedule.
export const getAvailability = () => api("/providers/me/availability");
// Saves the schedule. The backend sometimes answers 409, so we clear the old schedule and try again. If that fails we put the old one back.
export async function saveAvailability(body, previous) {
  const put = (b) => api("/providers/me/availability", { method: "PUT", body: b });
  try {
    return await put(body);
  } catch (e) {
    if (e.status !== 409) throw e;
  }
  await put({ available: false, ranges: [] });
  try {
    return await put(body);
  } catch (e) {
    if (previous && (previous.ranges || []).length > 0) {
      await put({
        available: Boolean(previous.available),
        ranges: previous.ranges.map((r) => ({
          dayOfWeek: r.dayOfWeek,
          startTime: r.startTime,
          endTime: r.endTime,
        })),
      }).catch(() => {});
    }
    throw e;
  }
}
// Search for approved providers. Empty filters are not sent.
export function listProviders(filters = {}) {
  const q = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== "" && v !== null && v !== void 0 && v !== false && v !== 0) q.set(k, String(v));
  });
  const s = q.toString();
  return api("/providers" + (s ? "?" + s : ""));
}
// One provider public page.
// Adds a Previous Work entry with a photo. The backend saves it and returns the entry with the photo link.
export function uploadWorkPhoto(title, description, file) {
  const form = new FormData();
  form.append("title", new Blob([title], { type: "text/plain" }));
  form.append("description", new Blob([description], { type: "text/plain" }));
  form.append("file", file, file.name);
  return api("/providers/me/previous-work", { method: "POST", body: form });
}
export const getPublicProvider = (id) => api("/providers/" + encodeURIComponent(id));
// Reviews of a provider, 5 at a time.
export const getProviderReviews = (id, page = 0, size = 5) =>
  api("/providers/" + encodeURIComponent(id) + "/reviews?page=" + page + "&size=" + size);
// Compare 2 to 5 providers. The backend returns them side by side.
export const compareProviders = (ids) =>
  api("/providers/compare?" + ids.map((i) => "ids=" + encodeURIComponent(i)).join("&"));
