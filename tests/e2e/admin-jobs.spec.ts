import { expect, test } from '@playwright/test';
import { mockPublicApi, seedAdminSession } from './fixtures/mockApi';

test.describe('Admin Jobs & Bookings Operations Ledger (/admin/jobs)', () => {
  test('inspects request/booking status counts, filters audit events, and opens event detail', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedAdminSession(page);
    await mockPublicApi(page);

    await page.goto('/admin/jobs');
    await expect(
      page.getByRole('heading', { level: 1, name: /jobs & bookings operations/i }),
    ).toBeVisible();

    await expect(page.getByText(/awaiting posting fee/i)).toBeVisible();
    await expect(page.getByText('Under Review', { exact: true })).toBeVisible();
    const table = page.getByRole('table');
    await expect(table.getByRole('cell', { name: 'evt-e2e-2', exact: true })).toBeVisible();

    await page.getByRole('button', { name: /inspect evt-e2e-2/i }).click();
    const inspector = page.getByRole('complementary', { name: /audit event inspector/i });
    await expect(
      inspector.getByRole('link', { name: /open support & moderation/i }),
    ).toHaveAttribute('href', '/admin/support');

    await page.getByLabel(/event type/i).fill('BOOKING_CONFIRMED');
    await page.getByRole('button', { name: /apply filters/i }).click();

    await expect(table.getByRole('cell', { name: 'evt-e2e-3', exact: true })).toBeVisible();
    await expect(table.getByRole('cell', { name: 'evt-e2e-2', exact: true })).not.toBeVisible();

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/telebirr escrow|escrow funded/i);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
