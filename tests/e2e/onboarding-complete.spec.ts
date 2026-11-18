import { expect, test } from '@playwright/test';
import { mockPublicApi, seedProviderSession } from './fixtures/mockApi';

test.describe('Setup Complete & Pending Verification — Onboarding Step 4 (/onboarding/complete)', () => {
  test('displays distinct setup vs marketplace eligibility badges, excludes Escrow text, and routes to /provider', async ({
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
          verificationStatus: 'PENDING',
          verificationSubmittedAt: '2026-11-18T09:15:00Z',
          marketplaceEligible: false,
          contactVerification: { emailVerified: true, phoneVerified: true },
          requirements: {
            fullNameProvided: true,
            professionalProfileProvided: true,
            requiredContactVerified: true,
          },
        },
      },
    });

    await page.goto('/onboarding/complete');

    await expect(
      page.getByRole('heading', { level: 1, name: /your profile setup is complete/i }),
    ).toBeVisible();
    await expect(page.getByText(/profile setup:\s*complete/i)).toBeVisible();
    await expect(page.getByText(/marketplace eligibility:\s*pending review/i)).toBeVisible();
    await expect(
      page.getByText(/does not make your profile publicly discoverable yet/i),
    ).toBeVisible();

    const bodyText = (await page.locator('body').textContent()) ?? '';
    expect(bodyText).not.toMatch(/\bescrow\b/i);
    expect(bodyText).not.toMatch(/ready for dispatch/i);

    await page.getByRole('link', { name: /go to dashboard/i }).click();
    await expect(page).toHaveURL(/\/provider$/);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
