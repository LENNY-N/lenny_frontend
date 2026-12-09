import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

let instance = 0;
async function harness({ theme = "light", reduced = false, native = true, blockedStorage = false, brokenCapture = false } = {}) {
  const saved = new Map();
  const events = new Map();
  let finish, captures = 0;
  const animations = [];
  const root = { dataset: { theme }, style: {}, animate: (frames, options) => { animations.push({ frames, options }); } };
  const document = { documentElement: root };
  if (native) document.startViewTransition = (update) => {
    captures++;
    if (brokenCapture) throw new Error("Capture unavailable");
    return {
      ready: Promise.resolve().then(update),
      finished: new Promise((resolve) => { finish = resolve; }),
      skipTransition: () => finish(),
    };
  };
  Object.defineProperties(globalThis, {
    document: { value: document, configurable: true },
    localStorage: { value: {
      getItem: (key) => { if (blockedStorage) throw new Error("Blocked"); return saved.get(key) || null; },
      setItem: (key, value) => { if (blockedStorage) throw new Error("Blocked"); saved.set(key, value); },
    }, configurable: true },
    window: { value: {
      innerWidth: 1440, innerHeight: 960,
      matchMedia: (query) => ({ matches: query.includes("reduced") ? reduced : false, addEventListener: (_, fn) => events.set(query, fn) }),
      addEventListener: (name, fn) => events.set(name, fn),
    }, configurable: true },
  });
  const module = await import(`../src/utils/theme.js?instance=${++instance}`);
  return { ...module, root, saved, events, animations, finish: () => finish(), captures: () => captures };
}

test("theme changes are captured, persisted, and unlocked after the reveal in both directions", async () => {
  const h = await harness();
  for (const next of ["dark", "light"]) {
    const change = h.changeTheme(next);
    await Promise.resolve();
    assert.equal(h.getThemeSnapshot().theme, next);
    assert.equal(h.getThemeSnapshot().changing, true);
    assert.equal(h.root.dataset.themeTransition, "snapshot");
    assert.equal(h.saved.get(h.THEME_KEY), next);
    h.finish(); await change;
    assert.equal(h.getThemeSnapshot().changing, false);
    assert.equal(h.root.dataset.themeTransition, undefined);
  }
});

test("rapid requests do not overlap captures or leave the theme locked", async () => {
  const h = await harness();
  const change = h.changeTheme("dark");
  await h.changeTheme("light");
  assert.equal(h.captures(), 1);
  h.finish(); await change;
  assert.equal(h.getThemeSnapshot().theme, "dark");
  assert.equal(h.getThemeSnapshot().changing, false);
});

test("the circular reveal starts at the control and covers every viewport corner", async () => {
  const h = await harness();
  const change = h.changeTheme("dark", { x: 1300, y: 40 });
  await Promise.resolve(); await Promise.resolve();
  const animation = h.animations[0];
  assert.equal(animation.options.pseudoElement, "::view-transition-new(root)");
  assert.equal(animation.frames[0].clipPath, "circle(0px at 1300px 40px)");
  const geometry = h.themeRevealGeometry({ x: 1300, y: 40 }, 1440, 960);
  for (const [x, y] of [[0, 0], [1440, 0], [0, 960], [1440, 960]]) assert.ok(Math.hypot(x - geometry.x, y - geometry.y) < geometry.radius);
  assert.equal(animation.frames[1].clipPath, `circle(${geometry.radius}px at 1300px 40px)`);
  h.finish(); await change;
});

test("keyboard and offscreen origins produce a bounded, complete reveal", async () => {
  const h = await harness({ reduced: true });
  const centered = h.themeRevealGeometry(undefined, 320, 780);
  assert.equal(centered.x, 160); assert.equal(centered.y, 390);
  const clamped = h.themeRevealGeometry({ x: -100, y: 900 }, 320, 780);
  assert.equal(clamped.x, 0); assert.equal(clamped.y, 780);
  assert.ok(clamped.radius > Math.hypot(320, 780));
});

test("reduced motion applies immediately without a capture", async () => {
  const h = await harness({ reduced: true });
  await h.changeTheme("dark");
  assert.equal(h.captures(), 0);
  assert.deepEqual(h.getThemeSnapshot(), { theme: "dark", changing: false });
});

test("unavailable storage and capture failures do not prevent switching", async () => {
  const h = await harness({ blockedStorage: true, brokenCapture: true });
  await h.changeTheme("dark");
  assert.deepEqual(h.getThemeSnapshot(), { theme: "dark", changing: false });
  assert.equal(h.root.dataset.theme, "dark");
  assert.equal(h.root.dataset.themeTransition, undefined);
});

test("older browsers use the colour transition fallback and release its lock", async () => {
  const h = await harness({ native: false });
  const change = h.changeTheme("dark");
  assert.equal(h.root.dataset.themeTransition, "fallback");
  assert.equal(h.root.dataset.theme, "dark");
  await change;
  assert.equal(h.getThemeSnapshot().changing, false);
  assert.equal(h.root.dataset.themeTransition, undefined);
});

test("explicit preferences take priority over the system and synchronize across tabs", async () => {
  const h = await harness({ reduced: true });
  assert.equal(h.resolveTheme("dark", false), "dark");
  assert.equal(h.resolveTheme("light", true), "light");
  assert.equal(h.resolveTheme(null, true), "dark");
  await h.changeTheme("dark");
  h.events.get("(prefers-color-scheme: dark)")({ matches: false });
  assert.equal(h.root.dataset.theme, "dark");
  h.events.get("storage")({ key: h.THEME_KEY, newValue: "light" });
  assert.equal(h.root.dataset.theme, "light");
});

test("the startup script resolves saved and system preferences before the first paint", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  for (const [saved, systemDark, expected] of [["dark", false, "dark"], ["light", true, "light"], [null, true, "dark"], ["invalid", false, "light"]]) {
    const root = { dataset: {}, style: {} };
    vm.runInNewContext(code, { document: { documentElement: root }, localStorage: { getItem: () => saved }, matchMedia: () => ({ matches: systemDark }) });
    assert.equal(root.dataset.theme, expected);
    assert.equal(root.style.colorScheme, expected);
  }
});

const luminance = (hex) => {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
};
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);
const css = readFileSync(new URL("../src/theme.css", import.meta.url), "utf8");
const palettes = [...css.matchAll(/:root(?:\[data-theme="dark"\])?\s*\{([^}]+)\}/g)].map((match) => Object.fromEntries([...match[1].matchAll(/--theme-([\w-]+):\s*(#[\da-f]{6})/g)].map((m) => [m[1], m[2]])));
for (const [index, palette] of palettes.entries()) {
  test(`${index ? "dark" : "light"} palette has readable body, action, and status text`, () => {
    const pairs = [
      ...["ink", "muted", "faint", "accent-ink"].flatMap((fg) => ["page", "panel", "subtle"].map((bg) => [fg, bg])),
      ["on-action", "action"], ["on-action", "action-hover"], ["on-action", "danger-action"],
      ["accent-ink", "accent-soft"], ["danger-ink", "danger-soft"], ["warning-ink", "warning-soft"], ["info-ink", "info-soft"],
      ["on-inverse", "inverse"], ["on-inverse-muted", "inverse"],
    ];
    for (const [foreground, background] of pairs) assert.ok(contrast(palette[foreground], palette[background]) >= 4.5, `${foreground} on ${background}: ${contrast(palette[foreground], palette[background]).toFixed(2)}`);
  });
}
