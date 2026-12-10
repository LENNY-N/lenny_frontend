import { test, expect } from "@playwright/test";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
const image = (name) => ({ name, mimeType: "image/png", buffer: png });
const pdf = (name) => {
  const stream = "BT /F1 12 Tf 24 70 Td (Supporting document test) Tj ET";
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 150] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
  let text = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(Buffer.byteLength(text)); text += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(text);
  text += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return { name, mimeType: "application/pdf", buffer: Buffer.from(text) };
};
const identityFiles = async (page) => {
  const identity = page.locator('input[type="file"][accept="image/png,image/jpeg"]');
  await identity.nth(0).setInputFiles(image("front.png"));
  await identity.nth(1).setInputFiles(image("back.png"));
  await identity.nth(2).setInputFiles(image("selfie.png"));
};

async function authenticate(page, role) {
  await page.addInitScript((role) => {
    localStorage.setItem("lenny-tokens", JSON.stringify({ accessToken: `${role}-test-token`, refreshToken: "unused-test-refresh" }));
    localStorage.setItem("lenny-session", JSON.stringify({ id: `${role}-account`, role, name: "Test Provider", email: "test@example.test", emailVerified: true }));
  }, role);
}

async function mockApi(page, role, handler) {
  const unexpected = [];
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const custom = await handler?.(route, path);
    if (custom) return;
    const json = (body) => route.fulfill({ json: body });
    if (path === "/api/v1/me") return json({ id: `${role}-account`, email: "test@example.test", status: "ACTIVE", roles: [role === "admin" ? "ADMIN" : "SERVICE_PROVIDER"], contactVerification: { emailVerified: true, phoneVerified: false }, marketplaceVerifications: [] });
    if (path.endsWith("/notifications/unread-count")) return json({ unreadCount: 0 });
    if (path === "/api/v1/admin/verifications") return json({ items: [], page: 0, hasNext: false });
    if (path === "/api/v1/me/conversations") return json({ items: [], hasNext: false });
    unexpected.push(path);
    await route.fulfill({ status: 404, json: { code: "test.unexpected_request" } });
  });
  return unexpected;
}

