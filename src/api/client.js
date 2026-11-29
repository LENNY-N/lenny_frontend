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
function writeTokens(tokens, remember) {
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
async function send(path, { method = "GET", body, token, blob = false } = {}) {
  const headers = { Accept: blob ? "*/*" : "application/json" };
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== void 0 && !isForm) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = "Bearer " + token;
  let res;
  try {
    const apiPath = path.startsWith("/api/") ? path : "/api/v1" + path;
    res = await fetch(BASE + apiPath, {
      method,
      headers,
      body: body === void 0 || isForm ? body : JSON.stringify(body),
    });
  } catch (e) {
    throw new ApiError(0, "network", "Cannot reach the server. Check that the backend is running.");
  }
  if (blob && res.ok) return res.blob();
  if (res.status === 204) return null;
  let data = null;
  try {
    data = await res.json();
  } catch (e) {}
  if (!res.ok) {
    const detail = data && (data.detail || data.title);
    throw new ApiError(
      res.status,
      (data && data.code) || (blob && res.status === 401 ? "security.authentication_required" : "http." + res.status),
      detail || (blob ? "Could not open the file." : "Something went wrong (" + res.status + ")."),
      data && data.requestId,
    );
  }
  return data;
}
let generation = 0;
let observedRefreshToken;

function updateTokens(tokens, remember) {
  writeTokens(tokens, remember);
  observedRefreshToken = getTokens()?.refreshToken;
}

export function setTokens(tokens, remember) {
  generation++;
  updateTokens(tokens, remember);
}

function sessionSnapshot() {
  const tokens = getTokens();
  if (tokens?.refreshToken !== observedRefreshToken) {
    generation++;
    observedRefreshToken = tokens?.refreshToken;
  }
  return { generation, tokens };
}

let refreshing = null;

function requestFreshTokens(refreshToken) {
  return send("/auth/refresh", { method: "POST", body: { refreshToken } });
}

export async function logoutSession() {
  const session = sessionSnapshot();
  const { accessToken, refreshToken } = session.tokens || {};
  const inFlight = refreshing?.generation === session.generation ? refreshing.tokens : null;
  setTokens(null);
  const revoke = (token) => send("/auth/logout", { method: "POST", token });

  // Revocation can continue with the logged-out session's credentials, without restoring them.
  if (inFlight) inFlight.then(({ accessToken: rotated }) => revoke(rotated)).catch(() => {});
  if (!accessToken) return;
  try {
    await revoke(accessToken);
  } catch (error) {
    if (!inFlight && refreshToken && error.status === 401 && error.code === "security.authentication_required") {
      await requestFreshTokens(refreshToken).then(({ accessToken: rotated }) => revoke(rotated)).catch(() => {});
    }
  }
}

function refresh(session) {
  const current = sessionSnapshot();
  if (current.generation !== session.generation || !current.tokens?.refreshToken) return Promise.resolve(false);
  if (current.tokens.accessToken !== session.tokens?.accessToken) return Promise.resolve(true);
  if (refreshing?.generation === session.generation) return refreshing.result;

  const flight = {
    generation: session.generation,
    tokens: requestFreshTokens(current.tokens.refreshToken),
  };
  flight.result = flight.tokens
    .then((r) => {
      if (sessionSnapshot().generation !== flight.generation) return false;
      updateTokens({ accessToken: r.accessToken, refreshToken: r.refreshToken });
      return true;
    })
    .catch(() => {
      if (sessionSnapshot().generation === flight.generation) {
        setTokens(null);
        onExpired();
      }
      return false;
    })
    .finally(() => {
      if (refreshing === flight) refreshing = null;
    });
  refreshing = flight;
  return flight.result;
}

async function request(path, options, auth) {
  const session = auth ? sessionSnapshot() : null;
  try {
    return await send(path, { ...options, token: session?.tokens?.accessToken });
  } catch (err) {
    if (session && err.status === 401 && err.code === "security.authentication_required" && (await refresh(session))) {
      const current = sessionSnapshot();
      if (current.generation === session.generation && current.tokens?.accessToken) {
        return send(path, { ...options, token: current.tokens.accessToken });
      }
    }
    throw err;
  }
}
export function api(path, { method = "GET", body, auth = true } = {}) {
  return request(path, { method, body }, auth);
}
export function fetchProtectedBlob(path) {
  return request(path, { blob: true }, true);
}
export async function openProtectedFile(path) {
  const url = URL.createObjectURL(await fetchProtectedBlob(path));
  try {
    window.open(url, "_blank", "noopener");
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
