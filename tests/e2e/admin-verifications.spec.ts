import { expect, test } from '@playwright/test';
import { mockPublicApi, seedAdminSession } from './fixtures/mockApi';

test.describe('Admin Verification Review Queue (/admin/verifications)', () => {
  test('filters PROVIDER + PENDING, opens a verification, previews evidence, and approves with reason', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedAdminSession(page);
    await mockPublicApi(page);

    await page.goto('/admin/verifications');
    await expect(
      page.getByRole('heading', { level: 1, name: /verification/i }),
    ).toBeVisible();

    await page.getByRole('button', { name: /^providers$/i }).click();
    await expect(page.getByText('11111111-1111-1111-1111-111111111111')).toBeVisible();
    await expect(page.getByText('22222222-2222-2222-2222-222222222222')).not.toBeVisible();

    await page
      .getByRole('button', { name: /review 11111111-1111-1111-1111-111111111111/i })
      .click();
    await expect(page).toHaveURL(/\/admin\/verifications\/ver-admin-e2e-1$/);

    await page.getByRole('button', { name: /preview evidence/i }).first().click();
    await expect(page.getByAltText('provider-id-front.png')).toBeVisible();

    await page.getByRole('button', { name: /^approve$/i }).click();
    await page
      .getByLabel(/decision reason/i)
      .fill('Submitted identity and qualification records reviewed and clear.');
    await page.getByRole('button', { name: /confirm decision/i }).click();

    await expect(
      page.getByText('Submitted identity and qualification records reviewed and clear.'),
    ).toBeVisible();

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(
      /national id database|biometric facial alignment|96% verified|tvet|government matched/i,
    );

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
