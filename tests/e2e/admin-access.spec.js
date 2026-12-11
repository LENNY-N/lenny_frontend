import { test, expect } from "@playwright/test";

// Every API call is intercepted. These browser tests never change live administrator accounts.
async function setup(page, options = {}) {
  const make = (id, fullName, roles, extra = {}) => ({
    id, fullName, email: `${id}@example.test`, phone: null, roles, status: "ACTIVE",
    emailVerified: true, phoneVerified: false, marketplaceMode: null,
    createdAt: "2026-11-01T10:00:00Z", updatedAt: "2026-11-01T10:00:00Z", verifications: [], ...extra,
  });
  const accounts = new Map([
    make("self-admin", "Test Current Admin", ["ADMIN"]),
    make("original-admin", "Test Original Admin", ["ADMIN"]),
    make("customer", "Test Customer", ["CUSTOMER"]),
    make("unverified", "Test Unverified Customer", ["CUSTOMER"], { emailVerified: false }),
    make("suspended", "Test Suspended Customer", ["CUSTOMER"], { status: "SUSPENDED" }),
    make("provider", "Test Phone Provider", ["SERVICE_PROVIDER"], {
      email: null, emailVerified: false, phone: "+251911000001", phoneVerified: true,
    }),
  ].map(account => [account.id, account]));
  for (let i = 0; i < (options.extraAdmins || 0); i++) {
    const extra = make(`extra-${i}`, `Test Additional Admin ${i}`, ["ADMIN"]);
    accounts.set(extra.id, extra);
  }
  const state = { accounts, changes: [], listings: [], failures: options.failures || 0 };
  await page.addInitScript(({ role, theme, language }) => {
    localStorage.setItem("lenny-tokens", JSON.stringify({ accessToken: "browser-fixture-access", refreshToken: "browser-fixture-refresh" }));
    localStorage.setItem("lenny-session", JSON.stringify({ id: "self-admin", name: "Test Current Admin", role, emailVerified: true }));
    localStorage.setItem("lenny-theme", theme);
    localStorage.setItem("lenny-language", language);
  }, { role: options.role || "admin", theme: options.theme || "dark", language: options.language || "en" });

  await page.route("**/api/v1/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const json = (body, status = 200) => route.fulfill({ status, json: body });
    if (path === "/api/v1/me") return json({ ...accounts.get("self-admin"), contactVerification: { emailVerified: true } });
    if (path === "/api/v1/me/notifications") return json({ items: [], hasNext: false, totalItems: 0 });
    if (path === "/api/v1/admin/accounts") {
      state.listings.push(Object.fromEntries(url.searchParams));
      const search = (url.searchParams.get("search") || "").toLowerCase();
      const items = [...accounts.values()].filter(account =>
        (!url.searchParams.get("role") || account.roles.includes(url.searchParams.get("role"))) &&
        (!url.searchParams.get("status") || account.status === url.searchParams.get("status")) &&
        (!search || [account.fullName, account.email, account.phone, account.id].some(value => value?.toLowerCase().includes(search))));
      const page = Number(url.searchParams.get("page") || 0), size = Number(url.searchParams.get("size") || 20);
      return json({ items: items.slice(page * size, (page + 1) * size), page, size,
        totalItems: items.length, totalPages: Math.ceil(items.length / size), hasNext: (page + 1) * size < items.length });
    }
    const access = path.match(/^\/api\/v1\/admin\/accounts\/([^/]+)\/admin-access$/);
    if (access && request.method() === "PUT") {
      const id = decodeURIComponent(access[1]);
      const body = request.postDataJSON();
      state.changes.push({ id, ...body, authorization: request.headers().authorization });
      if (options.delay) await new Promise(resolve => setTimeout(resolve, options.delay));
      if (state.failures-- > 0) return json({ code: "identity.last_active_admin", detail: "At least one active administrator must remain" }, 409);
      if (options.invalidResponse) return json({ id, adminAccess: body.enabled, roles: ["CUSTOMER"] });
      const account = accounts.get(id);
      account.roles = body.enabled ? [...new Set([...account.roles, "ADMIN"])] : account.roles.filter(role => role !== "ADMIN");
      if (!account.roles.length) account.roles = ["CUSTOMER"];
      account.marketplaceMode = null;
      return json({ id, adminAccess: body.enabled, roles: account.roles, marketplaceMode: null,
        reauthenticationRequired: true, updatedAt: "2026-12-11T10:00:00Z" });
    }
    const detail = path.match(/^\/api\/v1\/admin\/accounts\/([^/]+)$/);
    if (detail && request.method() === "GET") {
      const account = accounts.get(decodeURIComponent(detail[1]));
      return account ? json({ account, dateOfBirth: "1995-04-12", gender: "FEMALE", customerProfile: null, providerProfile: null })
        : json({ code: "identity.account_not_found", detail: "Account missing" }, 404);
    }
    return json({ code: "fixture.unexpected_request", detail: "No fixture for this API request" }, 404);
  });
  return state;
}

