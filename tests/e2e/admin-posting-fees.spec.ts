import { expect, test } from '@playwright/test';
import { mockPublicApi, seedAdminSession } from './fixtures/mockApi';

test.describe('Admin Posting Fee Metrics & Events (/admin/payments)', () => {
  test('inspects Posting Fee counts and filters/inspects posting fee audit events without excluded copy', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedAdminSession(page);
    await mockPublicApi(page);

    await page.goto('/admin/payments');
    await expect(
      page.getByRole('heading', { level: 1, name: /posting fee payments/i }),
    ).toBeVisible();

    const kpiSection = page.getByRole('region', {
      name: /posting fee transaction counts/i,
    });
    await expect(kpiSection.getByText('842')).toBeVisible();
    await expect(kpiSection.getByText('5')).toBeVisible();
    await expect(kpiSection.getByText('12')).toBeVisible();
    await expect(page.getByText(/^job posting fees only$/i)).toBeVisible();

    await page.getByRole('button', { name: /posting fee paid/i }).click();
    const table = page.getByRole('table');
    await expect(table.getByRole('cell', { name: 'evt-e2e-4', exact: true })).toBeVisible();
    await expect(table.getByRole('cell', { name: 'evt-e2e-1', exact: true })).not.toBeVisible();

    await page.getByRole('button', { name: /inspect evt-e2e-4/i }).click();
    const inspector = page.getByRole('complementary', { name: /posting fee event inspector/i });
    await expect(inspector.getByText('pay-e2e-1001')).toBeVisible();

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/escrow|payout|webhook|callback|telebirr|cbe|wallet|hanna tadesse/i);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
