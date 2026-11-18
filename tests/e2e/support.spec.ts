import { expect, test } from '@playwright/test';
import { mockPublicApi, seedCustomerSession } from './fixtures/mockApi';

test.describe('Help, Support & Dispute Cases (/support)', () => {
  test('searches FAQ, submits a support case, and inspects case detail drawer', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedCustomerSession(page);
    await mockPublicApi(page);

    await page.goto('/support');
    await expect(page.getByRole('heading', { level: 1, name: /help & support/i })).toBeVisible();

    // Search FAQ
    await page.getByPlaceholder(/search for help/i).fill('posting fee');
    await expect(page.getByText(/how much does the job posting fee cost/i)).toBeVisible();

    // Submit a new SUPPORT case
    await page.getByLabel(/case type/i).selectOption('SUPPORT');
    await page
      .getByLabel(/case description/i)
      .fill('Need confirmation copy for Bole plumbing appointment.');
    await page.getByRole('button', { name: /submit support request/i }).click();

    await expect(
      page.getByText('Need confirmation copy for Bole plumbing appointment.'),
    ).toBeVisible();

    // Inspect case detail drawer
    await page.getByRole('button', { name: /view details/i }).first().click();
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    await expect(
      drawer.getByText('Need confirmation copy for Bole plumbing appointment.'),
    ).toBeVisible();

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/escrow hold|fee schedule & payouts|telebirr merchant|8242/i);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
