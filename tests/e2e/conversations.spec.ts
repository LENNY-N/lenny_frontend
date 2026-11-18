import { expect, test } from '@playwright/test';
import { mockPublicApi, seedCustomerSession } from './fixtures/mockApi';

test.describe('Conversations & Messages (/messages, /messages/:conversationId)', () => {
  test('opens a conversation from a Booking, sends a message, blocks and unblocks user while preserving message history', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedCustomerSession(page);
    await mockPublicApi(page);

    await page.goto('/customer/bookings/book-e2e-0001');
    await page.getByRole('button', { name: /open conversation/i }).click();

    await expect(page).toHaveURL(/\/messages\/conv-e2e-0001$/);
    await expect(
      page.getByText('I will bring diagnostic testing gear for the breaker panel.'),
    ).toBeVisible();

    // Send message
    await page.getByLabel(/message composer/i).fill('Gate guard has been notified.');
    await page.getByRole('button', { name: /send message/i }).click();
    await expect(page.getByText('Gate guard has been notified.')).toBeVisible();

    // Block counterpart -> history stays visible & composer disables with non-cancellation notice
    await page.getByRole('button', { name: /block user/i }).click();
    await page.getByRole('button', { name: /confirm block/i }).click();

    await expect(page.getByText(/blocking does not cancel existing bookings/i)).toBeVisible();
    await expect(page.getByText('Gate guard has been notified.')).toBeVisible();
    await expect(page.getByLabel(/message composer/i)).toBeDisabled();

    // Unblock -> re-enables composer while keeping message history
    await page.getByRole('button', { name: /unblock user/i }).click();
    await expect(page.getByLabel(/message composer/i)).toBeEnabled();
    await expect(page.getByText('Gate guard has been notified.')).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
