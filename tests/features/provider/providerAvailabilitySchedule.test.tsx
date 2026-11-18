import { http, HttpResponse } from 'msw';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  PageResponse,
  ProviderAvailabilityRequest,
  ProviderAvailabilityResponse,
  ProviderBookingResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

function makeProviderAuth(): AuthResponse {
  const user: AccountResponse = {
    id: 'acc-prov-0001',
    email: 'abebe.provider@example.test',
    phone: '+251911234567',
    status: 'ACTIVE',
    roles: ['SERVICE_PROVIDER'],
    contactVerification: { emailVerified: true, phoneVerified: true },
    marketplaceVerifications: [{ role: 'SERVICE_PROVIDER', status: 'APPROVED' }],
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
  };
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-provider-availability',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-provider-availability',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user,
  };
}

const INITIAL_AVAILABILITY: ProviderAvailabilityResponse = {
  available: false,
  ranges: [
    { id: 'rng-mon', dayOfWeek: 'MONDAY', startTime: '08:00:00', endTime: '12:00:00' },
  ],
  updatedAt: '2026-11-18T08:00:00Z',
};

const CONFIRMED_BOOKINGS: PageResponse<ProviderBookingResponse> = {
  items: [
    {
      id: 'book-conf-1',
      requestId: 'req-conf-1',
      proposalId: 'prop-conf-1',
      providerId: 'acc-prov-0001',
      customerId: 'acc-cust-1',
      customerPhone: '+251911223344',
      status: 'CONFIRMED',
      agreedPrice: 2500,
      currency: 'ETB',
      description: 'Bathroom Pipe Installation',
      generalArea: 'Bole',
      exactLocation: 'Bole CMC, Sector 3',
      scheduledStart: '2026-11-23T10:00:00+03:00',
      scheduledEnd: '2026-11-23T13:00:00+03:00',
      confirmedAt: '2026-11-18T08:00:00Z',
      startedAt: null,
      providerReportedCompleteAt: null,
      completedAt: null,
      cancelledAt: null,
      cancellationReason: null,
      statusHistory: [],
    },
  ],
  page: 0,
  size: 20,
  totalItems: 1,
  totalPages: 1,
  hasNext: false,
};

describe('Provider Weekly Availability Manager (/provider/availability)', () => {
  it('detects inverted and overlapping intervals client-side and surfaces backend INVALID_AVAILABILITY_RANGE via ProblemAlert', async () => {
    let putCount = 0;

    server.use(
      http.get('/api/v1/providers/me/availability', () =>
        HttpResponse.json(INITIAL_AVAILABILITY),
      ),
      http.get('/api/v1/providers/me/bookings', () =>
        HttpResponse.json(CONFIRMED_BOOKINGS),
      ),
      http.put('/api/v1/providers/me/availability', () => {
        putCount += 1;
        return HttpResponse.json(
          {
            title: 'Invalid Availability Range',
            status: 400,
            detail: 'Availability intervals cannot overlap on the same weekday.',
            code: 'INVALID_AVAILABILITY_RANGE',
            requestId: 'req-avail-400',
          },
          { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
    );

    const { user } = renderAppAt('/provider/availability', {
      authResponse: makeProviderAuth(),
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: /weekly availability & schedule/i }),
    ).toBeInTheDocument();

    // Inverted range: set Monday Start 15:00 > End 12:00
    const startInput = screen.getByLabelText(/monday start 1/i);
    fireEvent.change(startInput, { target: { value: '15:00' } });
    await user.click(screen.getByRole('button', { name: /save availability/i }));

    expect(
      screen.getByText(/start time must be strictly before end time/i),
    ).toBeInTheDocument();
    expect(putCount).toBe(0);

    // Fix Monday 1 -> 08:00–12:00, then add overlapping Monday 2 -> 11:00–14:00
    fireEvent.change(startInput, { target: { value: '08:00' } });
    await user.click(screen.getByRole('button', { name: /\+ add interval/i }));
    const start2 = screen.getByLabelText(/monday start 2/i);
    fireEvent.change(start2, { target: { value: '11:00' } });
    await user.click(screen.getByRole('button', { name: /save availability/i }));

    expect(
      screen.getByText(/availability intervals must not overlap/i),
    ).toBeInTheDocument();
    expect(putCount).toBe(0);

    // Adjust to valid non-overlapping 13:00–17:00 and trigger backend INVALID_AVAILABILITY_RANGE
    fireEvent.change(start2, { target: { value: '13:00' } });
    const end2 = screen.getByLabelText(/monday end 2/i);
    fireEvent.change(end2, { target: { value: '17:00' } });
    await user.click(screen.getByRole('button', { name: /save availability/i }));

    expect(await screen.findByText(/INVALID_AVAILABILITY_RANGE/i)).toBeInTheDocument();
    expect(putCount).toBe(1);
  });

  it('toggles global available switch, submits valid HH:mm:ss intervals, renders read-only monthly projection, and preserves confirmed Bookings without cancellation controls', async () => {
    let savedPayload: ProviderAvailabilityRequest | null = null;

    server.use(
      http.get('/api/v1/providers/me/availability', () =>
        HttpResponse.json(INITIAL_AVAILABILITY),
      ),
      http.get('/api/v1/providers/me/bookings', () =>
        HttpResponse.json(CONFIRMED_BOOKINGS),
      ),
      http.put('/api/v1/providers/me/availability', async ({ request }) => {
        savedPayload = (await request.json()) as ProviderAvailabilityRequest;
        return HttpResponse.json({
          available: savedPayload.available,
          ranges: savedPayload.ranges.map((r, idx) => ({ ...r, id: `rng-saved-${idx}` })),
          updatedAt: '2026-11-18T10:00:00Z',
        });
      }),
    );

    const { user, container } = renderAppAt('/provider/availability', {
      authResponse: makeProviderAuth(),
    });

    await screen.findByRole('heading', { level: 1, name: /weekly availability & schedule/i });

    // Confirmed Bookings safeguard sidebar visible and never exposes provider cancellation
    expect(screen.getByText('Bathroom Pipe Installation')).toBeInTheDocument();
    expect(screen.getByText('ETB 2,500')).toBeInTheDocument();
    expect(
      screen.getByText(/weekly availability is a recurring addis ababa template; confirmed bookings remain binding/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /monthly schedule preview/i }),
    ).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(/escrow|telebirr|wallet|payout/i);

    // Toggle global available switch ON, add Wednesday, and save
    const masterSwitch = screen.getByRole('switch', { name: /available for new work/i });
    expect(masterSwitch).toHaveAttribute('aria-checked', 'false');
    await user.click(masterSwitch);
    expect(masterSwitch).toHaveAttribute('aria-checked', 'true');

    await user.click(screen.getByRole('button', { name: /wednesday/i }));
    await user.click(screen.getByRole('button', { name: /save availability/i }));

    await waitFor(() => {
      expect(savedPayload).toEqual({
        available: true,
        ranges: [
          { dayOfWeek: 'MONDAY', startTime: '08:00:00', endTime: '12:00:00' },
          { dayOfWeek: 'WEDNESDAY', startTime: '08:00:00', endTime: '17:00:00' },
        ],
      });
    });

    // Confirmed booking remains intact after availability save
    expect(screen.getByText('Bathroom Pipe Installation')).toBeInTheDocument();
    expect(await screen.findByText(/weekly availability saved/i)).toBeInTheDocument();
  });
});
