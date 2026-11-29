import { api } from "./client.js";
const q = (o) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => v !== "" && v != null && p.set(k, v));
  return p.toString();
};
export const getDashboard = () => api("/admin/dashboard");
export const listVerifications = (o = {}) => api("/admin/verifications?" + q(o));
export const getVerification = (id) => api(`/admin/verifications/${id}`);
export const decideVerification = (id, decision, reason, submissionId) =>
  api(`/admin/verifications/${id}/decision`, { method: "POST", body: { decision, reason, submissionId } });
export const listAdminCategories = () => api("/admin/categories");
export const createCategory = (body) => api("/admin/categories", { method: "POST", body });
export const updateCategory = (id, body) => api(`/admin/categories/${id}`, { method: "PATCH", body });
export const listAdminReports = (o = {}) => api("/admin/reports?" + q(o));
export const reviewReport = (id, status, moderationNote) =>
  api(`/admin/reports/${id}/review`, { method: "POST", body: { status, moderationNote: moderationNote || null } });
export const listAdminCases = (o = {}) => api("/admin/support-cases?" + q(o));
export const reviewCase = (id, body) => api(`/admin/support-cases/${id}/review`, { method: "POST", body });
export const listAuditEvents = (o = {}) => api("/admin/audit-events?" + q(o));
