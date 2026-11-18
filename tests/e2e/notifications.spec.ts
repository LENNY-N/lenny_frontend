import { expect, test } from '@playwright/test';
import { mockPublicApi, seedCustomerSession } from './fixtures/mockApi';

test.describe('Shared Notifications & Preferences (/notifications)', () => {
  test('views unread notifications, marks one read, toggles preferences, and clicks through to linked Booking', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await seedCustomerSession(page);
    await mockPublicApi(page, {
      customerState: {
        notifications: [
          {
            id: 'notif-e2e-unread-1',
            type: 'BOOKING_CONFIRMED',
            title: 'Booking confirmed',
            message: 'Electrical panel inspection is confirmed for Nov 21.',
            relatedEntityType: 'BOOKING',
            relatedEntityId: 'book-e2e-0001',
            createdAt: '2026-11-18T08:00:00Z',
            readAt: null,
          },
          {
            id: 'notif-e2e-unread-2',
            type: 'PROPOSAL_RECEIVED',
            title: 'Proposal received',
            message: 'A specialist sent a quote for your plumbing request.',
            relatedEntityType: 'REQUEST',
            relatedEntityId: 'req-e2e-0001',
            createdAt: '2026-11-18T07:30:00Z',
            readAt: null,
          },
        ],
      },
    });

    await page.goto('/notifications');
    await expect(page.getByRole('heading', { level: 1, name: /notifications/i })).toBeVisible();

    // Filter Unread Only
    await page.getByRole('tab', { name: /unread only/i }).click();
    await expect(page.getByText('Booking confirmed')).toBeVisible();

    // Mark second notification read
    await page.getByRole('button', { name: /mark read/i }).nth(1).click();
    await expect(page.getByText('Proposal received')).toHaveCount(0);

    // Toggle notification preference switch
    const commSwitch = page.getByRole('switch', { name: /communication alerts/i });
    await commSwitch.click();
    await expect(commSwitch).toHaveAttribute('aria-checked', 'false');

    // Click through to linked Booking
    await page.getByRole('link', { name: /view booking/i }).first().click();
    await expect(page).toHaveURL(/\/customer\/bookings\/book-e2e-0001$/);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
