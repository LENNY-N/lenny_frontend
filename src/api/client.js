// Backend address. It comes from VITE_API_URL in .env.local, and falls back to the live server.
export const BASE = String(import.meta.env.VITE_API_URL || "https://lenny.tera.et").replace(/\/+$/, "");
// Name of the key where the login tokens are saved in the browser.
const TOKENS_KEY = "lenny-tokens";
// Our own error type, so the screens can read the status and the error code from the backend.
export class ApiError extends Error {
  constructor(status, code, message, requestId) {
    super(message);
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}
// Reads the saved tokens from localStorage or sessionStorage. Returns null if nothing is saved or it is broken.
function read(store) {
  try {
    return JSON.parse(store.getItem(TOKENS_KEY));
  } catch (e) {
    return null;
  }
}
// Session storage first (used when "keep me signed in" is off), then local storage.
export function getTokens() {
  return read(sessionStorage) || read(localStorage);
}
// Saves or clears the tokens. "remember" picks localStorage (stay signed in) or sessionStorage (until the tab closes).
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
// The app sets this so we can send the user back to login when the session cannot be renewed.
let onExpired = () => {};
export function onSessionExpired(fn) {
  onExpired = fn;
}
// One request to the backend. Adds the JSON header and the access token, and turns errors into ApiError.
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
    throw new ApiError(0, "network", "Can't reach the server. Try again.");
  }
  // 204 means success with no body, so there is nothing to parse.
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
// Holds the running refresh request, so several calls at once only refresh the token one time.
let refreshing = null;
// Uses the refresh token to get a new access token. If that fails the user is logged out.
function refresh() {
  const tokens = getTokens();
  if (!tokens?.refreshToken) {
    setTokens(null);
    onExpired();
    return Promise.resolve(false);
  }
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
// Main function the pages use. If the token expired (401) it refreshes once and tries the same request again.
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
      const renewed = getTokens();
      if (!renewed) throw err;
      try {
        return await send(path, { method, body, token: renewed.accessToken });
      } catch (retryError) {
        const current = getTokens();
        if (
          retryError.status === 401 &&
          retryError.code === "security.authentication_required" &&
          current?.accessToken === renewed.accessToken &&
          current?.refreshToken === renewed.refreshToken
        ) {
          setTokens(null);
          onExpired();
        }
        throw retryError;
      }
    }
    throw err;
  }
}
// Downloads a file that needs a token (like ID documents), which a normal link cannot do.
export async function fetchProtectedBlob(path) {
  const tokens = getTokens();
  const res = await fetch(BASE + (path.startsWith("/api/") ? path : "/api/v1" + path), {
    headers: tokens ? { Authorization: "Bearer " + tokens.accessToken } : {},
  });
  if (!res.ok) throw new ApiError(res.status, "file", "Could not open the file.");
  return res.blob();
}
// Downloads the protected file and opens it in a new tab.
export async function openProtectedFile(path) {
  const url = URL.createObjectURL(await fetchProtectedBlob(path));
  window.open(url, "_blank", "noopener");
}
