import { api } from "./client.js";
const P = "/providers/me";
const paged = (path, page, size) => api(`${P}${path}?page=${page}&size=${size}`);
export const listJobs = (page = 0, size = 20) => paged("/jobs", page, size);
export const getJob = (requestId) => api(`${P}/jobs/${requestId}`);
export const listInvitations = (page = 0, size = 50) => paged("/invitations", page, size);
export const acceptInvitation = (id) => api(`${P}/invitations/${id}/accept`, { method: "POST" });
export const declineInvitation = (id) => api(`${P}/invitations/${id}/decline`, { method: "POST" });
export const submitProposal = (requestId, body) =>
  api(`${P}/requests/${requestId}/proposals`, { method: "POST", body });
export const withdrawProposal = (id) => api(`${P}/proposals/${id}/withdraw`, { method: "POST" });
export const listProviderBookings = (page = 0, size = 50) => paged("/bookings", page, size);
export const listCurrentBookings = (page = 0, size = 50) => api(`${P}/bookings?current=true&page=${page}&size=${size}`);

export const startBooking = (id) => api(`${P}/bookings/${id}/start`, { method: "POST" });
export const reportComplete = (id) => api(`${P}/bookings/${id}/report-complete`, { method: "POST" });
export const rateCustomer = (id, rating, comment) =>
  api(`${P}/bookings/${id}/customer-feedback`, { method: "POST", body: { rating, comment: comment || null } });
const KEY = "lenny-my-proposals";
export function getMyProposals() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (e) {
    return {};
  }
}
export function rememberProposal(requestId, proposal) {
  try {
    const all = getMyProposals();
    all[requestId] = {
      id: proposal.id,
      price: proposal.proposedPrice,
      timeline: proposal.expectedTimeline,
      weekly: proposal.weeklyOccurrences || 1,
    };
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch (e) {}
}
export function forgetProposal(requestId) {
  try {
    const all = getMyProposals();
    delete all[requestId];
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch (e) {}
}
