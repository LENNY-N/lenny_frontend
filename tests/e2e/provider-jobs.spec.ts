import { expect, test } from '@playwright/test';
import { mockPublicApi, seedProviderSession } from './fixtures/mockApi';

test.describe('Provider Open Job Feed & Job Detail (/provider/jobs, /provider/jobs/:requestId)', () => {
  test('provider browses open jobs, views protected attachment, and submits a proposal', async ({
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

    await page.goto('/provider/jobs');

    await expect(
      page.getByRole('heading', { level: 1, name: /open job feed/i }),
    ).toBeVisible();
    await expect(page.getByText('Nifas Silk-Lafto')).toBeVisible();

    await page.getByRole('link', { name: /view job & propose/i }).first().click();
    await expect(page).toHaveURL(/\/provider\/jobs\/job-e2e-1$/);

    // Protected attachment rendered via Blob URL
    await expect(page.getByAltText('pipe_joint_corrosion.png')).toBeVisible();
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/8242|escrow|telebirr/i);
    await expect(
      page.getByRole('main').getByRole('link', { name: /help & support/i }),
    ).toHaveAttribute('href', '/support');

    // Submit proposal
    await page.getByLabel(/proposed price/i).fill('1400');
    await page.getByLabel(/expected timeline/i).fill('3 hours tomorrow morning');
    await page
      .getByLabel(/proposal message/i)
      .fill('I can repair the bathroom sink pipe joint with 1/2 inch PPR connectors.');
    await page.getByRole('button', { name: /submit proposal/i }).click();

    await expect(page.getByText(/proposal submitted/i)).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
