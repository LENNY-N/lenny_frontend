import { http, HttpResponse } from 'msw';
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  NotificationResponse,
  PageResponse,
  PreferencesResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

function makeAuth(role: 'CUSTOMER' | 'SERVICE_PROVIDER' | 'ADMIN' = 'CUSTOMER'): AuthResponse {
  const user: AccountResponse = {
    id: 'acc-notif-1',
    email: `${role.toLowerCase()}@example.test`,
    phone: '+251911234567',
    status: 'ACTIVE',
    roles: [role],
    contactVerification: { emailVerified: true, phoneVerified: true },
    marketplaceVerifications: [{ role, status: 'APPROVED' }],
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
  };
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-notif-1',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-notif-1',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user,
  };
}

const SAMPLE_PREFS: PreferencesResponse = {
  preferredLanguage: 'EN',
  marketplaceNotificationsEnabled: true,
  communicationNotificationsEnabled: true,
  supportNotificationsEnabled: true,
  updatedAt: '2026-11-18T08:00:00Z',
};

describe('Shared Notifications & Preferences (/notifications)', () => {
  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
  });

  it('toggles unreadOnly=true query filter, marks individual & all notifications read updating header badge, strips escrow/GPS copy, and resolves authoritative entity links', async () => {
    let items: NotificationResponse[] = [
      {
        id: 'notif-1',
        type: 'PROPOSAL_RECEIVED',
        title: 'New Proposal Received',
        message: 'A skilled provider submitted a quote for Living Room Painting.',
        relatedEntityType: 'REQUEST',
        relatedEntityId: 'req-701',
        createdAt: '2026-11-18T09:10:00+03:00',
        readAt: null,
      },
      {
        id: 'notif-2',
        type: 'BOOKING_CONFIRMED',
        title: 'Booking Confirmed',
        message: 'Bathroom Pipe Installation has been confirmed for Oct 22.',
        relatedEntityType: 'BOOKING',
        relatedEntityId: 'book-702',
        createdAt: '2026-11-18T08:30:00+03:00',
        readAt: null,
      },
      {
        id: 'notif-3',
        type: 'SUPPORT_CASE_UPDATED',
        title: 'Support Case Updated',
        message: 'Support case #SUP-1042 status moved to IN_REVIEW.',
        relatedEntityType: 'SUPPORT_CASE',
        relatedEntityId: 'case-703',
        createdAt: '2026-11-17T11:00:00+03:00',
        readAt: '2026-11-17T12:00:00+03:00',
      },
    ];

    const seenQueries: string[] = [];
    let prefsState = { ...SAMPLE_PREFS };
    let putPrefsBody: Record<string, unknown> | null = null;

    server.use(
      http.get('/api/v1/me/notifications', ({ request }) => {
        const url = new URL(request.url);
        const unreadOnly = url.searchParams.get('unreadOnly') === 'true';
        seenQueries.push(url.search);
        const filtered = unreadOnly ? items.filter((n) => n.readAt === null) : items;
        return HttpResponse.json<PageResponse<NotificationResponse>>({
          items: filtered,
          page: 0,
          size: 20,
          totalItems: filtered.length,
          totalPages: filtered.length > 0 ? 1 : 0,
          hasNext: false,
        });
      }),
      http.post('/api/v1/me/notifications/notif-1/read', () => {
        items = items.map((n) =>
          n.id === 'notif-1' ? { ...n, readAt: '2026-11-18T09:20:00+03:00' } : n,
        );
        return HttpResponse.json(items[0]);
      }),
      http.post('/api/v1/me/notifications/read-all', () => {
        items = items.map((n) => ({
          ...n,
          readAt: n.readAt ?? '2026-11-18T09:25:00+03:00',
        }));
        return HttpResponse.json({ markedReadCount: 1 });
      }),
      http.get('/api/v1/me/preferences', () => HttpResponse.json(prefsState)),
      http.put('/api/v1/me/preferences', async ({ request }) => {
        putPrefsBody = (await request.json()) as Record<string, unknown>;
        prefsState = {
          ...(putPrefsBody as unknown as PreferencesResponse),
          updatedAt: '2026-11-18T09:30:00+03:00',
        };
        return HttpResponse.json(prefsState);
      }),
    );

    const { user, container } = renderAppAt('/notifications', {
      authResponse: makeAuth('CUSTOMER'),
    });

    expect(await screen.findByText('New Proposal Received')).toBeInTheDocument();
    expect(screen.getByText('Support Case Updated')).toBeInTheDocument();

    // Never render Figma mock escrow or GPS stamp copy
    expect(container.textContent ?? '').not.toMatch(/release escrow|gps stamp|telebirr/i);

    // Authoritative links derived from relatedEntityType + relatedEntityId
    expect(screen.getByRole('link', { name: /view request/i })).toHaveAttribute(
      'href',
      '/customer/requests/req-701',
    );
    expect(screen.getByRole('link', { name: /view booking/i })).toHaveAttribute(
      'href',
      '/customer/bookings/book-702',
    );
    expect(screen.getByRole('link', { name: /view support case/i })).toHaveAttribute(
      'href',
      '/support?caseId=case-703',
    );

    // Toggle Unread Only -> triggers unreadOnly=true query
    await user.click(screen.getByRole('tab', { name: /unread only/i }));
    await waitFor(() => {
      expect(seenQueries.some((q) => q.includes('unreadOnly=true'))).toBe(true);
    });
    expect(screen.queryByText('Support Case Updated')).not.toBeInTheDocument();

    // Mark single notification read
    await user.click(screen.getAllByRole('button', { name: /mark read/i })[0]!);
    await waitFor(() => {
      expect(screen.queryByText('New Proposal Received')).not.toBeInTheDocument();
    });

    // Mark all read
    await user.click(screen.getByRole('button', { name: /mark all as read/i }));
    await waitFor(() => {
      expect(screen.getByText(/0 unread/i)).toBeInTheDocument();
    });

    // Toggle preference switch via PUT /api/v1/me/preferences
    const commSwitch = screen.getByRole('switch', { name: /communication alerts/i });
    await user.click(commSwitch);
    await waitFor(() => {
      expect(putPrefsBody).toEqual({
        preferredLanguage: 'EN',
        marketplaceNotificationsEnabled: true,
        communicationNotificationsEnabled: false,
        supportNotificationsEnabled: true,
      });
    });
  });

  it('renders AdminShell for ADMIN role and pauses ParticipantShell notification polling on hidden tab or 401', async () => {
    let pollCalls = 0;
    let return401 = false;

    server.use(
      http.get('/api/v1/me/notifications', () => {
        pollCalls += 1;
        if (return401) {
          return HttpResponse.json(
            { title: 'Unauthorized', status: 401, code: 'security.authentication_required' },
            { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return HttpResponse.json<PageResponse<NotificationResponse>>({
          items: [],
          page: 0,
          size: 20,
          totalItems: 2,
          totalPages: 1,
          hasNext: false,
        });
      }),
      http.get('/api/v1/me/preferences', () => HttpResponse.json(SAMPLE_PREFS)),
      http.post('/api/v1/auth/refresh', () =>
        HttpResponse.json(
          { title: 'Invalid refresh', status: 401, code: 'identity.invalid_refresh_token' },
          { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    // ADMIN renders AdminShell sidebar
    const adminView = renderAppAt('/notifications', {
      authResponse: makeAuth('ADMIN'),
    });
    expect(
      await adminView.findByRole('complementary', { name: /admin console navigation/i }),
    ).toBeInTheDocument();
    adminView.unmount();

    // ParticipantShell polling respects visibility & 401
    vi.useFakeTimers();
    pollCalls = 0;
    renderAppAt('/notifications', { authResponse: makeAuth('SERVICE_PROVIDER') });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    const baselineCalls = pollCalls;

    // Hidden visibility prevents interval poll
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'hidden',
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(31_000);
    });
    expect(pollCalls).toBe(baselineCalls);

    // Visible visibility resumes interval poll, then 401 pauses future polls
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    return401 = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(31_000);
    });
    const after401Calls = pollCalls;
    expect(after401Calls).toBeGreaterThan(baselineCalls);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(65_000);
    });
    expect(pollCalls).toBe(after401Calls);
  });
});
