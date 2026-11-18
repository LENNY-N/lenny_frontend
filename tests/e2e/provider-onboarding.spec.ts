import { expect, test } from '@playwright/test';
import { mockPublicApi, seedProviderSession } from './fixtures/mockApi';

const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

test.describe('Provider Profile Setup — Onboarding Step 1 (/provider/onboarding/profile)', () => {
  test('completes Step 1 profile + category selection, uploads photo, and advances to Step 2', async ({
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
        profile: null,
        categories: [],
        onboarding: {
          accountStatus: 'ACTIVE',
          role: 'SERVICE_PROVIDER',
          setupStatus: 'NOT_STARTED',
          setupComplete: false,
          verificationStatus: 'PENDING',
          verificationSubmittedAt: null,
          marketplaceEligible: false,
          contactVerification: { emailVerified: true, phoneVerified: false },
          requirements: {
            fullNameProvided: false,
            professionalProfileProvided: false,
            requiredContactVerified: true,
          },
        },
      },
    });

    await page.goto('/provider/onboarding/profile');

    await expect(
      page.getByRole('heading', { level: 1, name: /set up your professional profile/i }),
    ).toBeVisible();

    await page.getByLabel(/full name/i).fill('Abebe Alemayehu');
    await page.getByLabel(/phone number/i).fill('+251911234567');
    await page.getByLabel(/primary service area/i).selectOption('Bole');

    await page.getByRole('checkbox', { name: /plumbing/i }).check();

    const expInput = page.getByLabel(/years of experience/i);
    await expInput.fill('6');

    await page.getByLabel(/add skill/i).fill('PPR Piping');
    await page.getByRole('button', { name: /^add skill$/i }).click();

    await page
      .getByLabel(/professional description/i)
      .fill(
        'Experienced residential plumber handling PPR piping, drain repairs, and sanitary fixtures across Bole and Yeka.',
      );
    await page
      .getByLabel(/pricing summary/i)
      .fill('Pipe leak repair from ETB 500; Sanitary fixture installation from ETB 800.');

    // Save first, then upload photo, then advance to Step 2
    await page.getByRole('button', { name: /^save profile$/i }).click();
    await expect(page.getByText(/profile saved/i)).toBeVisible();

    await page.getByLabel(/upload profile photo/i).setInputFiles({
      name: 'abebe-avatar.png',
      mimeType: 'image/png',
      buffer: Buffer.from(SAMPLE_PNG_BASE64, 'base64'),
    });
    await expect(page.getByAltText(/provider profile photo/i)).toBeVisible();

    await page.getByRole('button', { name: /save & continue to verification/i }).click();
    await expect(page).toHaveURL(/\/provider\/onboarding\/verification$/);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
