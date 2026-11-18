import { expect, test } from '@playwright/test';
import { mockPublicApi } from './fixtures/mockApi';

test.describe('Admin Dashboard Overview (/admin)', () => {
  test('admin logs in, views dashboard metrics and audit event table, and filters by eventType', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await mockPublicApi(page);
    await page.goto('/auth/login');

    await page.getByLabel(/email address/i).fill('ops.admin@lenny.et');
    await page.getByLabel(/^password$/i).fill('admin-passphrase-2026');
    await page.getByRole('button', { name: /log in to lenny/i }).click();

    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/ops\.admin/i);
    await expect(page.getByText('1,428')).toBeVisible();
    await expect(page.getByText('evt-e2e-1')).toBeVisible();
    await expect(page.getByText('evt-e2e-2')).toBeVisible();

    await page.getByLabel(/event type/i).fill('BOOKING_CONFIRMED');
    await page.getByRole('button', { name: /apply filters/i }).click();

    await expect(page.getByText('evt-e2e-3')).toBeVisible();
    await expect(page.getByText('evt-e2e-1')).not.toBeVisible();

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/escrow|mediation|hanna tadesse/i);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
