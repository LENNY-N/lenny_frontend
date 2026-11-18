import { expect, test } from '@playwright/test';
import { mockPublicApi, seedProviderSession } from './fixtures/mockApi';

test.describe('Provider Home Dashboard (/provider)', () => {
  test('approved provider opens /provider, switches between Active Bookings and Direct Invitations tabs, and opens booking detail', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedProviderSession(page, 'abebe.provider@example.test');
    await mockPublicApi(page, {
      providerState: {
        onboarding: {
          accountStatus: 'ACTIVE',
          role: 'SERVICE_PROVIDER',
          setupStatus: 'COMPLETE',
          setupComplete: true,
          verificationStatus: 'APPROVED',
          verificationSubmittedAt: '2026-11-10T08:00:00Z',
          marketplaceEligible: true,
          contactVerification: { emailVerified: true, phoneVerified: true },
          requirements: {
            fullNameProvided: true,
            professionalProfileProvided: true,
            requiredContactVerified: true,
          },
        },
        availability: {
          available: true,
          ranges: [
            { id: 'rng-1', dayOfWeek: 'MONDAY', startTime: '09:00:00', endTime: '12:00:00' },
          ],
          updatedAt: '2026-11-18T08:00:00Z',
        },
      },
    });

    await page.goto('/provider');

    await expect(
      page.getByRole('heading', { level: 1, name: /welcome back/i }),
    ).toBeVisible();
    await expect(page.getByText('Kitchen Sink Leak Repair')).toBeVisible();
    await expect(page.getByText('ETB 1,200')).toBeVisible();

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/escrow|telebirr|wallet|payout/i);

    // Switch to Direct Invitations tab
    await page.getByRole('tab', { name: /direct invitations/i }).click();
    await expect(page.getByText('Kitchen Tap Replacement & Supply Valve')).toBeVisible();

    // Switch back to Active Bookings and open booking detail
    await page.getByRole('tab', { name: /active bookings/i }).click();
    await page.getByRole('link', { name: /view booking/i }).first().click();
    await expect(page).toHaveURL(/\/provider\/bookings\/book-prov-e2e-1$/);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
