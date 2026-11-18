import { expect, test } from '@playwright/test';
import { mockPublicApi, seedProviderSession } from './fixtures/mockApi';

test.describe('Provider Direct Invitations & Proposals (/provider/proposals, /provider/invitations/:invitationId)', () => {
  test('provider accepts direct invitation, submits formal proposal with ETB quote, and sees pending proposal confirmation', async ({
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
      },
    });

    await page.goto('/provider/proposals');

    await expect(
      page.getByRole('heading', { level: 1, name: /my proposals & invitations/i }),
    ).toBeVisible();
    await page.getByRole('link', { name: /review & respond/i }).first().click();
    await expect(page).toHaveURL(/\/provider\/invitations\/inv-e2e-1$/);

    await page.getByRole('button', { name: /accept invitation/i }).click();
    await expect(page.getByText(/does not create a proposal or booking yet/i)).toBeVisible();

    await page.getByLabel(/proposed price/i).fill('1050');
    await page.getByLabel(/expected timeline/i).fill('2 hours');
    await page
      .getByLabel(/proposal message/i)
      .fill('I can replace the kitchen tap and supply hose cleanly.');
    await page.getByRole('button', { name: /submit proposal/i }).click();

    await expect(page.getByText(/proposal submitted/i)).toBeVisible();

    await page.getByRole('link', { name: /view in my proposals/i }).click();
    await expect(page).toHaveURL(/\/provider\/proposals$/);
    await page.getByRole('tab', { name: /active \/ pending proposals/i }).click();
    await expect(page.getByText('ETB 1,050')).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
