import { expect, test } from '@playwright/test';
import { mockPublicApi } from './fixtures/mockApi';

test.describe('Public Homepage (/)', () => {
  test('loads cleanly with zero horizontal overflow and zero console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      errors.push(err.message);
    });

    await mockPublicApi(page);
    await page.goto('/');

    await expect(
      page.getByRole('heading', { level: 1, name: /find the right professional for your job/i }),
    ).toBeVisible();
    await expect(page.getByText('Plumbing')).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
    expect(errors).toEqual([]);
  });

  test('navigates from Find a Provider to /providers and from category card to filtered directory', async ({
    page,
  }) => {
    await mockPublicApi(page);
    await page.goto('/');

    await page.getByRole('link', { name: /find a provider/i }).click();
    await expect(page).toHaveURL(/\/providers$/);

    await page.goto('/');
    await page.getByRole('link', { name: /plumbing/i }).click();
    await expect(page).toHaveURL(/\/providers\?categoryId=cat-1111-1111-1111-111111111111/);
  });
});
