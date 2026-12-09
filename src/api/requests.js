import { api } from "./client.js";
// Start of every job request URL for the customer.
const R = "/customers/me/requests";
// Creates a job as a draft.
export const createRequest = (body) => api(R, { method: "POST", body });
// Customer jobs, 20 per page.
export const listRequests = (page = 0, size = 20) => api(`${R}?page=${page}&size=${size}`);
// One job with its details.
export const getRequest = (id) => api(`${R}/${id}`);
// Asks the backend to publish the job, after the posting fee.
export const publishRequest = (id) => api(`${R}/${id}/request-publication`, { method: "POST" });
// Customer cancels the job.
export const cancelRequest = (id) => api(`${R}/${id}/cancel`, { method: "POST" });
// Uploads a photo or file for the job.
export function uploadAttachment(id, file) {
  const form = new FormData();
  form.append("file", file, file.name);
  return api(`${R}/${id}/attachments`, { method: "POST", body: form });
}
// Posting fee amount and payment status.
export const getPostingFee = (id) => api(`${R}/${id}/posting-fee`);
// Sends the bank transfer details for the fee.
export const startPostingFeePayment = (id, details) =>
  api(`${R}/${id}/posting-fee/payments`, { method: "POST", body: details });
// Proposals providers sent for this job.
export const listRequestProposals = (id) => api(`${R}/${id}/proposals`);

// Customer says no to a proposal.
export const rejectProposal = (id) => api(`/customers/me/proposals/${id}/reject`, { method: "POST" });
// Customer accepts a proposal and picks the date and time. weeklyOccurrences is only sent for weekly jobs.
export const acceptProposal = (id, scheduledStart, scheduledEnd, weeklyOccurrences) => {
  const body = { scheduledStart, scheduledEnd };
  if (weeklyOccurrences > 1) body.weeklyOccurrences = weeklyOccurrences;
  return api(`/customers/me/proposals/${id}/accept`, { method: "POST", body });
};
// Bookings of the customer.
export const listBookings = (page = 0, size = 50) => api(`/customers/me/bookings?page=${page}&size=${size}`);
// One booking.
export const getBooking = (id) => api(`/customers/me/bookings/${id}`);
// Cancel a booking, with a reason if the customer wrote one.
export const cancelBooking = (id, reason) =>
  api(`/customers/me/bookings/${id}/cancel`, { method: "POST", body: { reason: reason || null } });
// Customer confirms the job was done.
export const confirmCompletion = (id) => api(`/customers/me/bookings/${id}/confirm-completion`, { method: "POST" });
// Customer rates the provider.
export const rateProvider = (id, rating, comment) =>
  api(`/customers/me/bookings/${id}/provider-feedback`, { method: "POST", body: { rating, comment: comment || null } });
// Readable names for the job status codes.
export const STATUS_TEXT = {
  DRAFT: "Draft",
  AWAITING_POSTING_FEE: "Awaiting posting fee",
  OPEN: "Open",
  PROVIDER_SELECTED: "Provider selected",
  CANCELLED: "Cancelled",
};
// Asks the backend for an advisory category from the job description. The customer confirms the answer.
export const suggestCategory = (description) =>
  api("/customers/me/category-suggestions", { method: "POST", body: { description } });
// Customer asks to move a confirmed booking to a new start time. The end moves with it.
export const proposeReschedule = (id, scheduledStart, reason) =>
  api(`/customers/me/bookings/${id}/reschedule`, { method: "POST", body: { scheduledStart, reason: reason || null } });
// Customer answers a reschedule request: ACCEPT, DECLINE or WITHDRAW.
export const respondReschedule = (id, rescheduleId, decision) =>
  api(`/customers/me/bookings/${id}/reschedule/${rescheduleId}/respond`, { method: "POST", body: { decision } });
