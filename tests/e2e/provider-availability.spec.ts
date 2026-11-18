import { expect, test } from '@playwright/test';
import { mockPublicApi, seedProviderSession } from './fixtures/mockApi';

test.describe('Provider Weekly Availability Manager (/provider/availability)', () => {
  test('adds Monday/Wednesday availability ranges, saves, reloads page, and confirms persistence', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedProviderSession(page, 'abebe.provider@example.test');
    await mockPublicApi(page);

    await page.goto('/provider/availability');

    await expect(
      page.getByRole('heading', { level: 1, name: /weekly availability & schedule/i }),
    ).toBeVisible();

    await page.getByRole('button', { name: /monday/i }).click();
    await page.getByRole('button', { name: /wednesday/i }).click();
    await page.getByRole('button', { name: /save availability/i }).click();

    await expect(page.getByText(/weekly availability saved/i)).toBeVisible();

    // Reload and confirm state persisted from mocked backend
    await page.reload();
    await expect(page.getByLabel(/monday start 1/i)).toHaveValue('08:00');
    await expect(page.getByLabel(/wednesday start 1/i)).toHaveValue('08:00');
    await expect(page.getByText('Bathroom Pipe Installation')).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
