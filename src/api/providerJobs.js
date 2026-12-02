import { api } from "./client.js";
// Start of every provider URL.
const P = "/providers/me";
// Helper for lists that come in pages.
const paged = (path, page, size) => api(`${P}${path}?page=${page}&size=${size}`);
// Open jobs the provider can send a proposal to.
export const listJobs = (page = 0, size = 20) => paged("/jobs", page, size);
// One job. The exact address is hidden until the booking.
export const getJob = (requestId) => api(`${P}/jobs/${requestId}`);
// Invitations customers sent to this provider.
export const listInvitations = (page = 0, size = 50) => paged("/invitations", page, size);
// Provider says yes to an invitation.
export const acceptInvitation = (id) => api(`${P}/invitations/${id}/accept`, { method: "POST" });
// Provider says no to an invitation.
export const declineInvitation = (id) => api(`${P}/invitations/${id}/decline`, { method: "POST" });
// Sends a price and timeline for a job.
export const submitProposal = (requestId, body) =>
  api(`${P}/requests/${requestId}/proposals`, { method: "POST", body });
// Provider takes the proposal back.
export const withdrawProposal = (id) => api(`${P}/proposals/${id}/withdraw`, { method: "POST" });
// All bookings of the provider.
export const listProviderBookings = (page = 0, size = 50) => paged("/bookings", page, size);
// Only the bookings that are still going on.
export const listCurrentBookings = (page = 0, size = 50) => api(`${P}/bookings?current=true&page=${page}&size=${size}`);

// Provider starts the job.
export const startBooking = (id) => api(`${P}/bookings/${id}/start`, { method: "POST" });
// Provider says the job is done. The customer then confirms it.
export const reportComplete = (id) => api(`${P}/bookings/${id}/report-complete`, { method: "POST" });
// Provider rates the customer after the job.
export const rateCustomer = (id, rating, comment) =>
  api(`${P}/bookings/${id}/customer-feedback`, { method: "POST", body: { rating, comment: comment || null } });
// Provider asks to move a confirmed booking to a new start time. The end moves with it.
export const proposeProviderReschedule = (id, scheduledStart, reason) =>
  api(`${P}/bookings/${id}/reschedule`, { method: "POST", body: { scheduledStart, reason: reason || null } });
// Provider answers a reschedule request: ACCEPT, DECLINE or WITHDRAW.
export const respondProviderReschedule = (id, rescheduleId, decision) =>
  api(`${P}/bookings/${id}/reschedule/${rescheduleId}/respond`, { method: "POST", body: { decision } });
// The backend does not give a provider the proposal they sent, so we keep a copy in the browser.
const KEY = "lenny-my-proposals";
// Reads the saved proposals. Gives an empty object if nothing is saved.
export function getMyProposals() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (e) {
    return {};
  }
}
// Saves the proposal after it was sent.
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
// Deletes the saved proposal, for example after withdrawing it.
export function forgetProposal(requestId) {
  try {
    const all = getMyProposals();
    delete all[requestId];
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch (e) {}
}
