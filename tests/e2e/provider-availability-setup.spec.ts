import { expect, test } from '@playwright/test';
import { mockPublicApi, seedProviderSession } from './fixtures/mockApi';

test.describe('Provider Availability Setup — Onboarding Step 3 (/provider/onboarding/availability)', () => {
  test('applies Standard Shift preset across Mon–Fri, saves availability, and reaches Step 4 completion page', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedProviderSession(page, 'abebe.provider@example.test');
    await mockPublicApi(page);

    await page.goto('/provider/onboarding/availability');

    await expect(
      page.getByRole('heading', { level: 1, name: /set your initial availability/i }),
    ).toBeVisible();

    await page.getByRole('button', { name: /standard shift/i }).click();
    await expect(page.getByText(/^5 days active$/i)).toBeVisible();
    await expect(page.getByText(/45(\.0)? hrs/i)).toBeVisible();

    await page.getByRole('button', { name: /save & complete setup/i }).click();

    await expect(page).toHaveURL(/\/onboarding\/complete$/);
    await expect(
      page.getByRole('heading', { level: 1, name: /your profile setup is complete/i }),
    ).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
