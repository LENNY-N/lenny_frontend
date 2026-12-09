export const BASE = String(import.meta.env.VITE_API_URL || "https://lenny.tera.et").replace(/\/+$/, "");
const TOKENS_KEY = "lenny-tokens";
export class ApiError extends Error {
  constructor(status, code, message, requestId) {
    super(message);
    this.name = "ApiError";
    Object.assign(this, { status, code, requestId });
  }
}
function storage(name) { try { return globalThis[name]; } catch { return null; } }
function read(store) {
  try {
    const value = JSON.parse(store?.getItem(TOKENS_KEY) || "null");
    return typeof value?.accessToken === "string" && value.accessToken && !/[\r\n]/.test(value.accessToken) ? value : null;
  } catch { return null; }
}
export function getTokens() { return read(storage("sessionStorage")) || read(storage("localStorage")); }
let sessionVersion = 0;
function saveTokens(tokens, remember) {
  const local = storage("localStorage"), session = storage("sessionStorage");
  const target = remember === undefined ? (read(session) ? session : local) : remember ? local : session;
  try {
    local?.removeItem(TOKENS_KEY);
    session?.removeItem(TOKENS_KEY);
    if (tokens) {
      if (!target) return false;
      target.setItem(TOKENS_KEY, JSON.stringify(tokens));
    }
    return true;
  } catch { return false; }
}
export function setTokens(tokens, remember) { sessionVersion++; return saveTokens(tokens, remember); }
let onExpired = () => {};
export function onSessionExpired(fn) { onExpired = fn; }
function expire(version) {
  if (version !== sessionVersion) return;
  setTokens(null);
  onExpired();
}
function connection(available) {
  if (typeof window !== "undefined" && typeof CustomEvent !== "undefined")
    window.dispatchEvent(new CustomEvent("lenny:connection", { detail: { available } }));
}
function urlFor(path, file) {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || /[\\\x00-\x20\x7f]/.test(path))
    throw new ApiError(0, "request.invalid", "This link is not valid.");
  const url = new URL(file && path.startsWith("/api/v1/") ? path : "/api/v1" + path, BASE);
  if (url.origin !== new URL(BASE).origin || !url.pathname.startsWith("/api/v1/"))
    throw new ApiError(0, "request.invalid", "This link is not valid.");
  return url.href;
}
async function send(path, { method = "GET", body, token, file = false, timeoutMs } = {}) {
  const url = urlFor(path, file);
  const headers = { Accept: file ? "*/*" : "application/json" };
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = "Bearer " + token;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs ?? (file ? 45000 : isForm ? 60000 : 20000));
  const mutation = !["GET", "HEAD"].includes(method.toUpperCase());
  try {
    if (globalThis.navigator?.onLine === false) throw new TypeError("Offline");
    const res = await fetch(url, { method, headers, signal: controller.signal, body: body === undefined || isForm ? body : JSON.stringify(body) });
    connection(true);
    if (res.status === 204 || res.status === 205) return null;
    if (file && res.ok) return await res.blob();
    const raw = await res.text();
    let data = null;
    try { data = raw ? JSON.parse(raw) : null; }
    catch { if (res.ok) throw new ApiError(res.status, "response.invalid", "The server returned an unexpected response. Please try again."); }
    if (!res.ok) {
      const detail = data?.detail || data?.title;
      throw new ApiError(res.status, typeof data?.code === "string" ? data.code : "http." + res.status,
        res.status >= 500 ? "The server is temporarily unavailable. Please try again shortly." : typeof detail === "string" ? detail : "Something went wrong (" + res.status + ").", data?.requestId);
    }
    if (data === null && !mutation) throw new ApiError(res.status, "response.invalid", "The server returned an unexpected response. Please try again.");
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    connection(false);
    const timedOut = controller.signal.aborted;
    throw new ApiError(0, timedOut ? "timeout" : "network", (timedOut ? "The server took too long to respond." : "Can't reach the server. Check your connection.") +
      (mutation ? " Check whether your change was saved before trying again." : " Please try again."));
  } finally { clearTimeout(timeout); }
}
let refreshing = null;
async function refresh(version, failed) {
  if (version !== sessionVersion) return false;
  const current = getTokens();
  if (current?.accessToken !== failed?.accessToken) return Boolean(current);
  if (!current?.refreshToken) { expire(version); return false; }
  if (!refreshing || refreshing.version !== version) {
    const work = { version };
    work.promise = send("/auth/refresh", { method: "POST", body: { refreshToken: current.refreshToken } })
      .then(result => {
        if (version !== sessionVersion) return false;
        if (typeof result?.accessToken !== "string" || !result.accessToken || /[\r\n]/.test(result.accessToken) || typeof result?.refreshToken !== "string" || !result.refreshToken)
          throw new ApiError(0, "response.invalid", "Your session could not be renewed. Please try again.");
        if (!saveTokens({ accessToken: result.accessToken, refreshToken: result.refreshToken }))
          throw new ApiError(0, "storage.blocked", "Allow browser storage to stay signed in.");
        return true;
      })
      .catch(err => { if (err.status === 401 || err.status === 403) expire(version); throw err; })
      .finally(() => { if (refreshing === work) refreshing = null; });
    refreshing = work;
  }
  return refreshing.promise;
}
async function authorized(action, auth) {
  const version = sessionVersion, tokens = auth ? getTokens() : null;
  try { return await action(tokens?.accessToken); }
  catch (err) {
    if (!auth || err.status !== 401 || !(await refresh(version, tokens))) throw err;
    const renewed = getTokens();
    if (!renewed || version !== sessionVersion) throw err;
    try { return await action(renewed.accessToken); }
    catch (retryError) { if (retryError.status === 401 && getTokens()?.accessToken === renewed.accessToken) expire(version); throw retryError; }
  }
}
export function api(path, { method = "GET", body, auth = true, timeoutMs } = {}) {
  return authorized(token => send(path, { method, body, token, timeoutMs }), auth);
}
export function fetchProtectedBlob(path) { return authorized(token => send(path, { token, file: true }), true); }
export async function openProtectedFile(path) {
  const blob = await fetchProtectedBlob(path);
  const url = URL.createObjectURL(blob);
  if (/^(application\/pdf|image\/(png|jpeg|webp|gif|avif))$/i.test(blob.type)) window.open(url, "_blank", "noopener,noreferrer");
  else {
    const link = document.createElement("a");
    link.href = url; link.download = "lenny-document"; link.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
if (typeof window !== "undefined") window.addEventListener("storage", event => {
  if (event.key === TOKENS_KEY || event.key === null) sessionVersion++;
});
