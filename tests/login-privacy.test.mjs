import test from "node:test";
import assert from "node:assert/strict";

let instance = 0;
async function harness(blocked = false) {
  const data = new Map();
  const window = new EventTarget();
  Object.defineProperties(globalThis, {
    window: { configurable: true, value: window },
    sessionStorage: { configurable: true, value: {
      getItem: key => { if (blocked) throw Error("Blocked"); return data.get(key) ?? null; },
      setItem: (key, value) => { if (blocked) throw Error("Blocked"); data.set(key, value); },
      removeItem: key => { if (blocked) throw Error("Blocked"); data.delete(key); },
    } },
  });
  const privacy = await import(`../src/utils/loginPrivacy.js?instance=${++instance}`);
  return { ...privacy, data, window };
}

test("logout stores only a boolean and notifies open login forms", async () => {
  const p = await harness();
  let events = 0;
  p.window.addEventListener(p.LOGOUT_EVENT, () => events++);
  assert.equal(p.wasLoggedOut(), false);
  p.markLoggedOut();
  assert.equal(p.wasLoggedOut(), true);
  assert.deepEqual([...p.data.values()], ["1"]);
  assert.equal(events, 1);
  p.clearLogoutMarker();
  assert.equal(p.wasLoggedOut(), false);
  assert.equal(p.data.size, 0);
});

test("the blank-login preference survives reloads and clears after sign-in", async () => {
  const p = await harness();
  p.markLoggedOut();
  const reloaded = await import(`../src/utils/loginPrivacy.js?instance=${++instance}`);
  assert.equal(reloaded.wasLoggedOut(), true);
  reloaded.clearLogoutMarker();
  assert.equal(reloaded.wasLoggedOut(), false);
});

test("logout still clears login state when browser storage is blocked", async () => {
  const p = await harness(true);
  p.markLoggedOut();
  assert.equal(p.wasLoggedOut(), true);
  p.clearLogoutMarker();
  assert.equal(p.wasLoggedOut(), false);
});
