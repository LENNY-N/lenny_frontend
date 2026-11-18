import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  ProviderAvailabilityRequest,
  ProviderAvailabilityResponse,
  ProviderOnboardingStatusResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

function makeProviderAuth(overrides: Partial<AccountResponse> = {}): AuthResponse {
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-provider-avail',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-provider-avail',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user: {
      id: 'acc-prov-0001',
      email: 'abebe@example.test',
      phone: '+251911234567',
      status: 'ACTIVE',
      roles: ['SERVICE_PROVIDER'],
      contactVerification: { emailVerified: true, phoneVerified: true },
      marketplaceVerifications: [{ role: 'SERVICE_PROVIDER', status: 'PENDING' }],
      createdAt: '2026-11-01T08:00:00Z',
      updatedAt: '2026-11-01T08:00:00Z',
      ...overrides,
    },
  };
}

function makeOnboarding(
  overrides: Partial<ProviderOnboardingStatusResponse> = {},
): ProviderOnboardingStatusResponse {
  return {
    accountStatus: 'ACTIVE',
    role: 'SERVICE_PROVIDER',
    setupStatus: 'COMPLETE',
    setupComplete: true,
    verificationStatus: 'PENDING',
    verificationSubmittedAt: '2026-11-18T09:15:00Z',
    marketplaceEligible: false,
    contactVerification: { emailVerified: true, phoneVerified: true },
    requirements: {
      fullNameProvided: true,
      professionalProfileProvided: true,
      requiredContactVerified: true,
    },
    ...overrides,
  };
}

describe('Provider Availability Setup — Onboarding Step 3 (/provider/onboarding/availability)', () => {
  it('applies a quick shift preset to populate non-overlapping HH:mm:ss intervals, omits blackout calendar & surge callout UI, saves availability, and navigates to /onboarding/complete', async () => {
    let savedPayload: ProviderAvailabilityRequest | null = null;

    server.use(
      http.get('/api/v1/providers/me/onboarding', () => HttpResponse.json(makeOnboarding())),
      http.get('/api/v1/providers/me/availability', () =>
        HttpResponse.json<ProviderAvailabilityResponse>({
          available: false,
          ranges: [],
          updatedAt: null,
        }),
      ),
      http.put('/api/v1/providers/me/availability', async ({ request }) => {
        savedPayload = (await request.json()) as ProviderAvailabilityRequest;
        return HttpResponse.json<ProviderAvailabilityResponse>({
          available: savedPayload.available,
          ranges: savedPayload.ranges.map((r, i) => ({ ...r, id: `rng-${i}` })),
          updatedAt: '2026-11-18T09:30:00Z',
        });
      }),
      http.get('/api/v1/providers/me/verification', () =>
        HttpResponse.json({
          id: 'ver-prov-1',
          subjectType: 'PROVIDER',
          subjectUserId: 'acc-prov-0001',
          status: 'PENDING',
          submittedAt: '2026-11-18T09:15:00Z',
          reviewedAt: null,
          reviewerAdminId: null,
          decisionReason: null,
          decisions: [],
          submissions: [],
          createdAt: '2026-11-01T08:00:00Z',
          updatedAt: '2026-11-18T09:15:00Z',
        }),
      ),
    );

    const { user, container } = renderAppAt('/provider/onboarding/availability', {
      authResponse: makeProviderAuth(),
    });

    await screen.findByRole('heading', { name: /set your initial availability/i });

    // Figma-to-Backend Reconciliation: strictly omit blackout dates & surge callouts
    const text = container.textContent ?? '';
    expect(text).not.toMatch(/planned days off/i);
    expect(text).not.toMatch(/surge rate/i);
    expect(text).not.toMatch(/1\.5x/i);

    // Apply Standard Shift preset (08:00:00 - 17:00:00 across Mon-Fri by default)
    await user.click(screen.getByRole('button', { name: /standard shift/i }));

    expect(screen.getByText(/^5 days active$/i)).toBeInTheDocument();
    expect(screen.getByText(/45(\.0)? hrs/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /save & complete setup/i }));

    await waitFor(() => {
      expect(savedPayload).toEqual({
        available: true,
        ranges: [
          { dayOfWeek: 'MONDAY', startTime: '08:00:00', endTime: '17:00:00' },
          { dayOfWeek: 'TUESDAY', startTime: '08:00:00', endTime: '17:00:00' },
          { dayOfWeek: 'WEDNESDAY', startTime: '08:00:00', endTime: '17:00:00' },
          { dayOfWeek: 'THURSDAY', startTime: '08:00:00', endTime: '17:00:00' },
          { dayOfWeek: 'FRIDAY', startTime: '08:00:00', endTime: '17:00:00' },
        ],
      });
      expect(window.location.pathname).toBe('/onboarding/complete');
    });
  });

  it('handles INVALID_AVAILABILITY_RANGE via ProblemAlert without navigating away and supports Set Availability Later bypass', async () => {
    server.use(
      http.get('/api/v1/providers/me/onboarding', () => HttpResponse.json(makeOnboarding())),
      http.get('/api/v1/providers/me/availability', () =>
        HttpResponse.json<ProviderAvailabilityResponse>({
          available: true,
          ranges: [
            { id: 'r1', dayOfWeek: 'MONDAY', startTime: '09:00:00', endTime: '17:00:00' },
          ],
          updatedAt: '2026-11-18T09:00:00Z',
        }),
      ),
      http.put('/api/v1/providers/me/availability', () =>
        HttpResponse.json(
          {
            title: 'Invalid Availability Range',
            status: 400,
            detail: 'Time intervals on Monday overlap.',
            code: 'INVALID_AVAILABILITY_RANGE',
            requestId: 'req-avail-400',
          },
          { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    const { user } = renderAppAt('/provider/onboarding/availability', {
      authResponse: makeProviderAuth(),
    });

    await screen.findByRole('heading', { name: /set your initial availability/i });

    await user.click(screen.getByRole('button', { name: /save & complete setup/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('INVALID_AVAILABILITY_RANGE');
    expect(alert).toHaveTextContent('req-avail-400');
    expect(window.location.pathname).toBe('/provider/onboarding/availability');

    expect(
      screen.getByRole('link', { name: /set availability later/i }),
    ).toHaveAttribute('href', '/onboarding/complete');
  });
});