test("provider uploads multiple optional documents and admin sees current documents, not portfolio or history", async ({ browser }, testInfo) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await authenticate(page, "provider");
  let receipt;
  const unexpected = await mockApi(page, "provider", async (route, path) => {
    if (path !== "/api/v1/providers/me/verification/submissions") return false;
    expect(route.request().headers().authorization).toBe("Bearer provider-test-token");
    const multipart = new Request(route.request().url(), { method: "POST", headers: { "Content-Type": route.request().headers()["content-type"] }, body: route.request().postDataBuffer() });
    const form = await multipart.formData();
    const metadata = JSON.parse(await form.get("metadata").text()).evidence;
    const files = form.getAll("files");
    expect(metadata.map((entry) => entry.type)).toEqual(["Government ID", "Government ID", "SELFIE", "CV", "CERTIFICATE", "CERTIFICATE"]);
    expect(files.map((file) => file.name)).toEqual(["front.png", "back.png", "selfie.png", "resume.pdf", "certificate-a.pdf", "certificate-b.png"]);
    expect(new Set(metadata.map((item) => item.identifier)).size).toBe(6);
    receipt = { id: "verification-1", subjectUserId: "provider-account", subjectType: "PROVIDER", currentSubmissionId: "current", status: "PENDING", submittedAt: "2026-12-10T10:00:00Z", applicant: { fullName: "Test Provider" }, submissions: [{ id: "current", submittedAt: "2026-12-10T10:00:00Z", evidence: metadata.map((item, index) => ({ ...item, id: `doc-${index}`, originalFilename: files[index].name, contentType: files[index].type, sizeBytes: files[index].size, uploadedAt: "2026-12-10T10:00:00Z", downloadPath: `/api/v1/verifications/evidence/doc-${index}/content` })) }] };
    await route.fulfill({ json: receipt });
    return true;
  });
  await page.goto("/onboarding/provider/verify");
  await identityFiles(page);
  await page.getByLabel("Document type", { exact: true }).last().selectOption("CV");
  await page.getByLabel("Supporting document files").setInputFiles(pdf("resume.pdf"));
  await page.getByLabel("Document type", { exact: true }).last().selectOption("CERTIFICATE");
  await page.getByLabel("Supporting document files").setInputFiles([pdf("certificate-a.pdf"), image("certificate-b.png")]);
  await expect(page.getByText("3 / 7 Supporting documents")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("provider-supporting-documents.png"), fullPage: true });
  await page.getByRole("button", { name: /submit.*review/i }).click();
  await expect(page).toHaveURL(/\/onboarding\/provider\/availability$/);
  // The next screen has unrelated profile requests; verify upload assertions first.
  expect(receipt.submissions[0].evidence).toHaveLength(6);
  expect(unexpected.filter((path) => !path.includes("availability") && !path.includes("profile") && !path.includes("categories") && !path.includes("districts"))).toEqual([]);
  await context.close();

  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  const policyErrors = [];
  admin.on("console", (message) => { if (message.type() === "error" && /content security policy|frame-src/i.test(message.text())) policyErrors.push(message.text()); });
  await authenticate(admin, "admin");
  receipt.submissions[0].evidence.push({ id: "portfolio", identifier: "portfolio-1", type: "PORTFOLIO", originalFilename: "project-should-stay-separate.png", contentType: "image/png", downloadPath: "/api/v1/verifications/evidence/portfolio/content" });
  receipt.submissions.push({ id: "old", submittedAt: "2026-12-09T10:00:00Z", evidence: [{ id: "old-certificate", identifier: "certificate-old", type: "CERTIFICATE", originalFilename: "old-history-certificate.pdf", contentType: "application/pdf", downloadPath: "/api/v1/verifications/evidence/old/content" }] });
  await mockApi(admin, "admin", async (route, path) => {
    if (path === "/api/v1/admin/verifications/verification-1") { await route.fulfill({ json: receipt }); return true; }
    if (path.startsWith("/api/v1/verifications/evidence/")) {
      expect(route.request().headers().authorization).toBe("Bearer admin-test-token");
      expect(path).not.toContain("portfolio");
      await route.fulfill({ body: path.includes("doc-3") || path.includes("doc-4") || path.includes("old/") ? pdf("document.pdf").buffer : png, contentType: path.includes("doc-3") || path.includes("doc-4") || path.includes("old/") ? "application/pdf" : "image/png" });
      return true;
    }
    return false;
  });
  await admin.goto("/admin/verifications?verificationId=verification-1");
  const current = admin.locator(".au-current-evidence");
  await expect(current.locator("figure.ev")).toHaveCount(6);
  await expect(current.getByText("resume.pdf", { exact: true })).toBeVisible();
  await expect(current.getByText("certificate-a.pdf", { exact: true })).toBeVisible();
  await expect(current.getByText("certificate-b.png", { exact: true })).toBeVisible();
  await expect(current.getByText("CV / Resume", { exact: true })).toBeVisible();
  await expect(current.getByText("old-history-certificate.pdf")).toHaveCount(0);
  await expect(admin.getByText("project-should-stay-separate.png")).toHaveCount(0);
  await admin.screenshot({ path: testInfo.outputPath("admin-current-supporting-documents.png"), fullPage: true });
  await current.getByRole("button", { name: "Open PDF" }).first().click();
  await expect(admin.getByRole("dialog")).toBeVisible();
  await expect(admin.locator('iframe[src^="blob:"]')).toBeVisible();
  expect(policyErrors).toEqual([]);
  await adminContext.close();
});

