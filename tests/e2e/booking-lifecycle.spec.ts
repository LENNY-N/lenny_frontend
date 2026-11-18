import { expect, test } from '@playwright/test';
import type { ProviderBookingResponse } from '../../src/api/types';
import { mockPublicApi } from './fixtures/mockApi';

test.describe('Booking Detail, Lifecycle & Reciprocal Feedback (/provider/bookings/:id -> /customer/bookings/:id)', () => {
  test('walks through Provider start -> report-complete -> Customer confirm-completion -> reciprocal feedback submission', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const sharedBooking: ProviderBookingResponse = {
      id: 'book-lifecycle-1',
      requestId: 'req-lifecycle-1',
      proposalId: 'prop-lifecycle-1',
      providerId: '11111111-1111-1111-1111-111111111111',
      customerId: 'acc-e2e-0001',
      customerPhone: '+251911234567',
      status: 'CONFIRMED',
      agreedPrice: 1200,
      currency: 'ETB',
      description: 'Kitchen Sink Leak Repair and PPR connector replacement',
      generalArea: 'Bole',
      exactLocation: 'Cameroon St., near Bole Medhanialem, House 412, Unit 3B',
      scheduledStart: '2026-11-20T09:00:00+03:00',
      scheduledEnd: '2026-11-20T12:00:00+03:00',
      confirmedAt: '2026-11-18T08:00:00Z',
      startedAt: null,
      providerReportedCompleteAt: null,
      completedAt: null,
      cancelledAt: null,
      cancellationReason: null,
      statusHistory: [
        {
          fromStatus: null,
          toStatus: 'CONFIRMED',
          actorContext: 'CUSTOMER',
          reason: null,
          occurredAt: '2026-11-18T08:00:00Z',
        },
      ],
    };

    await mockPublicApi(page, {
      customerState: {
        bookings: [sharedBooking],
      },
      providerState: {
        bookings: [sharedBooking],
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

    // 1. Log in as Provider and transition CONFIRMED -> IN_PROGRESS -> COMPLETION_PENDING
    await page.goto('/auth/login');
    await page.getByLabel(/email address/i).fill('abebe.provider@example.test');
    await page.getByLabel(/password/i).fill('StrongPassword123!');
    await page.getByRole('button', { name: /log in to lenny/i }).click();

    await expect(page).toHaveURL(/\/provider$/);
    await page.getByRole('link', { name: /view booking/i }).first().click();
    await expect(page).toHaveURL(/\/provider\/bookings\/book-lifecycle-1$/);

    await expect(
      page.getByText('Cameroon St., near Bole Medhanialem, House 412, Unit 3B'),
    ).toBeVisible();
    await expect(page.getByText('+251911234567')).toBeVisible();
    await expect(page.getByRole('button', { name: /cancel booking/i })).toHaveCount(0);

    await page.getByRole('button', { name: /start service/i }).click();
    await expect(page.getByText('IN_PROGRESS', { exact: true }).first()).toBeVisible();

    await page.getByRole('button', { name: /report work complete/i }).click();
    await expect(page.getByText('COMPLETION_PENDING', { exact: true }).first()).toBeVisible();

    // 2. Sign out cleanly and log in as Customer
    await page.goto('/settings');
    await page.getByRole('button', { name: /log out/i }).click();
    await expect(page).toHaveURL(/\/auth\/login/);

    await page.getByLabel(/email address/i).fill('sara.customer@example.test');
    await page.getByLabel(/password/i).fill('StrongPassword123!');
    await page.getByRole('button', { name: /log in to lenny/i }).click();

    await expect(page).toHaveURL(/\/customer$/);
    await page.getByRole('link', { name: /view details/i }).first().click();
    await expect(page).toHaveURL(/\/customer\/bookings\/book-lifecycle-1$/);

    // 3. Customer confirms completion -> COMPLETED -> submits reciprocal 5-star feedback
    await page.getByRole('button', { name: /confirm completion/i }).click();
    await expect(page.getByText('COMPLETED', { exact: true }).first()).toBeVisible();

    await page.getByRole('radio', { name: /5 stars/i }).click();
    await page.getByLabel(/review comment/i).fill('Punctual, clean plumbing installation.');
    await page.getByRole('button', { name: /submit feedback/i }).click();
    await expect(page.getByText(/feedback submitted/i)).toBeVisible();

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/release escrow|interactive prototype simulation|telebirr/i);

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
