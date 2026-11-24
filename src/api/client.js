export const BASE = String(import.meta.env.VITE_API_URL || "http://localhost:8082").replace(/\/+$/, "");
const TOKENS_KEY = "lenny-tokens";
export class ApiError extends Error {
  constructor(status, code, message, requestId) {
    super(message);
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}
function read(store) {
  try {
    return JSON.parse(store.getItem(TOKENS_KEY));
  } catch (e) {
    return null;
  }
}
export function getTokens() {
  return read(sessionStorage) || read(localStorage);
}
export function setTokens(tokens, remember) {
  try {
    const wasSession = !!read(sessionStorage);
    localStorage.removeItem(TOKENS_KEY);
    sessionStorage.removeItem(TOKENS_KEY);
    if (!tokens) return;
    const toSession = remember === void 0 ? wasSession : !remember;
    (toSession ? sessionStorage : localStorage).setItem(TOKENS_KEY, JSON.stringify(tokens));
  } catch (e) {}
}
let onExpired = () => {};
export function onSessionExpired(fn) {
  onExpired = fn;
}
async function send(path, { method = "GET", body, token } = {}) {
  const headers = { Accept: "application/json" };
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== void 0 && !isForm) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = "Bearer " + token;
  let res;
  try {
    res = await fetch(BASE + "/api/v1" + path, {
      method,
      headers,
      body: body === void 0 || isForm ? body : JSON.stringify(body),
    });
  } catch (e) {
    throw new ApiError(0, "network", "Cannot reach the server. Check that the backend is running.");
  }
  if (res.status === 204) return null;
  let data = null;
  try {
    data = await res.json();
  } catch (e) {}
  if (!res.ok) {
    const detail = data && (data.detail || data.title);
    throw new ApiError(
      res.status,
      (data && data.code) || "http." + res.status,
      detail || "Something went wrong (" + res.status + ").",
      data && data.requestId,
    );
  }
  return data;
}
let refreshing = null;
function refresh() {
  const tokens = getTokens();
  if (!tokens || !tokens.refreshToken) return Promise.resolve(false);
  if (!refreshing) {
    refreshing = send("/auth/refresh", {
      method: "POST",
      body: { refreshToken: tokens.refreshToken },
    })
      .then((r) => {
        setTokens({ accessToken: r.accessToken, refreshToken: r.refreshToken });
        return true;
      })
      .catch(() => {
        setTokens(null);
        onExpired();
        return false;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}
export async function api(path, { method = "GET", body, auth = true } = {}) {
  const tokens = auth ? getTokens() : null;
  try {
    return await send(path, {
      method,
      body,
      token: tokens && tokens.accessToken,
    });
  } catch (err) {
    if (auth && err.status === 401 && err.code === "security.authentication_required" && (await refresh())) {
      return send(path, { method, body, token: getTokens().accessToken });
    }
    throw err;
  }
}
export async function fetchProtectedBlob(path) {
  const tokens = getTokens();
  const res = await fetch(BASE + (path.startsWith("/api/") ? path : "/api/v1" + path), {
    headers: tokens ? { Authorization: "Bearer " + tokens.accessToken } : {},
  });
  if (!res.ok) throw new ApiError(res.status, "file", "Could not open the file.");
  return res.blob();
}
export async function openProtectedFile(path) {
  const url = URL.createObjectURL(await fetchProtectedBlob(path));
  window.open(url, "_blank", "noopener");
}
