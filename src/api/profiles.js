import { api } from "./client.js";
export const getDistricts = () => api("/districts", { auth: false });
export const getCategories = () => api("/categories", { auth: false });
export const getCustomerProfile = () => api("/customers/me/profile");
export const saveCustomerProfile = (body) => api("/customers/me/profile", { method: "PUT", body });
export const saveProviderProfile = (body) => api("/providers/me/profile", { method: "PUT", body });
export const saveProviderCategories = (categoryIds) =>
  api("/providers/me/categories", { method: "PUT", body: { categoryIds } });
export function categoryOptions(categories, lang) {
  const name = (c) => (lang === "am" ? c.name.am || c.name.en : c.name.en || c.name.am);
  const out = [];
  for (const c of categories || []) {
    out.push({ id: c.id, label: name(c) });
    for (const s of c.subcategories || []) out.push({ id: s.id, label: name(c) + " › " + name(s) });
  }
  return out;
}
function submitVerification(path, items) {
  const form = new FormData();
  const evidence = items.map((it, i) => ({
    identifier: it.identifier + "-" + (i + 1),
    type: it.type,
  }));
  form.append("metadata", new Blob([JSON.stringify({ evidence })], { type: "application/json" }));
  items.forEach((it) => form.append("files", it.file, it.file.name));
  return api(path, { method: "POST", body: form });
}
export const submitProviderVerification = (items) =>
  submitVerification("/providers/me/verification/submissions", items);
export const submitCustomerVerification = (items) =>
  submitVerification("/customers/me/verification/submissions", items);
export const getCustomerVerification = () =>
  api("/customers/me/verification").catch((e) => {
    if (e.status === 404) return null;
    throw e;
  });
export const getProviderVerification = () =>
  api("/providers/me/verification").catch((e) => {
    if (e.status === 404) return null;
    throw e;
  });
export const isSubmitted = (v) => Boolean(v && v.submittedAt);
export const getAvailability = () => api("/providers/me/availability");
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
export function listProviders(filters = {}) {
  const q = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== "" && v !== null && v !== void 0 && v !== false && v !== 0) q.set(k, String(v));
  });
  const s = q.toString();
  return api("/providers" + (s ? "?" + s : ""));
}
export const getPublicProvider = (id) => api("/providers/" + encodeURIComponent(id));
export const getProviderReviews = (id, page = 0, size = 5) =>
  api("/providers/" + encodeURIComponent(id) + "/reviews?page=" + page + "&size=" + size);
export const compareProviders = (ids) =>
  api("/providers/compare?" + ids.map((i) => "ids=" + encodeURIComponent(i)).join("&"));