test("supporting controls support Amharic and signup permits no optional documents", async ({ page }) => {
  await authenticate(page, "provider");
  await page.addInitScript(() => localStorage.setItem("lenny-language", "am"));
  let submitted = 0;
  await mockApi(page, "provider", async (route, path) => {
    if (path !== "/api/v1/providers/me/verification/submissions") return false;
    const multipart = new Request(route.request().url(), { method: "POST", headers: { "Content-Type": route.request().headers()["content-type"] }, body: route.request().postDataBuffer() });
    const form = await multipart.formData();
    const evidence = JSON.parse(await form.get("metadata").text()).evidence;
    expect(evidence).toHaveLength(3);
    submitted++;
    await route.fulfill({ json: { currentSubmissionId: "current", submissions: [{ id: "current", evidence }] } });
    return true;
  });
  await page.goto("/onboarding/provider/verify");
  await expect(page.getByRole("heading", { name: /ደጋፊ ሰነዶች/ })).toBeVisible();
  await page.locator("#supporting-document-type").selectOption("CV");
  await page.locator('input[type="file"][multiple]').setInputFiles(pdf("optional-resume.pdf"));
  await expect(page.getByText("የሕይወት ታሪክ (CV)", { exact: false }).last()).toBeVisible();
  await page.locator(".ov-file button").click();
  await identityFiles(page);
  await page.locator(".ov-submit").click();
  await expect(page).toHaveURL(/\/onboarding\/provider\/availability$/);
  expect(submitted).toBe(1);
});

test("failed or incomplete uploads preserve files and block progression until a successful retry", async ({ page }) => {
  await authenticate(page, "provider");
  let attempts = 0;
  await mockApi(page, "provider", async (route, path) => {
    if (path !== "/api/v1/providers/me/verification/submissions") return false;
    attempts++;
    if (attempts === 1) { await route.fulfill({ status: 503, json: { code: "storage.unavailable" } }); return true; }
    await route.fulfill({ json: { currentSubmissionId: "current", submissions: [{ id: "current", evidence: [{ identifier: "identity-front", type: "Government ID" }, { identifier: "identity-back", type: "Government ID" }, { identifier: "selfie", type: "SELFIE" }] }] } });
    return true;
  });
  await page.goto("/onboarding/provider/verify");
  await identityFiles(page);
  await page.getByLabel("Supporting document files").setInputFiles(pdf("keep-certificate.pdf"));
  await page.getByRole("button", { name: /submit.*review/i }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByText("keep-certificate.pdf", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /submit.*review/i }).click();
  await expect(page.getByRole("alert")).toContainText("not confirmed");
  await expect(page).toHaveURL(/\/onboarding\/provider\/verify$/);
  await expect(page.getByText("keep-certificate.pdf", { exact: true })).toBeVisible();
  expect(attempts).toBe(2);
});

test("invalid file types and count limits do not silently drop selected documents", async ({ page }) => {
  await authenticate(page, "provider");
  await mockApi(page, "provider");
  await page.goto("/onboarding/provider/verify");
  const input = page.getByLabel("Supporting document files");
  await input.setInputFiles({ name: "bad.exe", mimeType: "application/octet-stream", buffer: Buffer.from("bad") });
  await expect(page.getByRole("alert")).toContainText("PDF");
  await expect(page.getByText("0 / 7 Supporting documents")).toBeVisible();
  await input.setInputFiles(Array.from({ length: 8 }, (_, i) => pdf(`certificate-${i}.pdf`)));
  await expect(page.getByRole("alert")).toContainText("Too many");
  await expect(page.getByText("0 / 7 Supporting documents")).toBeVisible();
  await input.setInputFiles([pdf("one.pdf"), pdf("two.pdf")]);
  await page.getByRole("button", { name: "Remove one.pdf", exact: true }).click();
  await expect(page.getByText("one.pdf", { exact: true })).toHaveCount(0);
  await expect(page.getByText("two.pdf", { exact: true })).toBeVisible();
});
