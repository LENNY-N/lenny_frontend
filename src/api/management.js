import { api } from "./client.js";
export const changeAccountStatus = (id, status) => api(`/admin/accounts/${encodeURIComponent(id)}/status`, { method: "POST", body: { status } });
export const listFeedback = (page = 0) => api(`/admin/feedback?page=${page}&size=20`);
export const moderateFeedback = (id, visible, reason) => api(`/admin/feedback/${id}/moderation`, { method: "POST", body: { visible, reason } });
export const listBlocks = () => api("/me/blocks");
export const unblockAccount = (id) => api(`/me/blocks/${encodeURIComponent(id)}`, { method: "DELETE" });
export const listMyReports = (page = 0) => api(`/me/reports?page=${page}&size=20`);
export const getAccount = () => api("/me");
export const linkGoogle = (idToken) => api("/me/auth-identities/google", { method: "POST", body: { idToken } });
export const requestPhoneVerification = (phone) => api("/me/contact-verification/phone/otp", { method: "POST", body: { phone } });
export const verifyPhone = (challengeId, code) => api("/me/contact-verification/phone/otp/verify", { method: "POST", body: { challengeId, code } });

export const listAdminAccounts = (filters = {}) => {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value !== "" && value != null) query.set(key, value); });
  return api(`/admin/accounts?${query}`);
};
export const getAdminAccount = id => api(`/admin/accounts/${encodeURIComponent(id)}`);
export const changeAdminAccess = (id, enabled) => api(`/admin/accounts/${encodeURIComponent(id)}/admin-access`, {
  method: "PUT", body: { enabled },
});
export const deleteAdminAccount = id => api(`/admin/accounts/${encodeURIComponent(id)}`, { method: "DELETE" });
