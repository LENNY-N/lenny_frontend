import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const code = await readFile(new URL("../src/api/client.js", import.meta.url), "utf8");
// Supply the Vite environment override in Node without depending on the repository's API fallback.
const source = code.replace("import.meta.env.VITE_API_URL", JSON.stringify("http://127.0.0.1:8082"));
const client = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));

function storage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

function session(t, handler) {
  for (const name of ["localStorage", "sessionStorage"]) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value: storage() });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else delete globalThis[name];
    });
  }
  client.setTokens({ accessToken: "old-access", refreshToken: "old-refresh" }, true);
  let expired = 0;
  client.onSessionExpired(() => expired++);
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const path = new URL(url).pathname;
    requests.push({ path, token: options.headers.Authorization, body: options.body });
    return handler(path, options);
  });
  return { requests, expired: () => expired };
}

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const unauthorized = () => json({ code: "security.authentication_required" }, 401);
const renewed = () => json({ accessToken: "new-access", refreshToken: "new-refresh" });
const image = () => new Response("image bytes", { headers: { "Content-Type": "image/png" } });
const evidence = "/api/v1/verifications/evidence/example/content";

test("a valid access token directly retrieves protected Blob bytes", async (t) => {
  const { requests } = session(t, image);
  const blob = await client.fetchProtectedBlob(evidence);
  assert.equal(blob.type, "image/png");
  assert.equal(await blob.text(), "image bytes");
  assert.deepEqual(requests.map(({ path, token }) => [path, token]), [[evidence, "Bearer old-access"]]);
});

test("concurrent JSON and Blob 401s share one refresh and retry with the new access token", async (t) => {
  const { requests } = session(t, (path, opts) => {
    if (path.endsWith("/auth/refresh")) return renewed();
    if (opts.headers.Authorization === "Bearer old-access") return unauthorized();
    return path === evidence ? image() : json({ status: "PENDING" });
  });
  const [blob, result] = await Promise.all([client.fetchProtectedBlob(evidence), client.api("/customers/me/verification")]);
  assert.equal(await blob.text(), "image bytes");
  assert.equal(result.status, "PENDING");
  const refreshes = requests.filter(({ path }) => path.endsWith("/auth/refresh"));
  assert.equal(refreshes.length, 1);
  assert.deepEqual(JSON.parse(refreshes[0].body), { refreshToken: "old-refresh" });
  assert.equal(requests.filter(({ token }) => token === "Bearer new-access").length, 2);
});

test("expired refresh session clears tokens and invokes normal expiration handling", async (t) => {
  const { requests, expired } = session(t, unauthorized);
  await assert.rejects(client.fetchProtectedBlob(evidence), { status: 401 });
  assert.equal(requests.length, 2);
  assert.equal(expired(), 1);
  assert.equal(client.getTokens(), null);
});

test("forbidden protected downloads never trigger refresh", async (t) => {
  const { requests } = session(t, () => json({ code: "FORBIDDEN_VERIFICATION_ACCESS" }, 403));
  await assert.rejects(client.fetchProtectedBlob(evidence), { status: 403 });
  assert.equal(requests.length, 1);
});

test("a second unauthorized download does not retry again", async (t) => {
  const { requests } = session(t, (path) => path.endsWith("/auth/refresh") ? renewed() : unauthorized());
  await assert.rejects(client.fetchProtectedBlob(evidence), { status: 401 });
  assert.equal(requests.length, 3);
});

test("opening a protected download schedules its object URL for release", async (t) => {
  session(t, image);
  const opened = [];
  const released = [];
  const pending = [];
  const previous = globalThis.window;
  globalThis.window = { open: (...args) => opened.push(args) };
  t.after(() => { globalThis.window = previous; });
  t.mock.method(URL, "createObjectURL", () => "blob:synthetic");
  t.mock.method(URL, "revokeObjectURL", (url) => released.push(url));
  t.mock.method(globalThis, "setTimeout", (callback, ms) => { pending.push({ callback, ms }); });
  await client.openProtectedFile(evidence);
  assert.deepEqual(opened, [["blob:synthetic", "_blank", "noopener"]]);
  assert.equal(released.length, 0);
  assert.equal(pending[0].ms, 60_000);
  pending[0].callback();
  assert.deepEqual(released, ["blob:synthetic"]);
});

function deferred() {
  let resolve;
  const result = new Promise((done) => { resolve = done; });
  return { result, resolve };
}

for (const scenario of ["logout", "new login", "failed refresh after login", "same-account login"]) {
  test(`deferred refresh stays with its originating session during ${scenario}`, async (t) => {
    const refreshStarted = deferred();
    const refreshResult = deferred();
    const account = { accessToken: "replacement-access", refreshToken: "replacement-refresh" };
    const { requests, expired } = session(t, (path) => {
      if (path.endsWith("/auth/logout")) return new Response(null, { status: 204 });
      if (path.endsWith("/auth/refresh")) {
        refreshStarted.resolve();
        return refreshResult.result;
      }
      return unauthorized();
    });
    const request = client.fetchProtectedBlob(evidence);
    await refreshStarted.result;
    if (scenario === "logout" || scenario === "same-account login") await client.logoutSession();
    if (scenario !== "logout") client.setTokens(account, true);
    refreshResult.resolve(scenario === "failed refresh after login" ? unauthorized() : renewed());
    await assert.rejects(request, { status: 401 });
    assert.deepEqual(client.getTokens(), scenario === "logout" ? null : account);
    assert.equal(expired(), 0);
    assert.equal(requests.filter((request) => request.path === evidence).length, 1);
  });
}

test("a staggered JSON 401 reuses credentials rotated by a Blob request", async (t) => {
  const late = deferred();
  const { requests } = session(t, (path, options) => {
    if (path.endsWith("/auth/refresh")) return renewed();
    const oldAccess = options.headers.Authorization === "Bearer old-access";
    if (path === evidence) return oldAccess ? unauthorized() : image();
    return oldAccess ? late.result : json({ status: "PENDING" });
  });
  const request = client.api("/customers/me/verification");
  await client.fetchProtectedBlob(evidence);
  late.resolve(unauthorized());
  assert.deepEqual(await request, { status: "PENDING" });
  assert.equal(requests.filter(({ path }) => path.endsWith("/auth/refresh")).length, 1);
});

test("an old JSON request cannot start a refresh using a replacement session", async (t) => {
  const late = deferred();
  const { requests } = session(t, () => late.result);
  const request = client.api("/customers/me/verification");
  client.setTokens({ accessToken: "replacement-access", refreshToken: "replacement-refresh" });
  late.resolve(unauthorized());
  await assert.rejects(request, { status: 401 });
  assert.equal(requests.length, 1);
});

test("logout revokes a rotated expired session without storing its replacement tokens", async (t) => {
  const { requests, expired } = session(t, (path, options) => {
    if (path.endsWith("/auth/refresh")) return renewed();
    if (options.headers.Authorization === "Bearer old-access") return unauthorized();
    return new Response(null, { status: 204 });
  });
  await client.logoutSession();
  assert.equal(client.getTokens(), null);
  assert.equal(expired(), 0);
  assert.deepEqual(requests.map(({ path, token }) => [path, token]), [
    ["/api/v1/auth/logout", "Bearer old-access"],
    ["/api/v1/auth/refresh", undefined],
    ["/api/v1/auth/logout", "Bearer new-access"],
  ]);
});
