import { expect, test } from '@playwright/test';
import { mockPublicApi } from './fixtures/mockApi';

test.describe('Provider Directory, Search & Compare (/providers, /providers/compare)', () => {
  test('filters providers by category and district, selects 2 providers, and compares them side-by-side', async ({
    page,
  }) => {
    await mockPublicApi(page);
    await page.goto('/providers');

    await expect(page.getByText(/3 matching providers|3 providers found/i)).toBeVisible();

    const refineBtn = page.getByRole('button', { name: /refine filters/i });
    if (await refineBtn.isVisible()) {
      await refineBtn.click();
    }

    await page.getByRole('button', { name: 'Plumbing' }).click();
    await page.getByLabel(/sub-city|service area/i).selectOption('Bole');
    await page.getByRole('button', { name: /apply filters|find matches/i }).click();

    await expect(page.getByText(/2 matching providers|2 providers found/i)).toBeVisible();
    await expect(page.getByText('Unrated / New')).toBeVisible();

    const compareCheckboxes = page.getByRole('checkbox', { name: /compare/i });
    await compareCheckboxes.nth(0).check();
    await compareCheckboxes.nth(1).check();

    await page.getByRole('button', { name: /compare selected/i }).click();
    await expect(page).toHaveURL(/\/providers\/compare\?ids=/);
    await expect(page.getByRole('table', { name: /provider comparison/i })).toBeVisible();
    await expect(page.getByText('Unrated / New')).toBeVisible();
  });
});
