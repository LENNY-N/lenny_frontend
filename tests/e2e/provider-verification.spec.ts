import { expect, test } from '@playwright/test';
import { mockPublicApi, seedProviderSession } from './fixtures/mockApi';

const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

test.describe('Provider Verification Setup — Onboarding Step 2 (/provider/onboarding/verification)', () => {
  test('uploads identity and qualification files, submits for platform review, sees PENDING review state, and advances to Step 3', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedProviderSession(page, 'abebe.provider@example.test');
    await mockPublicApi(page);

    await page.goto('/provider/onboarding/verification');

    await expect(
      page.getByRole('heading', { level: 1, name: /verify your professional profile/i }),
    ).toBeVisible();
    await expect(page.getByText(/platform review of submitted/i)).toBeVisible();

    await page.getByLabel(/select verification documents/i).setInputFiles([
      {
        name: 'fayda-id.png',
        mimeType: 'image/png',
        buffer: Buffer.from(SAMPLE_PNG_BASE64, 'base64'),
      },
      {
        name: 'qualification-cert.png',
        mimeType: 'image/png',
        buffer: Buffer.from(SAMPLE_PNG_BASE64, 'base64'),
      },
    ]);

    const identifierInputs = page.getByLabel(/document identifier/i);
    await expect(identifierInputs).toHaveCount(2);

    await page.getByRole('button', { name: /submit verification evidence/i }).click();

    await expect(page.getByText(/pending platform review/i)).toBeVisible();
    await expect(
      page.getByRole('button', { name: /submit verification evidence/i }),
    ).toBeDisabled();

    await page.getByRole('link', { name: /continue to availability/i }).click();
    await expect(page).toHaveURL(/\/provider\/onboarding\/availability$/);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
