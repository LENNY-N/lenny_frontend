import { useEffect, useState } from "react";
import { setVerification } from "./verification.js";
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
  const name = (previous && previous.id === account.id && previous.name) || account.email.split("@")[0];
  setVerification(verificationOf(account));
  const user = {
    id: account.id,
    name,
    role: roleOf(account),
    email: account.email,
  };
  setSession(user);
  return user;
}
function messageFor(err) {
  if (err instanceof ApiError) {
    if (err.code === "identity.invalid_credentials") return "Wrong email or password.";
    if (err.code === "identity.contact_already_registered")
      return "An account with this email or phone already exists. Log in instead.";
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
  if (user) writeJson(SESSION_KEY, user);
  else {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }
  listeners.forEach((fn) => fn(user));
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
  } catch (err) {
    return { ok: false, error: messageFor(err) };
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
export function updateSessionName(name) {
  const s = getSession();
  if (s && name) setSession({ ...s, name });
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
