import { expect, test } from '@playwright/test';
import { mockPublicApi } from './fixtures/mockApi';

test.describe('Authentication (/auth/login, /auth/signup)', () => {
  test('registers a customer and redirects to /customer', async ({ page }) => {
    await mockPublicApi(page);
    await page.goto('/auth/signup');

    await page.getByLabel(/email address/i).fill('sara.customer@example.test');
    await page.getByLabel(/^password$/i).fill('strong-passphrase-2026');
    await page.getByRole('button', { name: /create customer account/i }).click();

    await expect(page).toHaveURL(/\/customer$/);
  });

  test('registers a service provider and redirects to /provider/onboarding/profile', async ({
    page,
  }) => {
    await mockPublicApi(page);
    await page.goto('/auth/signup');

    await page.getByRole('radio', { name: /service provider/i }).click();
    await page.getByLabel(/email address/i).fill('abebe.provider@example.test');
    await page.getByLabel(/^password$/i).fill('strong-passphrase-2026');
    await page.getByLabel(/phone number/i).fill('+251911234567');
    await page.getByRole('button', { name: /create provider account/i }).click();

    await expect(page).toHaveURL(/\/provider\/onboarding\/profile$/);
  });

  test('logs in as admin and redirects to /admin', async ({ page }) => {
    await mockPublicApi(page);
    await page.goto('/auth/login');

    await page.getByLabel(/email address/i).fill('admin@lenny.et');
    await page.getByLabel(/^password$/i).fill('admin-passphrase-2026');
    await page.getByRole('button', { name: /log in to lenny/i }).click();

    await expect(page).toHaveURL(/\/admin$/);
  });
});
