import { api } from "./client.js";
import { categoryHierarchy } from "../utils/categoryHierarchy.js";
// Turns an object into a query string like "status=PENDING". Empty values are skipped.
const q = (o) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => v !== "" && v != null && p.set(k, v));
  return p.toString();
};
// Numbers for the admin overview page.
export const getDashboard = () => api("/admin/dashboard");
// List of verification requests, can be filtered by status or type.
export const listVerifications = (o = {}) => api("/admin/verifications?" + q(o));
// One verification with its documents.
export const getVerification = (id) => api(`/admin/verifications/${id}`);
// Admin approves or rejects the attempt that was reviewed. The backend needs the reason and that attempt's id.
export const decideVerification = (id, decision, reason, submissionId) =>
  api(`/admin/verifications/${id}/decision`, { method: "POST", body: { decision, reason, submissionId } });
// All categories, including the inactive ones.
export const listAdminCategories = () => api("/admin/categories").then(categoryHierarchy);
// Adds a category or a subcategory.
export const createCategory = (body) => api("/admin/categories", { method: "POST", body });
// Renames or turns a category on or off.
export const updateCategory = (id, body) => api(`/admin/categories/${id}`, { method: "PATCH", body });
// Reports that users sent about each other.
export const listAdminReports = (o = {}) => api("/admin/reports?" + q(o));
// Admin marks a report as resolved or dismissed and can leave a note.
export const reviewReport = (id, status, moderationNote) =>
  api(`/admin/reports/${id}/review`, { method: "POST", body: { status, moderationNote: moderationNote || null } });
// Support cases from all users.
export const listAdminCases = (o = {}) => api("/admin/support-cases?" + q(o));
// Admin answers or closes a support case.
export const reviewCase = (id, body) => api(`/admin/support-cases/${id}/review`, { method: "POST", body });
// Activity log: who did what and when.
export const listAuditEvents = (o = {}) => api("/admin/audit-events?" + q(o));
