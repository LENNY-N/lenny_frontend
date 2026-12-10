const LOGOUT_KEY = "lenny-logged-out";
export const LOGOUT_EVENT = "lenny:logout";
let loggedOut = false;

// Only a boolean is retained, never an email address or password.
export function wasLoggedOut() {
  try { return loggedOut || sessionStorage.getItem(LOGOUT_KEY) === "1"; }
  catch { return loggedOut; }
}

export function markLoggedOut() {
  loggedOut = true;
  try { sessionStorage.setItem(LOGOUT_KEY, "1"); } catch {}
  if (typeof window !== "undefined") window.dispatchEvent(new Event(LOGOUT_EVENT));
}

export function clearLogoutMarker() {
  loggedOut = false;
  try { sessionStorage.removeItem(LOGOUT_KEY); } catch {}
}
