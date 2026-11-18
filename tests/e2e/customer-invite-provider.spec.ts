import { expect, test } from '@playwright/test';
import { E2E_PROVIDERS, mockPublicApi, seedCustomerSession } from './fixtures/mockApi';

const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

test.describe('Invite Provider — Direct Invitation (/customer/requests/invite/:providerId)', () => {
  test('customer navigates from /providers/:providerId, submits direct invitation with attachment, and lands on /customer/requests/:requestId', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const providerId = E2E_PROVIDERS[0]!.providerId;
    await seedCustomerSession(page);
    await mockPublicApi(page);

    await page.goto(`/providers/${providerId}`);
    await page.getByRole('link', { name: /invite provider/i }).click();

    await expect(page).toHaveURL(new RegExp(`/customer/requests/invite/${providerId}$`));
    await expect(page.getByRole('heading', { level: 1, name: /invite provider/i })).toBeVisible();
    await expect(page.getByText(/no posting fee/i).first()).toBeVisible();

    await page
      .getByLabel(/detailed scope of work/i)
      .fill('Under-sink drainage pipe is leaking into the lower kitchen cabinet.');
    await page.getByLabel(/preferred service date/i).fill('2026-11-26');
    await page.getByLabel(/preferred start time/i).fill('09:00');
    await page.getByLabel(/preferred end time/i).fill('12:00');
    await page.getByLabel(/minimum budget/i).fill('500');
    await page.getByLabel(/maximum budget/i).fill('900');
    await page.getByLabel(/service area \(sub-city\)/i).selectOption('Bole');
    await page
      .getByLabel(/exact street & building address/i)
      .fill('Cameroon St., near Bole Medhanialem, House 412');

    await page.getByLabel(/attach photos or documents/i).setInputFiles({
      name: 'sink-leak.png',
      mimeType: 'image/png',
      buffer: Buffer.from(SAMPLE_PNG_BASE64, 'base64'),
    });

    await page.getByRole('button', { name: /send invitation/i }).click();

    await expect(page).toHaveURL(/\/customer\/requests\/req-e2e-\d+$/);
    await expect(
      page.getByText(/under-sink drainage pipe is leaking into the lower kitchen cabinet/i),
    ).toBeVisible();
    await expect(page.getByText(/diagnostic-1\.png/i)).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