test("Headquarters lists only administrators, supports paging and search, and prevents self-demotion", async ({ page }) => {
  const state = await setup(page, { extraAdmins: 20 });
  await page.goto("/admin/headquarters?role=CUSTOMER");
  await expect(page.getByRole("heading", { name: "Headquarters", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Administrators (22)" })).toBeVisible();
  expect(state.listings.at(-1).role).toBe("ADMIN");
  await expect(page.getByRole("button", { name: "Demote: Test Current Admin", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Demote: Test Original Admin", exact: true })).toBeEnabled();
  await expect(page.getByRole("link", { name: "Test Customer", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Administrators (22)" })).toBeVisible();
  expect(state.listings.at(-1).page).toBe("1");
  await page.getByLabel("Find an account", { exact: true }).fill("Test Original Admin");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Administrators (1)" })).toBeVisible();
  expect(state.listings.at(-1).page).toBe("0");
  await page.getByRole("link", { name: "Test Original Admin", exact: true }).click();
  await page.getByRole("link", { name: "Back to Headquarters", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/headquarters\?/);
  await expect(page.getByLabel("Find an account", { exact: true })).toHaveValue("Test Original Admin");
  expect(state.changes).toHaveLength(0);
});

test("promotion requires confirmation, shows a real success popup, and refreshes account controls", async ({ page }) => {
  const state = await setup(page, { delay: 300 });
  await page.goto("/admin/accounts/customer");
  const promote = page.getByRole("button", { name: "Promote to admin", exact: true });
  await expect(promote).toBeEnabled();
  const beforeAccessControls = await promote.evaluate(button => Boolean(button.closest("section").compareDocumentPosition(
    document.querySelector(".au-access-card")) & Node.DOCUMENT_POSITION_FOLLOWING));
  expect(beforeAccessControls).toBe(true);
  await promote.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Promote to admin?" })).toBeVisible();
  expect(state.changes).toHaveLength(0);
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(promote).toBeFocused();
  expect(state.changes).toHaveLength(0);
  await promote.click();
  await dialog.getByRole("button", { name: "Confirm promotion", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Saving…", exact: true })).toBeDisabled();
  await expect(dialog.getByRole("heading", { name: "Administrator access granted", exact: true })).toBeVisible();
  expect(state.changes).toEqual([{ id: "customer", enabled: true, authorization: "Bearer browser-fixture-access" }]);
  await expect(dialog.getByText("Their previous sessions have ended. They must sign in again to use their updated access.")).toBeVisible();
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("button", { name: "Demote", exact: true })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Delete account", exact: true })).toHaveCount(0);
  await page.getByRole("navigation", { name: "Admin", exact: true }).getByRole("link", { name: "Headquarters", exact: true }).click();
  await expect(page.getByRole("link", { name: "Test Customer", exact: true })).toBeVisible();
});

test("demotion keeps the success popup visible while the administrator is removed from Headquarters", async ({ page }) => {
  const state = await setup(page);
  await page.goto("/admin/headquarters");
  await page.getByRole("button", { name: "Demote: Test Original Admin", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Demote this admin?" })).toBeVisible();
  await dialog.getByRole("button", { name: "Confirm demotion", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "Administrator access removed", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Administrators (1)" })).toBeVisible();
  expect(state.accounts.get("original-admin").roles).toEqual(["CUSTOMER"]);
  expect(state.changes).toHaveLength(1);
  expect(state.changes[0].enabled).toBe(false);
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("link", { name: "Test Original Admin", exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Administrators (1)" })).toBeFocused();
});

test("backend refusal remains in the confirmation popup and can be retried without false success", async ({ page }) => {
  const state = await setup(page, { failures: 1 });
  await page.goto("/admin/headquarters");
  await page.getByRole("button", { name: "Demote: Test Original Admin", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Confirm demotion", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("At least one active administrator must remain");
  await expect(dialog.getByRole("heading", { name: "Administrator access removed", exact: true })).toHaveCount(0);
  expect(state.accounts.get("original-admin").roles).toEqual(["ADMIN"]);
  await dialog.getByRole("button", { name: "Confirm demotion", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "Administrator access removed", exact: true })).toBeVisible();
  expect(state.changes).toHaveLength(2);
});

test("malformed success responses do not produce a promotion success popup", async ({ page }) => {
  await setup(page, { invalidResponse: true });
  await page.goto("/admin/accounts/customer");
  await page.getByRole("button", { name: "Promote to admin", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Confirm promotion", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Refresh the account before trying again");
  await expect(dialog.getByRole("heading", { name: "Administrator access granted", exact: true })).toHaveCount(0);
});

test("demoting an admin-only account restores customer deletion and status controls in account details", async ({ page }) => {
  const state = await setup(page);
  await page.goto("/admin/accounts/original-admin");
  await expect(page.getByRole("button", { name: "Delete account", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Demote", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Confirm demotion", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "Administrator access removed", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("button", { name: "Promote to admin", exact: true })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Delete account", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Review suspension", exact: true }).click();
  await expect(page.getByText("Confirm account status change", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Delete account", exact: true }).click();
  await expect(page.getByRole("button", { name: "Permanently delete account", exact: true })).toBeDisabled();
  await page.getByLabel("Type DELETE to confirm.", { exact: true }).fill("DELETE");
  await expect(page.getByRole("button", { name: "Permanently delete account", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(state.changes).toHaveLength(1);
});

test("inactive and unverified accounts cannot be promoted, but verified phone providers can", async ({ page }) => {
  const state = await setup(page);
  for (const id of ["unverified", "suspended"]) {
    await page.goto(`/admin/accounts/${id}`);
    await expect(page.getByRole("button", { name: "Promote to admin", exact: true })).toBeDisabled();
    await expect(page.getByText("Only active accounts with a verified email or phone can become administrators.", { exact: true })).toBeVisible();
  }
  await page.goto("/admin/accounts/provider");
  await expect(page.getByRole("button", { name: "Promote to admin", exact: true })).toBeEnabled();
  await page.goto("/admin/accounts/self-admin");
  await expect(page.getByRole("button", { name: "Demote", exact: true })).toBeDisabled();
  expect(state.changes).toHaveLength(0);
});

test("customers cannot open Headquarters", async ({ page }) => {
  const state = await setup(page, { role: "customer" });
  await page.goto("/admin/headquarters");
  await expect(page).not.toHaveURL(/\/admin\//);
  await expect(page.getByRole("heading", { name: "Headquarters", exact: true })).toHaveCount(0);
  expect(state.listings).toHaveLength(0);
});

test("signed-out visitors must log in before opening Headquarters", async ({ page }) => {
  await page.route("**/api/v1/**", route => route.fulfill({ status: 401, json: { detail: "Authentication required" } }));
  await page.goto("/admin/headquarters");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Headquarters", exact: true })).toHaveCount(0);
});

for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
  test(`Headquarters and dialogs fit ${viewport.width}px screens and retain theme styling`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await setup(page);
    await page.goto("/admin/headquarters");
    await expect(page.getByRole("heading", { name: "Administrators (2)" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("headquarters-dark.png"), fullPage: true });
    await page.getByRole("button", { name: "Demote: Test Original Admin", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const bounds = await dialog.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height);
    await expect(dialog.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(dialog.getByRole("button", { name: "Confirm demotion", exact: true })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(dialog.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
    expect(await dialog.evaluate(node => node.matches(":modal"))).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("demotion-dialog-dark.png") });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await page.goto("/admin/accounts/customer");
    await page.getByRole("button", { name: "Switch to light mode", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: "Promote to admin", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("promotion-dialog-light.png") });
    await expect(page.getByRole("dialog").getByRole("heading", { name: "Promote to admin?" })).toBeVisible();
  });
}

test("Headquarters and promotion are available in Amharic", async ({ page }) => {
  await setup(page, { language: "am" });
  await page.goto("/admin/headquarters");
  await expect(page.getByRole("heading", { name: "ዋና መሥሪያ ቤት", exact: true })).toBeVisible();
  await page.goto("/admin/accounts/customer");
  await page.getByRole("button", { name: "ወደ አስተዳዳሪ አሳድግ", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "ማሳደጉን አረጋግጥ", exact: true })).toBeVisible();
});
