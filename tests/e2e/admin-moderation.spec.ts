import { expect, test } from '@playwright/test';
import { mockPublicApi, seedAdminSession } from './fixtures/mockApi';

test.describe('Admin Support, Reports & Feedback Moderation (/admin/support)', () => {
  test('resolves a support case, dismisses a report, and hides/restores feedback', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedAdminSession(page);
    await mockPublicApi(page);

    await page.goto('/admin/support');
    await expect(
      page.getByRole('heading', { level: 1, name: /support, reports & feedback moderation/i }),
    ).toBeVisible();

    // 1. Resolve support case sup-admin-1042
    await page.getByRole('button', { name: /review case sup-admin-1042/i }).click();
    const caseInspector = page.getByRole('complementary', {
      name: /support case review inspector/i,
    });
    await caseInspector.getByLabel(/case status/i).selectOption('RESOLVED');
    await caseInspector
      .getByLabel(/internal admin note/i)
      .fill('Verified inspection schedule with provider.');
    await caseInspector
      .getByLabel(/resolution outcome/i)
      .fill('Warranty valve replacement scheduled.');
    await caseInspector.getByRole('button', { name: /save case review/i }).click();
    await expect(caseInspector.getByRole('status')).toContainText(/RESOLVED/);
    await expect(
      caseInspector.locator('span', { hasText: 'Warranty valve replacement scheduled.' }),
    ).toBeVisible();

    // 2. Dismiss user report rep-admin-2001
    await page.getByRole('tab', { name: /user reports queue/i }).click();
    await page.getByRole('button', { name: /review report rep-admin-2001/i }).click();
    const reportInspector = page.getByRole('complementary', { name: /report review inspector/i });
    await reportInspector.getByLabel(/report status/i).selectOption('DISMISSED');
    await reportInspector
      .getByLabel(/moderation note/i)
      .fill('Thread contained normal scheduling messages only.');
    await reportInspector.getByRole('button', { name: /save report review/i }).click();
    await expect(reportInspector.getByRole('status')).toContainText(/DISMISSED/);
    await expect(
      reportInspector.locator('span', {
        hasText: 'Thread contained normal scheduling messages only.',
      }),
    ).toBeVisible();

    // 3. Hide and restore feedback fb-admin-3001
    await page.getByRole('tab', { name: /feedback moderation/i }).click();
    await page.getByRole('button', { name: /moderate feedback fb-admin-3001/i }).click();
    const fbInspector = page.getByRole('complementary', {
      name: /feedback moderation inspector/i,
    });
    await fbInspector
      .getByLabel(/moderation reason/i)
      .fill('Checking arrival timestamp records.');
    await fbInspector.getByRole('button', { name: /hide from public/i }).click();
    await expect(fbInspector.getByText('Hidden', { exact: true })).toBeVisible();
    await expect(
      fbInspector.getByText('Work completed neatly, though arrival window shifted.'),
    ).toBeVisible();

    await fbInspector
      .getByLabel(/moderation reason/i)
      .fill('Records confirmed; restoring review.');
    await fbInspector.getByRole('button', { name: /restore visibility/i }).click();
    await expect(fbInspector.getByText('Visible', { exact: true })).toBeVisible();

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/refund|escrow|payout|hanna tadesse/i);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
