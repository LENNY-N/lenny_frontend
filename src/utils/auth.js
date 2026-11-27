import { useEffect, useState } from "react";
import { setVerification } from "./verification.js";
import { resetOwnPhoto } from "../api/photo.js";
import { api, setTokens, getTokens, onSessionExpired, ApiError } from "../api/client.js";
const SESSION_KEY = "lenny-session";
const listeners = new Set();
export const homeFor = (role) => (role === "admin" ? "/admin" : role === "provider" ? "/provider" : "/home");
export const passwordRules = (pw) => [{ ok: pw.length >= 12 && pw.length <= 128, label: "12 to 128 characters" }];
const ROLE_FROM_API = {
  CUSTOMER: "customer",
  SERVICE_PROVIDER: "provider",
  ADMIN: "admin",
};
const ROLE_TO_API = { customer: "customers", provider: "service-providers" };
const VERIFY_FROM_API = {
  APPROVED: "approved",
  REJECTED: "rejected",
  PENDING: "pending",
};
function roleOf(account) {
  const roles = (account && account.roles) || [];
  return roles.includes("ADMIN") ? "admin" : ROLE_FROM_API[roles.find((r) => ROLE_FROM_API[r])] || "customer";
}
function verificationOf(account) {
  const list = (account && account.marketplaceVerifications) || [];
  const status = list[0] && VERIFY_FROM_API[String(list[0].status).toUpperCase()];
  return status || "pending";
}
function emailVerifiedOf(account) {
  const c = account && account.contactVerification;
  return c ? Boolean(c.emailVerified) : true;
}
function startSession(authResponse, remember = true) {
  const account = authResponse.user;
  setTokens(
    {
      accessToken: authResponse.accessToken,
      refreshToken: authResponse.refreshToken,
    },
    remember,
  );
  const previous = getSession();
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
  };
  setSession(user);
  return user;
}
function messageFor(err) {
  if (err instanceof ApiError) {
    if (err.code === "identity.invalid_credentials") return "Wrong email or password.";
    if (err.code === "identity.contact_already_registered")
      return "An account with this email or phone already exists. Log in instead.";
    if (err.code === "identity.email_not_verified")
      return "Verify your email first. Enter the 6-digit code we sent you.";
    if (err.code === "identity.email_verification_cooldown")
      return "Please wait a minute before asking for another code.";
    if (err.code === "identity.email_verification_rate_limit") return "Too many codes requested. Try again in an hour.";
    if (err.code === "identity.email_delivery_unavailable")
      return "We could not send the email right now. Try again later.";
    if (err.code === "identity.email_verification_expired") return "That code has expired. Ask for a new one.";
    if (err.code === "identity.email_verification_used") return "That code was already used. Ask for a new one.";
    if (err.code === "identity.email_verification_invalid") return "That code is not correct.";
    if (err.code === "identity.phone_otp_cooldown") return "Please wait before asking for another code.";
    if (err.code === "identity.phone_otp_rate_limit") return "Too many codes requested. Try again later.";
    if (err.code === "identity.phone_otp_invalid") return "That code is not correct.";
    if (err.code === "identity.phone_otp_expired") return "That code has expired. Ask for a new one.";
    if (err.code === "identity.phone_otp_used") return "That code was already used. Ask for a new one.";
    if (err.code === "identity.phone_otp_attempt_limit") return "Too many wrong codes. Ask for a new one.";
    if (err.code === "identity.phone_otp_gateway_unavailable")
      return "We could not send the SMS right now. Try again later.";
    if (err.code && err.code.startsWith("identity.phone_auth_token")) return "Please request a new code and try again.";
    if (err.code === "identity.account_inactive") return "This account is suspended or deactivated.";
    if (err.code === "request.validation_failed")
      return "Check your details. The email must be valid and the password 12 to 128 characters.";
    return err.message;
  }
  return "Something went wrong. Try again.";
}
function normalizeId(raw) {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (v.includes("@") || v === "admin") return v;
  const digits = v.replace(/[^\d]/g, "").replace(/^(251|0)/, "");
  return digits || v;
}
export const isValidId = (raw) => /^\S+@\S+\.\S+$/.test(normalizeId(raw));
function readJson(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch (e) {
    return fallback;
  }
}
function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {}
}
function getSession() {
  if (!getTokens()) return null;
  return readJson(SESSION_KEY, null);
}
function setSession(user) {
  const prev = readJson(SESSION_KEY, null);
  if (!user || !prev || prev.id !== user.id) resetOwnPhoto();
  if (user) writeJson(SESSION_KEY, user);
  else {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }
  listeners.forEach((fn) => fn(user));
}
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
  if (user.role === "customer") {
    try {
      const profile = await api("/customers/me/profile");
      if (profile && profile.fullName) {
        user.name = profile.fullName;
        setSession({ ...user });
      }
    } catch (e) {}
  }
  return { ok: true, user };
}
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
export async function phoneRequestCode(phone) {
  try {
    const r = await api("/auth/phone/otp", { method: "POST", body: { phone }, auth: false });
    return { ok: true, challengeId: r.challengeId };
  } catch (err) {
    return { ok: false, error: messageFor(err) };
  }
}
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
export async function resendVerification(email) {
  try {
    await api("/auth/email/verification/resend", { method: "POST", body: { email }, auth: false });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: messageFor(err) };
  }
}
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
export async function refreshEmailStatus() {
  const s = getSession();
  if (!s) return null;
  try {
    const me = await api("/me");
    const verified = emailVerifiedOf(me);
    if (verified !== s.emailVerified) setSession({ ...s, emailVerified: verified });
    if (roleOf(me) !== "admin") setVerification(verificationOf(me));
    return verified;
  } catch (e) {
    return s.emailVerified;
  }
}
export function updateSessionName(name) {
  const s = getSession();
  if (s && name) setSession({ ...s, name });
}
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
export function logout() {
  if (getTokens()) {
    api("/auth/logout", { method: "POST" })
      .catch(() => {})
      .finally(() => setTokens(null));
  }
  setSession(null);
}
export default function useAuth() {
  const [user, setUser] = useState(getSession);
  useEffect(() => {
    listeners.add(setUser);
    setUser(getSession());
    return () => listeners.delete(setUser);
  }, []);
  return [user, { login, register, logout }];
}
onSessionExpired(() => setSession(null));
