import { expect, test } from '@playwright/test';
import { mockPublicApi, seedCustomerSession } from './fixtures/mockApi';

test.describe('Customer My Jobs & Proposal Review (/customer/jobs, /customer/requests/:requestId)', () => {
  test('reviews a pending proposal, selects a valid time slot, confirms booking, and arrives on /customer/bookings/:bookingId', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedCustomerSession(page);
    await mockPublicApi(page);

    await page.goto('/customer/jobs');
    await expect(page.getByRole('heading', { level: 1, name: /my jobs/i })).toBeVisible();
    await expect(
      page.getByText(/repair kitchen sink trap and replace flexible valve in bole/i),
    ).toBeVisible();

    await page.getByRole('link', { name: /review proposals/i }).first().click();
    await expect(page).toHaveURL(/\/customer\/requests\/req-e2e-0001$/);

    await expect(page.getByText('ETB 950')).toBeVisible();
    await page.getByRole('button', { name: /accept & confirm booking/i }).first().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByLabel(/service date/i).fill('2026-11-28');
    await dialog.getByLabel(/start time/i).fill('10:00');
    await dialog.getByLabel(/end time/i).fill('12:00');
    await dialog.getByRole('button', { name: /confirm booking/i }).click();

    await expect(page).toHaveURL(/\/customer\/bookings\/book-e2e-\d+$/);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
