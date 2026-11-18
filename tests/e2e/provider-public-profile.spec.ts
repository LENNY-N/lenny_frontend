import { expect, test } from '@playwright/test';
import { mockPublicApi } from './fixtures/mockApi';

test.describe('Public Provider Profile & Reviews (/providers/:providerId)', () => {
  test('opens provider profile from directory, inspects reviews, and clicks Invite Provider', async ({
    page,
  }) => {
    await mockPublicApi(page);
    await page.goto('/providers');

    await page.getByRole('link', { name: /view profile/i }).first().click();
    await expect(page).toHaveURL(/\/providers\/11111111-1111-1111-1111-111111111111/);

    await expect(page.getByText(/platform verification approved/i)).toBeVisible();
    await expect(page.getByText('Arrived on time and repaired the kitchen sink professionally.')).toBeVisible();

    await page.getByRole('link', { name: /invite provider/i }).click();
    await expect(page).toHaveURL(/\/auth\/login/);
  });
});
