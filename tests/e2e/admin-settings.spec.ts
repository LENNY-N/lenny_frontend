import { expect, test } from '@playwright/test';
import { mockPublicApi, seedAdminSession } from './fixtures/mockApi';

test.describe('Admin Categories & Console Settings (/admin/settings)', () => {
  test('creates a bilingual subcategory, toggles it inactive, and preserves state on reload', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedAdminSession(page);
    await mockPublicApi(page);

    await page.goto('/admin/settings');
    await expect(
      page.getByRole('heading', { level: 1, name: /categories & console settings/i }),
    ).toBeVisible();
    await expect(page.getByText('Seasonal Maintenance')).toBeVisible();

    await page.getByRole('button', { name: /add subcategory under plumbing/i }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/english name/i).fill('Water Heater Repair');
    await dialog.getByLabel(/amharic name/i).fill('የውሃ ማሞቂያ ጥገና');
    await dialog.getByLabel(/description/i).fill('Electric and solar water heater maintenance.');
    await dialog.getByRole('button', { name: /create category/i }).click();

    await expect(page.getByText('Water Heater Repair', { exact: true })).toBeVisible();
    await expect(page.getByText('የውሃ ማሞቂያ ጥገና')).toBeVisible();

    await page.getByRole('button', { name: /^deactivate water heater repair$/i }).click();
    await expect(
      page.getByRole('button', { name: /^activate water heater repair$/i }),
    ).toBeVisible();

    await page.reload();
    await expect(page.getByText('Water Heater Repair', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('button', { name: /^activate water heater repair$/i }),
    ).toBeVisible();

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/change password|current password|active sessions|hanna tadesse/i);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
