import { expect, test } from '@playwright/test';
import { mockPublicApi, seedCustomerSession } from './fixtures/mockApi';

const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

test.describe('Customer Profile & Verification Setup (/customer/onboarding/*)', () => {
  test('completes customer profile setup, requests & verifies phone OTP, and uploads verification document', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedCustomerSession(page, 'sara.tadesse@example.test');
    await mockPublicApi(page, {
      customerState: {
        profile: null,
        onboarding: {
          accountStatus: 'ACTIVE',
          role: 'CUSTOMER',
          setupStatus: 'NOT_STARTED',
          setupComplete: false,
          verificationStatus: 'PENDING',
          verificationSubmittedAt: null,
          marketplaceEligible: false,
          contactVerification: { emailVerified: true, phoneVerified: false },
          requirements: {
            fullNameProvided: false,
            preferredLanguageSelected: false,
            requiredContactVerified: true,
            serviceAreaSelected: false,
          },
        },
      },
    });

    await page.goto('/customer/onboarding/profile');

    await expect(
      page.getByRole('heading', { level: 1, name: /welcome to lenny/i }),
    ).toBeVisible();
    await expect(page.getByLabel(/email address/i)).toHaveAttribute('readonly', '');

    await page.getByLabel(/full name/i).fill('Sara Tadesse');
    await page.getByLabel(/phone number/i).fill('+251911234567');
    await page.getByLabel(/preferred language/i).selectOption('EN');
    await page.getByLabel(/addis ababa district/i).selectOption('bole');
    await page.getByRole('button', { name: /save profile/i }).click();

    await expect(page.getByText(/profile saved/i)).toBeVisible();

    // Upload profile photo
    await page.getByLabel(/upload profile photo/i).setInputFiles({
      name: 'avatar.png',
      mimeType: 'image/png',
      buffer: Buffer.from(SAMPLE_PNG_BASE64, 'base64'),
    });
    await expect(page.getByAltText(/profile photo/i)).toBeVisible();

    // Request and verify phone OTP
    await page.getByRole('button', { name: /send code/i }).click();
    await expect(page.getByRole('button', { name: /resend code in/i })).toBeDisabled();
    await page.getByLabel(/6-digit verification code/i).fill('123456');
    await page.getByRole('button', { name: /verify code/i }).click();
    await expect(page.getByText(/phone verified/i)).toBeVisible();

    // Navigate to Step 2: Verification
    await page.getByRole('link', { name: /identity review/i }).click();
    await expect(page).toHaveURL(/\/customer\/onboarding\/verification$/);
    await expect(page.getByText(/platform review of submitted/i)).toBeVisible();

    await page.getByLabel(/select verification documents/i).setInputFiles({
      name: 'id-front.png',
      mimeType: 'image/png',
      buffer: Buffer.from(SAMPLE_PNG_BASE64, 'base64'),
    });
    await page.getByRole('button', { name: /submit verification documents/i }).click();

    await expect(page.getByText(/pending platform review/i)).toBeVisible();
    await expect(
      page.getByRole('button', { name: /submit verification documents/i }),
    ).toBeDisabled();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
