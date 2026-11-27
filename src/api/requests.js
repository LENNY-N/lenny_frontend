import { api } from "./client.js";
const R = "/customers/me/requests";
export const createRequest = (body) => api(R, { method: "POST", body });
export const listRequests = (page = 0, size = 20) => api(`${R}?page=${page}&size=${size}`);
export const getRequest = (id) => api(`${R}/${id}`);
export const publishRequest = (id) => api(`${R}/${id}/request-publication`, { method: "POST" });
export const cancelRequest = (id) => api(`${R}/${id}/cancel`, { method: "POST" });
export function uploadAttachment(id, file) {
  const form = new FormData();
  form.append("file", file, file.name);
  return api(`${R}/${id}/attachments`, { method: "POST", body: form });
}
export const getPostingFee = (id) => api(`${R}/${id}/posting-fee`);
export const startPostingFeePayment = (id, details) =>
  api(`${R}/${id}/posting-fee/payments`, { method: "POST", body: details });
export const listRequestProposals = (id) => api(`${R}/${id}/proposals`);

export const rejectProposal = (id) => api(`/customers/me/proposals/${id}/reject`, { method: "POST" });
export const acceptProposal = (id, scheduledStart, scheduledEnd, weeklyOccurrences) => {
  const body = { scheduledStart, scheduledEnd };
  if (weeklyOccurrences > 1) body.weeklyOccurrences = weeklyOccurrences;
  return api(`/customers/me/proposals/${id}/accept`, { method: "POST", body });
};
export const listBookings = (page = 0, size = 50) => api(`/customers/me/bookings?page=${page}&size=${size}`);
export const getBooking = (id) => api(`/customers/me/bookings/${id}`);
export const cancelBooking = (id, reason) =>
  api(`/customers/me/bookings/${id}/cancel`, { method: "POST", body: { reason: reason || null } });
export const confirmCompletion = (id) => api(`/customers/me/bookings/${id}/confirm-completion`, { method: "POST" });
export const rateProvider = (id, rating, comment) =>
  api(`/customers/me/bookings/${id}/provider-feedback`, { method: "POST", body: { rating, comment: comment || null } });
export const STATUS_TEXT = {
  DRAFT: "Draft",
  AWAITING_POSTING_FEE: "Awaiting posting fee",
  OPEN: "Open",
  PROVIDER_SELECTED: "Provider selected",
  CANCELLED: "Cancelled",
};
