// Remembers in this browser which jobs the user has already rated, so the rating form does not come back.
// The backend also refuses a second rating (FEEDBACK_ALREADY_EXISTS), so a rating made on another device is caught too.
const KEY = "lenny-rated";
function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (e) {
    return {};
  }
}
// kind is "customer" (customer rated the provider) or "provider" (provider rated the customer).
// Returns { stars } if the user already rated this booking, or null.
export const getRated = (kind, bookingId) => read()[kind + ":" + bookingId] || null;
// Saves that the user rated this booking. stars is 0 when it was rated before and the number is not known.
export function setRated(kind, bookingId, stars) {
  try {
    const all = read();
    all[kind + ":" + bookingId] = { stars: stars || 0 };
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch (e) {}
}
