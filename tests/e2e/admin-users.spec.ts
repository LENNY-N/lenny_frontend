import { expect, test } from '@playwright/test';
import { mockPublicApi, seedAdminSession } from './fixtures/mockApi';

test.describe('Admin Accounts & Status Operations (/admin/users)', () => {
  test('selects an account from references, suspends it with confirmation, and reactivates it', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedAdminSession(page);
    await mockPublicApi(page);

    await page.goto('/admin/users');
    await expect(
      page.getByRole('heading', { level: 1, name: /accounts & status operations/i }),
    ).toBeVisible();

    const targetId = '11111111-1111-1111-1111-111111111111';
    await page.getByRole('button', { name: new RegExp(`inspect ${targetId}`, 'i') }).click();

    await page.getByLabel(/target account status/i).selectOption('SUSPENDED');
    await page.getByLabel(/revoke active sessions and invalidate access tokens/i).check();
    await page.getByRole('button', { name: /update account status/i }).click();

    await expect(page.getByTestId('account-status-result')).toContainText('SUSPENDED');

    await page.getByLabel(/target account status/i).selectOption('ACTIVE');
    await page.getByLabel(/revoke active sessions and invalidate access tokens/i).check();
    await page.getByRole('button', { name: /update account status/i }).click();

    await expect(page.getByTestId('account-status-result')).toContainText('ACTIVE');

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/send password reset link|manual account entry|police clearance/i);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
