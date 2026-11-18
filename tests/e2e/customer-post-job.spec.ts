import { expect, test } from '@playwright/test';
import { E2E_CATEGORIES, mockPublicApi, seedCustomerSession } from './fixtures/mockApi';

test.describe('Post a Job, AI Category Suggestion & Posting Fee (/customer/requests/*)', () => {
  test('creates draft job with AI suggestion fallback, requests publication, initiates posting fee, and observes published OPEN state upon polled update', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    let webhookCalled = false;
    await page.route('**/api/v1/payment-webhooks/**', (route) => {
      webhookCalled = true;
      return route.abort();
    });

    await seedCustomerSession(page);
    await mockPublicApi(page, { aiSuggestionMode: 'unavailable' });

    await page.goto('/customer/requests/new');
    await expect(page.getByRole('heading', { level: 1, name: /post a job/i })).toBeVisible();

    // Test AI suggestion fallback when unavailable
    await page
      .getByLabel(/describe your problem for category suggestion/i)
      .fill('Kitchen sink trap is leaking water under the cabinet.');
    await page.getByRole('button', { name: /suggest category/i }).click();
    await expect(page.getByText(/AI_SUGGESTION_UNAVAILABLE/)).toBeVisible();

    // Fall back cleanly to manual category selection
    await page.getByLabel(/^service category/i).selectOption(E2E_CATEGORIES[0]!.id);
    await page
      .getByLabel(/scope of work \/ description/i)
      .fill('Kitchen sink trap is leaking water under the cabinet and needs PVC seal replacement.');
    await page.getByLabel(/preferred date/i).fill('2026-11-27');
    await page.getByLabel(/minimum budget/i).fill('600');
    await page.getByLabel(/maximum budget/i).fill('1100');
    await page.getByLabel(/service area \/ sub-city/i).selectOption('Bole');
    await page
      .getByLabel(/exact street address \/ landmark/i)
      .fill('Cameroon St., near Bole Medhanialem, House 412');

    await page.getByRole('button', { name: /continue to posting fee/i }).click();

    await expect(page).toHaveURL(/\/customer\/requests\/req-e2e-\d+\/posting-fee$/);
    await expect(page.getByText('ETB 100').first()).toBeVisible();

    await page.getByRole('button', { name: /pay posting fee/i }).click();
    await expect(page.getByText(/complete the etb 100/i).first()).toBeVisible();

    // Polling moves state automatically to published OPEN confirmation
    await expect(page.getByText(/job published/i).first()).toBeVisible({ timeout: 8000 });
    expect(webhookCalled).toBe(false);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
