import { useEffect, useState } from "react";
import { setVerification } from "./verification.js";
import { resetOwnPhoto } from "../api/photo.js";
import { api, setTokens, getTokens, onSessionExpired, ApiError } from "../api/client.js";
import { markLoggedOut, clearLogoutMarker } from "./loginPrivacy.js";
// Key where we keep the logged in user (name, role, email) in the browser.
const SESSION_KEY = "lenny-session";
// Components that need to update when the user logs in or out.
const listeners = new Set();
// Home page for each role after login.
export const homeFor = (role) => (role === "admin" ? "/admin" : role === "provider" ? "/provider" : "/home");
// Backend rule for a new password: at least 8 characters, at most 72 bytes, and not a common, numbers-only or one-character password.
const COMMON = [
  "password", "password1", "password123", "password1234", "passw0rd", "qwertyuiop", "qwerty123",
  "abc12345", "letmein123", "iloveyou", "admin123", "welcome1", "lenny123",
];
// Says what is wrong with a new password, or gives an empty text when it is fine.
export function passwordProblem(pw) {
  if ([...pw].length < 8 || !pw.trim()) return "Use at least 8 characters.";
  if (new TextEncoder().encode(pw).length > 72) return "Maximum 72 characters.";
  const low = pw.trim().toLowerCase();
  if (COMMON.includes(low) || /^\d+$/.test(low) || new Set([...low]).size === 1)
    return "Choose a stronger password.";
  return "";
}
// The backend uses names like SERVICE_PROVIDER, so these maps change them to the names we use.
const ROLE_FROM_API = {
  CUSTOMER: "customer",
  SERVICE_PROVIDER: "provider",
  ADMIN: "admin",
};
// Name of the role in the sign-up URL of the backend.
const ROLE_TO_API = { customer: "customers", provider: "service-providers" };
// Verification status from the backend, in lowercase.
const VERIFY_FROM_API = {
  APPROVED: "approved",
  REJECTED: "rejected",
  PENDING: "pending",
};
// Finds the role of the account. Admin wins if the account has several roles. Default is customer.
function roleOf(account) {
  const roles = (account && account.roles) || [];
  return roles.includes("ADMIN") ? "admin" : ROLE_FROM_API[roles.find((r) => ROLE_FROM_API[r])] || "customer";
}
// Reads the marketplace verification status. Pending if there is none.
function verificationOf(account) {
  const list = (account && account.marketplaceVerifications) || [];
  const status = list[0] && VERIFY_FROM_API[String(list[0].status).toUpperCase()];
  return status || "pending";
}
// True when the email was confirmed. Phone accounts have no email, so they count as true.
function emailVerifiedOf(account) {
  const c = account && account.contactVerification;
  return c ? Boolean(c.emailVerified) : true;
}
// After login or sign-up: save the tokens and make the user object the pages use.
function startSession(authResponse, remember = true, keepStorage = false) {
  const account = authResponse.user;
  const stored = setTokens(
    {
      accessToken: authResponse.accessToken,
      refreshToken: authResponse.refreshToken,
    },
    keepStorage ? void 0 : remember,
  );
  if (!stored) throw new ApiError(0, "storage.blocked", "Allow browser storage to sign in, then try again.");
  const previous = getSession();
  // Keep the name we already have for this user. If there is none, use the part of the email before the @.
  const name =
    (previous && previous.id === account.id && previous.name) ||
    (account.email ? account.email.split("@")[0] : account.phone || "");
  setVerification(verificationOf(account));
  const user = {
    id: account.id,
    name,
    role: roleOf(account),
    email: account.email || "",
    phone: account.phone || "",
    emailVerified: emailVerifiedOf(account),
    canSwitch: Boolean(account.canSwitchMarketplaceMode),
  };
  setSession(user);
  return user;
}
// Changes the backend error code into a message the user can understand.
function messageFor(err) {
  if (err instanceof ApiError) {
    if (err.code === "identity.invalid_credentials") return "Wrong email or password.";
    if (err.code === "identity.password_policy")
      return "Choose a stronger password.";
    if (err.code === "identity.contact_already_registered")
      return "This account already exists. Log in instead.";
    if (err.code === "identity.email_not_verified")
      return "Verify your email to continue.";
    if (err.code === "identity.email_verification_cooldown")
      return "Wait a minute before requesting another code.";
    if (err.code === "identity.email_verification_rate_limit") return "Too many requests. Try again in an hour.";
    if (err.code === "identity.email_delivery_unavailable")
      return "Couldn't send the email. Try again later.";
    if (err.code === "identity.email_verification_expired") return "That code has expired. Ask for a new one.";
    if (err.code === "identity.email_verification_used") return "Code already used. Request a new one.";
    if (err.code === "identity.email_verification_invalid") return "That code is not correct.";
    if (err.code === "identity.phone_otp_cooldown") return "Wait before requesting another code.";
    if (err.code === "identity.phone_otp_rate_limit") return "Too many requests. Try again later.";
    if (err.code === "identity.phone_otp_invalid") return "That code is not correct.";
    if (err.code === "identity.phone_otp_expired") return "That code has expired. Ask for a new one.";
    if (err.code === "identity.phone_otp_used") return "Code already used. Request a new one.";
    if (err.code === "identity.phone_otp_attempt_limit") return "Too many attempts. Request a new code.";
    if (err.code === "identity.phone_otp_gateway_unavailable")
      return "Couldn't send the SMS. Try again later.";
    if (err.code && err.code.startsWith("identity.phone_auth_token")) return "Request a new code.";
    if (err.code === "identity.google_auth_unavailable") return "Google sign-in is not available right now.";
    if (err.code === "identity.google_audience_invalid") return "Google sign-in is not set up for this site.";
    if (err.code === "identity.google_token_invalid" || err.code === "identity.google_token_expired")
      return "Google sign-in failed. Try again.";
    if (err.code === "identity.google_email_not_verified") return "Google has not verified this email.";
    if (err.code === "identity.google_account_link_required")
      return "An account with this email already exists. Log in with your password.";
    if (err.code === "identity.google_registration_role_required")
      return "No account uses this Google email. Sign up first.";
    if (err.code === "identity.google_identity_already_linked") return "This Google account is already used by another account.";
    if (err.code === "identity.google_identity_email_mismatch") return "The Google email does not match your account email.";
    if (err.code === "identity.account_inactive") return "This account is suspended or deactivated.";
    if (err.code === "request.validation_failed")
      return "Check your email and password.";
    return err.message;
  }
  return "Something went wrong. Try again.";
}
// Cleans what the user typed: trims, lowercase, and for phone numbers removes the 251 or 0.
function normalizeId(raw) {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (v.includes("@") || v === "admin") return v;
  const digits = v.replace(/[^\d]/g, "").replace(/^(251|0)/, "");
  return digits || v;
}
// Simple email check: something@something.something.
export const isValidId = (raw) => /^\S+@\S+\.\S+$/.test(normalizeId(raw));
// Reads JSON from localStorage and gives the fallback if it is missing or broken.
function readJson(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch (e) {
    return fallback;
  }
}
// Saves JSON to localStorage. Errors are ignored (for example private mode).
function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {}
}
// The saved user, but only if the tokens are still there.
function getSession() {
  if (!getTokens()) return null;
  return readJson(SESSION_KEY, null);
}
// Saves the user and tells every component. If it is a different user, the old photo is removed.
function setSession(user) {
  const prev = readJson(SESSION_KEY, null);
  if (!user || !prev || prev.id !== user.id) resetOwnPhoto();
  if (user) {
    writeJson(SESSION_KEY, user);
    clearLogoutMarker();
  }
  else {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
    markLoggedOut();
  }
  listeners.forEach((fn) => fn(user));
}
// Finishes the login. If the role chosen does not match the account, it logs out again and shows an error.
async function enter(res, role, remember) {
  const actual = roleOf(res.user);
  if (actual !== "admin" && role && actual !== role) {
    setTokens({
      accessToken: res.accessToken,
      refreshToken: res.refreshToken,
    });
    try {
      await api("/auth/logout", { method: "POST" });
    } catch (e) {}
    setTokens(null);
    return {
      ok: false,
      error: `This is a ${actual === "provider" ? "Service Provider" : "Customer"} account. Choose that role above.`,
    };
  }
  const user = startSession(res, remember);
  await loadName(user);
  return { ok: true, user };
}
// Takes the name from the profile of the current role.
async function loadName(user) {
  if (user.role !== "customer" && user.role !== "provider") return;
  try {
    const profile = await api(user.role === "provider" ? "/providers/me/profile" : "/customers/me/profile");
    if (profile && profile.fullName) {
      user.name = profile.fullName;
      setSession({ ...user });
    }
  } catch (e) {}
}
// A provider switches between customer and provider. The backend gives new tokens, so the old ones are replaced.
export async function switchMode(mode) {
  try {
    const res = await api("/me/marketplace-mode", { method: "POST", body: { mode } });
    const user = startSession(res, true, true);
    await loadName(user);
    return { ok: true, user };
  } catch (err) {
    if (err instanceof ApiError && err.code === "identity.marketplace_mode_session_expired")
      return { ok: false, error: "Log in again to switch." };
    return { ok: false, error: messageFor(err) };
  }
}
// Logs in with email and password.
export async function login(identifier, password, role, remember = true) {
  const email = String(identifier || "")
    .trim()
    .toLowerCase();
  if (!email.includes("@")) return { ok: false, error: "Log in with your email address." };
  try {
    const res = await api("/auth/login", {
      method: "POST",
      body: { email, password },
      auth: false,
    });
    return await enter(res, role, remember);
  } catch (err) {
    const unverified = err instanceof ApiError && err.code === "identity.email_not_verified";
    return { ok: false, error: messageFor(err), unverified: unverified ? email : "" };
  }
}
// Creates a customer or provider account. Only providers send the phone number.
export async function register({ identifier, password, role, phone }) {
  const v = String(identifier || "")
    .trim()
    .toLowerCase();
  if (!v.includes("@")) return { ok: false, error: "Sign up with your email address." };
  try {
    const res = await api("/auth/register/" + ROLE_TO_API[role], {
      method: "POST",
      body: role === "provider" && phone ? { email: v, password, phone } : { email: v, password },
      auth: false,
    });
    return { ok: true, user: startSession(res) };
  } catch (err) {
    return { ok: false, error: messageFor(err) };
  }
}
// Logs in or signs up with a Google ID token. Only a first sign-up needs the role. isNew says if the profile still has to be filled in.
export async function googleSignIn({ idToken, mode, role, phone, remember = true }) {
  try {
    const body = { idToken };
    if (mode === "signup") {
      body.requestedRole = role === "provider" ? "SERVICE_PROVIDER" : "CUSTOMER";
      if (phone) body.phone = phone;
    }
    const res = await api("/auth/google", { method: "POST", body, auth: false });
    const out = await enter(res, mode === "signup" ? role : void 0, remember);
    if (!out.ok) return out;
    let isNew = false;
    try {
      await api(out.user.role === "provider" ? "/providers/me/profile" : "/customers/me/profile");
    } catch (e) {
      isNew = e instanceof ApiError && e.status === 404;
    }
    return { ...out, isNew };
  } catch (err) {
    return { ok: false, error: messageFor(err) };
  }
}
// Step 1 of phone login: the backend sends a code by SMS.
export async function phoneRequestCode(phone) {
  try {
    const r = await api("/auth/phone/otp", { method: "POST", body: { phone }, auth: false });
    return { ok: true, challengeId: r.challengeId };
  } catch (err) {
    return { ok: false, error: messageFor(err) };
  }
}
// Step 2 of phone login: check the code, then log in or sign up with the token we got.
export async function phoneContinue({ challengeId, code, mode, role, remember = true }) {
  try {
    const v = await api("/auth/phone/otp/verify", { method: "POST", body: { challengeId, code }, auth: false });
    const path = mode === "login" ? "/auth/login/phone" : "/auth/register/phone/" + ROLE_TO_API[role];
    const res = await api(path, { method: "POST", body: { verificationToken: v.verificationToken }, auth: false });
    if (mode === "login") return await enter(res, role, remember);
    return { ok: true, user: startSession(res) };
  } catch (err) {
    if (err instanceof ApiError && err.code === "identity.invalid_credentials")
      return { ok: false, error: "No account uses this phone number. Sign up first." };
    return { ok: false, error: messageFor(err) };
  }
}
// Sends a new 6-digit code to the email.
export async function resendVerification(email) {
  try {
    await api("/auth/email/verification/resend", { method: "POST", body: { email }, auth: false });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: messageFor(err) };
  }
}
// Checks the 6-digit code. If it is right the banner can disappear.
export async function verifyEmailCode(email, code) {
  try {
    await api("/auth/email/verify", { method: "POST", body: { email, code }, auth: false });
    const s = getSession();
    if (s && s.email === email && !s.emailVerified) setSession({ ...s, emailVerified: true });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: messageFor(err) };
  }
}
// Asks the backend again if the email and the verification are done (used when the user comes back to the tab).
export async function refreshEmailStatus() {
  const s = getSession();
  if (!s) return null;
  try {
    const me = await api("/me");
    const verified = emailVerifiedOf(me);
    const canSwitch = Boolean(me.canSwitchMarketplaceMode);
    if (verified !== s.emailVerified || canSwitch !== Boolean(s.canSwitch))
      setSession({ ...s, emailVerified: verified, canSwitch });
    if (roleOf(me) !== "admin") setVerification(verificationOf(me));
    return verified;
  } catch (e) {
    return s.emailVerified;
  }
}
// Changes the name in the saved user after the profile is saved.
export function updateSessionName(name) {
  const s = getSession();
  if (s && name) setSession({ ...s, name });
}
// Deletes the account. If the backend refuses (403) we show a message.
export async function deleteAccount() {
  try {
    await api("/me", { method: "DELETE" });
    setTokens(null);
    setSession(null);
    return { ok: true };
  } catch (err) {
    if (err instanceof ApiError && err.status === 403)
      return { ok: false, error: "This account cannot be deleted here." };
    return { ok: false, error: err instanceof ApiError ? err.message : "Something went wrong. Try again." };
  }
}
// Tells the backend, removes the tokens and clears the user. The screen does not wait for the backend.
export function logout() {
  if (getTokens()) {
    api("/auth/logout", { method: "POST" }).catch(() => {});
  }
  setTokens(null);
  setSession(null);
}
// Hook for the pages. Gives the current user and the login, register and logout functions.
export default function useAuth() {
  const [user, setUser] = useState(getSession);
  useEffect(() => {
    listeners.add(setUser);
    setUser(getSession());
    return () => listeners.delete(setUser);
  }, []);
  return [user, { login, register, logout }];
}
// If the token cannot be renewed, the user is logged out.
onSessionExpired(() => setSession(null));
// Signing out in another tab must also remove its protected UI here.
if (typeof window !== "undefined") window.addEventListener("storage", event => {
  if (event.key === SESSION_KEY || event.key === "lenny-tokens" || event.key === null) {
    resetOwnPhoto();
    const user = getSession();
    if (!user) markLoggedOut();
    listeners.forEach(fn => fn(user));
  }
});
