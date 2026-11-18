import { expect, test } from '@playwright/test';
import { mockPublicApi, seedCustomerSession } from './fixtures/mockApi';

test.describe('Customer Home Dashboard (/customer)', () => {
  test('renders greeting, district pill, readiness state, jobs & bookings, categories, and navigates to Post a Job', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedCustomerSession(page);
    await mockPublicApi(page);
    await page.goto('/customer');

    await expect(page.getByRole('heading', { level: 1, name: /sara tadesse/i })).toBeVisible();
    await expect(page.getByText(/what service do you need today\?/i)).toBeVisible();
    await expect(page.getByText('Bole', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/marketplace verification pending/i)).toBeVisible();
    await expect(page.getByText('ETB 1,250')).toBeVisible();
    await expect(page.getByText('Plumbing')).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);

    await page.getByRole('link', { name: /post a job/i }).click();
    await expect(page).toHaveURL(/\/customer\/requests\/new$/);
  });
});
