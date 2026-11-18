import { expect, test } from '@playwright/test';
import { mockPublicApi, seedProviderSession } from './fixtures/mockApi';

test.describe('Provider Profile & Categories Management (/provider/profile)', () => {
  test('provider edits professional bio, adds a skill tag, toggles a subcategory, and saves cleanly', async ({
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
        verification: {
          id: 'ver-prov-e2e-0001',
          subjectType: 'PROVIDER',
          subjectUserId: 'acc-e2e-0001',
          status: 'APPROVED',
          submittedAt: '2026-11-10T08:00:00Z',
          reviewedAt: '2026-11-11T08:00:00Z',
          reviewerAdminId: 'admin-1',
          decisionReason: 'Verified submitted documents.',
          decisions: [],
          submissions: [],
          createdAt: '2026-11-10T08:00:00Z',
          updatedAt: '2026-11-11T08:00:00Z',
        },
      },
    });

    await page.goto('/provider/profile');

    await expect(
      page.getByRole('heading', { level: 1, name: /my professional profile/i }),
    ).toBeVisible();

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/telebirr|wallet|payout|escrow/i);

    // Edit bio & add skill tag
    await page.getByRole('tab', { name: /professional profile/i }).click();
    await page
      .getByLabel(/professional description/i)
      .fill(
        'Master residential plumber specializing in PPR piping, leak repairs, and clean fixture installation across Addis Ababa.',
      );
    await page.getByLabel(/add skill/i).fill('Water Heater Repair');
    await page.getByRole('button', { name: /^add skill$/i }).click();
    await page.getByRole('button', { name: /save professional profile/i }).click();
    await expect(page.getByText(/professional profile saved/i)).toBeVisible();

    // Toggle subcategory & save
    await page.getByRole('tab', { name: /service categories/i }).click();
    await page.getByRole('checkbox', { name: /pipe repair/i }).check();
    await page.getByRole('button', { name: /save service categories/i }).click();
    await expect(page.getByText(/service categories saved/i)).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
