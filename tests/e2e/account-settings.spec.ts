import { expect, test } from '@playwright/test';
import { mockPublicApi, seedCustomerSession } from './fixtures/mockApi';

test.describe('Account Settings, Security & Blocks (/settings)', () => {
  test('updates language preference to AM, toggles notifications, removes a block, and logs out', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedCustomerSession(page);
    await mockPublicApi(page, {
      sharedState: {
        blocks: [
          {
            blockedAccountId: '99999999-9999-9999-9999-999999999999',
            reasonCategory: 'SPAM',
            createdAt: '2026-11-17T08:00:00Z',
          },
        ],
      },
    });

    await page.goto('/settings');
    await expect(page.getByRole('heading', { level: 1, name: /account settings/i })).toBeVisible();

    // Unblock blocked account
    await expect(page.getByText('99999999-9999-9999-9999-999999999999')).toBeVisible();
    await page.getByRole('button', { name: /unblock/i }).click();
    await expect(page.getByText('99999999-9999-9999-9999-999999999999')).toHaveCount(0);

    // Toggle notification preference
    const supportSwitch = page.getByRole('switch', { name: /support updates/i });
    await supportSwitch.click();
    await expect(supportSwitch).toHaveAttribute('aria-checked', 'false');

    // Update language preference to AM
    await page.getByRole('button', { name: /amharic \(አማርኛ\)/i }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'am');

    // Log out cleanly
    await page.getByRole('button', { name: /ውጣ|log out/i }).click();
    await expect(page).toHaveURL(/\/auth\/login/);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
