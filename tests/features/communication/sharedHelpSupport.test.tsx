import { http, HttpResponse } from 'msw';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  PageResponse,
  ReportResponse,
  SupportCaseResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const CUSTOMER_ID = '22222222-2222-2222-2222-222222222222';
const PROVIDER_ID = '11111111-1111-1111-1111-111111111111';

function makeAuth(): AuthResponse {
  const user: AccountResponse = {
    id: CUSTOMER_ID,
    email: 'sara@example.test',
    phone: '+251911234567',
    status: 'ACTIVE',
    roles: ['CUSTOMER'],
    contactVerification: { emailVerified: true, phoneVerified: true },
    marketplaceVerifications: [{ role: 'CUSTOMER', status: 'APPROVED' }],
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
  };
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-sup-1',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-sup-1',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user,
  };
}

describe('Help, Support & Dispute Cases (/support)', () => {
  it('renders public FAQ search & category filters when unauthenticated WITHOUT calling /me/support-cases or /me/reports and strips escrow/payout language', async () => {
    let supportCasesCalled = false;
    let reportsCalled = false;

    server.use(
      http.get('/api/v1/me/support-cases', () => {
        supportCasesCalled = true;
        return HttpResponse.json({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        });
      }),
      http.get('/api/v1/me/reports', () => {
        reportsCalled = true;
        return HttpResponse.json({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        });
      }),
    );

    const { user, container } = renderAppAt('/support');

    expect(
      await screen.findByRole('heading', { level: 1, name: /help & support/i }),
    ).toBeInTheDocument();
    expect(supportCasesCalled).toBe(false);
    expect(reportsCalled).toBe(false);

    // Strip escrow & payout misinformation
    expect(container.textContent ?? '').not.toMatch(
      /escrow hold|fee schedule & payouts|telebirr merchant|8242/i,
    );

    // Search FAQ & filter by category pill
    await user.type(screen.getByPlaceholderText(/search for help/i), 'posting fee');
    expect(screen.getByText(/how much does the job posting fee cost/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^posting fee$/i }));
    await user.click(
      screen.getByRole('button', { name: /how much does the job posting fee cost/i }),
    );
    expect(screen.getByText(/ETB 100/i)).toBeInTheDocument();

    // Prompts login for support cases when unauthenticated
    expect(screen.getByRole('link', { name: /log in to view cases/i })).toHaveAttribute(
      'href',
      '/auth/login?next=%2Fsupport',
    );
  });

  it('allows authenticated participants to submit SUPPORT & BOOKING_DISPUTE cases, inspect detail drawer without internalNote, submit reports, and handle ProblemDetail errors', async () => {
    const cases: SupportCaseResponse[] = [
      {
        id: 'case-1042',
        creatorAccountId: CUSTOMER_ID,
        type: 'BOOKING_DISPUTE',
        status: 'IN_REVIEW',
        description: 'Valve leak persisted after repair.',
        bookingId: 'book-1042',
        requestId: null,
        assignedAdminId: 'admin-1',
        internalNote: 'SECRET_ADMIN_INTERNAL_NOTE',
        resolutionOutcome: null,
        resolvedAt: null,
        createdAt: '2026-11-17T08:00:00+03:00',
        updatedAt: '2026-11-18T08:00:00+03:00',
      },
    ];
    const reports: ReportResponse[] = [
      {
        id: 'rep-201',
        reporterAccountId: CUSTOMER_ID,
        reportedAccountId: PROVIDER_ID,
        category: 'SPAM',
        description: 'Soliciting outside platform.',
        relatedEntityType: 'CONVERSATION',
        relatedEntityId: 'conv-1',
        status: 'OPEN',
        moderationNote: null,
        reviewedAt: null,
        createdAt: '2026-11-17T10:00:00+03:00',
      },
    ];

    let createdCasePayload: Record<string, unknown> | null = null;
    let createdReportPayload: Record<string, unknown> | null = null;
    let failSupportSubmit = false;

    server.use(
      http.get('/api/v1/me/support-cases', () =>
        HttpResponse.json<PageResponse<SupportCaseResponse>>({
          items: cases,
          page: 0,
          size: 20,
          totalItems: cases.length,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/me/support-cases/case-1042', () => HttpResponse.json(cases[0])),
      http.post('/api/v1/me/support-cases', async ({ request }) => {
        if (failSupportSubmit) {
          return HttpResponse.json(
            {
              title: 'Forbidden',
              status: 403,
              detail: 'Booking does not belong to your account.',
              code: 'BOOKING_NOT_OWNED',
              requestId: 'req-sup-403',
            },
            { status: 403, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        createdCasePayload = (await request.json()) as Record<string, unknown>;
        const newCase: SupportCaseResponse = {
          id: 'case-1043',
          creatorAccountId: CUSTOMER_ID,
          type: createdCasePayload.type as SupportCaseResponse['type'],
          status: 'OPEN',
          description: String(createdCasePayload.description),
          bookingId: (createdCasePayload.bookingId as string | null) ?? null,
          requestId: (createdCasePayload.requestId as string | null) ?? null,
          assignedAdminId: null,
          internalNote: null,
          resolutionOutcome: null,
          resolvedAt: null,
          createdAt: '2026-11-18T10:00:00+03:00',
          updatedAt: '2026-11-18T10:00:00+03:00',
        };
        cases.unshift(newCase);
        return HttpResponse.json(newCase, { status: 201 });
      }),
      http.get('/api/v1/me/reports', () =>
        HttpResponse.json<PageResponse<ReportResponse>>({
          items: reports,
          page: 0,
          size: 20,
          totalItems: reports.length,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.post('/api/v1/me/reports', async ({ request }) => {
        createdReportPayload = (await request.json()) as Record<string, unknown>;
        const newReport: ReportResponse = {
          id: 'rep-202',
          reporterAccountId: CUSTOMER_ID,
          reportedAccountId: String(createdReportPayload.reportedAccountId),
          category: createdReportPayload.category as ReportResponse['category'],
          description: String(createdReportPayload.description),
          relatedEntityType:
            (createdReportPayload.relatedEntityType as ReportResponse['relatedEntityType']) ?? null,
          relatedEntityId: (createdReportPayload.relatedEntityId as string | null) ?? null,
          status: 'OPEN',
          moderationNote: null,
          reviewedAt: null,
          createdAt: '2026-11-18T10:05:00+03:00',
        };
        reports.unshift(newReport);
        return HttpResponse.json(newReport, { status: 201 });
      }),
    );

    const { user, container } = renderAppAt('/support', {
      authResponse: makeAuth(),
    });

    expect(await screen.findByText('Valve leak persisted after repair.')).toBeInTheDocument();
    expect(screen.getByText('Soliciting outside platform.')).toBeInTheDocument();

    // Open case detail drawer -> fetches GET /api/v1/me/support-cases/case-1042 and never renders internalNote
    await user.click(screen.getByRole('button', { name: /view details/i }));
    const drawer = await screen.findByRole('dialog');
    expect(drawer).toHaveTextContent('case-1042');
    expect(container.textContent ?? '').not.toContain('SECRET_ADMIN_INTERNAL_NOTE');
    await user.click(screen.getByRole('button', { name: /close details/i }));

    // BOOKING_DISPUTE validates required bookingId and displays UNDER_REVIEW non-refund disclosure
    await user.selectOptions(screen.getByLabelText(/case type/i), 'BOOKING_DISPUTE');
    expect(
      screen.getByText(/moves an eligible booking to UNDER_REVIEW/i),
    ).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(/refund guarantee|reverse payment/i);

    await user.type(
      screen.getByLabelText(/case description/i),
      'Booking dispute without ID should warn.',
    );
    await user.click(screen.getByRole('button', { name: /submit support request/i }));
    expect(await screen.findByText(/booking id is required for a booking dispute/i)).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/booking id/i),
      '33333333-3333-3333-3333-333333333333',
    );
    await user.click(screen.getByRole('button', { name: /submit support request/i }));
    await waitFor(() => {
      expect(createdCasePayload).toEqual({
        type: 'BOOKING_DISPUTE',
        bookingId: '33333333-3333-3333-3333-333333333333',
        description: 'Booking dispute without ID should warn.',
      });
    });

    // Submit Moderation Report
    await user.click(screen.getByRole('tab', { name: /submit report/i }));
    await user.type(screen.getByLabelText(/reported account id/i), PROVIDER_ID);
    await user.selectOptions(screen.getByLabelText(/report category/i), 'FRAUD');
    await user.type(screen.getByLabelText(/report description/i), 'Requested cash outside agreement.');
    await user.click(screen.getByRole('button', { name: /submit moderation report/i }));
    await waitFor(() => {
      expect(createdReportPayload).toEqual({
        reportedAccountId: PROVIDER_ID,
        category: 'FRAUD',
        description: 'Requested cash outside agreement.',
      });
    });

    // ProblemDetail handling
    failSupportSubmit = true;
    await user.click(screen.getByRole('tab', { name: /support \/ dispute/i }));
    await user.selectOptions(screen.getByLabelText(/case type/i), 'SUPPORT');
    await user.type(screen.getByLabelText(/case description/i), 'Need receipt verification.');
    await user.click(screen.getByRole('button', { name: /submit support request/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('BOOKING_NOT_OWNED');
    expect(alert).toHaveTextContent('req-sup-403');
  });
});
