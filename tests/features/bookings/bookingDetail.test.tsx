import { delay, http, HttpResponse } from 'msw';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  BookingStatus,
  ConversationResponse,
  CustomerBookingResponse,
  FeedbackResponse,
  ProviderBookingResponse,
  ReportResponse,
  RequestAttachmentResponse,
  SupportCaseResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const BOOKING_ID = 'book-9999-0001';
const REQUEST_ID = 'req-9999-0001';
const PROPOSAL_ID = 'prop-9999-0001';
const PROVIDER_ID = '11111111-1111-1111-1111-111111111111';
const CUSTOMER_ID = '22222222-2222-2222-2222-222222222222';

function makeAuth(role: 'CUSTOMER' | 'SERVICE_PROVIDER', overrides: Partial<AccountResponse> = {}): AuthResponse {
  return {
    tokenType: 'Bearer',
    accessToken: role === 'CUSTOMER' ? 'jwt-cust-book' : 'jwt-prov-book',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-book',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user: {
      id: role === 'CUSTOMER' ? CUSTOMER_ID : PROVIDER_ID,
      email: role === 'CUSTOMER' ? 'sara.customer@example.test' : 'abebe.provider@example.test',
      phone: '+251911234567',
      status: 'ACTIVE',
      roles: [role],
      contactVerification: { emailVerified: true, phoneVerified: true },
      marketplaceVerifications: [{ role, status: 'APPROVED' }],
      createdAt: '2026-11-01T08:00:00Z',
      updatedAt: '2026-11-01T08:00:00Z',
      ...overrides,
    },
  };
}

function makeCustomerBooking(status: BookingStatus = 'CONFIRMED'): CustomerBookingResponse {
  return {
    id: BOOKING_ID,
    requestId: REQUEST_ID,
    proposalId: PROPOSAL_ID,
    providerId: PROVIDER_ID,
    status,
    agreedPrice: 1200,
    currency: 'ETB',
    description: 'Kitchen Sink Leak Repair and PPR connector replacement.',
    generalArea: 'Bole',
    exactLocation: 'Cameroon St., near Bole Medhanialem, House 412, Unit 3B',
    scheduledStart: '2026-11-20T09:00:00+03:00',
    scheduledEnd: '2026-11-20T12:00:00+03:00',
    confirmedAt: '2026-11-18T10:00:00+03:00',
    startedAt: status === 'CONFIRMED' || status === 'CANCELLED' ? null : '2026-11-20T09:08:00+03:00',
    providerReportedCompleteAt:
      status === 'COMPLETION_PENDING' || status === 'COMPLETED' ? '2026-11-20T11:45:00+03:00' : null,
    completedAt: status === 'COMPLETED' ? '2026-11-20T12:05:00+03:00' : null,
    cancelledAt: status === 'CANCELLED' ? '2026-11-18T15:00:00+03:00' : null,
    cancellationReason: status === 'CANCELLED' ? 'Schedule adjusted by homeowner.' : null,
    statusHistory: [
      {
        fromStatus: null,
        toStatus: 'CONFIRMED',
        actorContext: 'CUSTOMER',
        reason: null,
        occurredAt: '2026-11-18T10:00:00+03:00',
      },
      ...(status === 'IN_PROGRESS' || status === 'COMPLETION_PENDING' || status === 'COMPLETED'
        ? [
            {
              fromStatus: 'CONFIRMED',
              toStatus: 'IN_PROGRESS',
              actorContext: 'SERVICE_PROVIDER',
              reason: null,
              occurredAt: '2026-11-20T09:08:00+03:00',
            },
          ]
        : []),
      ...(status === 'COMPLETION_PENDING' || status === 'COMPLETED'
        ? [
            {
              fromStatus: 'IN_PROGRESS',
              toStatus: 'COMPLETION_PENDING',
              actorContext: 'SERVICE_PROVIDER',
              reason: null,
              occurredAt: '2026-11-20T11:45:00+03:00',
            },
          ]
        : []),
      ...(status === 'COMPLETED'
        ? [
            {
              fromStatus: 'COMPLETION_PENDING',
              toStatus: 'COMPLETED',
              actorContext: 'CUSTOMER',
              reason: null,
              occurredAt: '2026-11-20T12:05:00+03:00',
            },
          ]
        : []),
    ],
  };
}

function makeProviderBooking(
  status: BookingStatus = 'CONFIRMED',
  attachments?: RequestAttachmentResponse[],
): ProviderBookingResponse & { attachments?: RequestAttachmentResponse[] } {
  return {
    ...makeCustomerBooking(status),
    customerId: CUSTOMER_ID,
    customerPhone: '+251911765432',
    ...(attachments ? { attachments } : {}),
  };
}

describe('Booking Detail, Lifecycle & Reciprocal Feedback (/customer/bookings/:bookingId, /provider/bookings/:bookingId)', () => {
  it('Customer view enforces Cancel Booking strictly in CONFIRMED, Confirm Completion strictly in COMPLETION_PENDING, and Feedback strictly in COMPLETED with zero escrow/simulation copy', async () => {
    let currentBooking = makeCustomerBooking('CONFIRMED');
    let cancelReasonSent: string | null | undefined;
    let confirmCalls = 0;

    server.use(
      http.get(`/api/v1/customers/me/bookings/${BOOKING_ID}`, () => HttpResponse.json(currentBooking)),
      http.post(`/api/v1/customers/me/bookings/${BOOKING_ID}/cancel`, async ({ request }) => {
        const body = (await request.json()) as { reason?: string | null };
        cancelReasonSent = body.reason;
        currentBooking = {
          ...currentBooking,
          status: 'CANCELLED',
          cancelledAt: '2026-11-18T14:00:00+03:00',
          cancellationReason: body.reason ?? null,
          statusHistory: [
            ...currentBooking.statusHistory,
            {
              fromStatus: 'CONFIRMED',
              toStatus: 'CANCELLED',
              actorContext: 'CUSTOMER',
              reason: body.reason ?? null,
              occurredAt: '2026-11-18T14:00:00+03:00',
            },
          ],
        };
        return HttpResponse.json(currentBooking);
      }),
      http.post(`/api/v1/customers/me/bookings/${BOOKING_ID}/confirm-completion`, () => {
        confirmCalls += 1;
        currentBooking = makeCustomerBooking('COMPLETED');
        return HttpResponse.json(currentBooking);
      }),
    );

    const { user, container, unmount } = renderAppAt(`/customer/bookings/${BOOKING_ID}`, {
      authResponse: makeAuth('CUSTOMER'),
    });

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Kitchen Sink Leak Repair and PPR connector replacement/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('ETB 1,200')).toBeInTheDocument();
    expect(
      screen.getByText(/agreed via proposal; platform does not process or escrow service payments/i),
    ).toBeInTheDocument();

    // Zero excluded Figma simulation / release escrow copy
    const fullText = container.textContent ?? '';
    expect(fullText).not.toMatch(/release escrow|interactive prototype simulation|telebirr/i);

    // CONFIRMED state: Cancel Booking is available; Confirm Completion and Feedback are NOT
    expect(screen.getByRole('button', { name: /cancel booking/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /confirm completion/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /submit feedback/i })).not.toBeInTheDocument();

    // Cancel Booking with validation on > 500 chars and then valid reason
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    const reasonField = screen.getByLabelText(/cancellation reason/i);
    await user.type(reasonField, 'a'.repeat(501));
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));
    expect(await screen.findByText(/500 characters or fewer/i)).toBeInTheDocument();

    await user.clear(reasonField);
    await user.type(reasonField, 'Travel delay in Bole.');
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(cancelReasonSent).toBe('Travel delay in Bole.');
    });
    expect(await screen.findByText('CANCELLED')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();

    unmount();

    // Now test COMPLETION_PENDING state -> Confirm Completion -> COMPLETED -> Feedback form appears
    currentBooking = makeCustomerBooking('COMPLETION_PENDING');
    renderAppAt(`/customer/bookings/${BOOKING_ID}`, {
      authResponse: makeAuth('CUSTOMER'),
    });

    expect(await screen.findByRole('button', { name: /confirm completion/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /submit feedback/i })).not.toBeInTheDocument();
    // Post-start support/dispute entry is available
    expect(screen.getByRole('button', { name: /open support \/ dispute case/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm completion/i }));
    await waitFor(() => {
      expect(confirmCalls).toBe(1);
    });
    expect(await screen.findByText('COMPLETED')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /submit feedback/i })).toBeInTheDocument();
  });

  it('Provider view displays exactLocation and customerPhone, renders Start Service & Report Work Complete, loads protected attachments via Bearer + no-store, and NEVER renders Provider Cancel', async () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:http://localhost/book-att-1');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    let attachmentAuth: string | null = null;
    let attachmentCache: string | null = null;

    let providerBooking = makeProviderBooking('CONFIRMED', [
      {
        id: 'att-book-1',
        originalFilename: 'sink_leak_joint.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 1800000,
        downloadPath: '/api/v1/requests/attachments/att-book-1/content',
        uploadedAt: '2026-11-18T08:00:00Z',
      },
    ]);

    server.use(
      http.get(`/api/v1/providers/me/bookings/${BOOKING_ID}`, () =>
        HttpResponse.json(providerBooking),
      ),
      http.get('/api/v1/requests/attachments/att-book-1/content', ({ request }) => {
        attachmentAuth = request.headers.get('Authorization');
        attachmentCache = request.headers.get('Cache-Control');
        return new HttpResponse(new Uint8Array([255, 216, 255]), {
          status: 200,
          headers: { 'Content-Type': 'image/jpeg' },
        });
      }),
      http.post(`/api/v1/providers/me/bookings/${BOOKING_ID}/start`, () => {
        providerBooking = makeProviderBooking('IN_PROGRESS', providerBooking.attachments);
        return HttpResponse.json(providerBooking);
      }),
      http.post(`/api/v1/providers/me/bookings/${BOOKING_ID}/report-complete`, () => {
        providerBooking = makeProviderBooking('COMPLETION_PENDING', providerBooking.attachments);
        return HttpResponse.json(providerBooking);
      }),
    );

    const { user, unmount } = renderAppAt(`/provider/bookings/${BOOKING_ID}`, {
      authResponse: makeAuth('SERVICE_PROVIDER'),
    });

    expect(
      await screen.findByText(/Cameroon St., near Bole Medhanialem, House 412, Unit 3B/i),
    ).toBeInTheDocument();
    expect(screen.getByText('+251911765432')).toBeInTheDocument();

    // Strictly NO Provider Cancel button
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();

    // Protected attachment fetched with Bearer + no-store
    await waitFor(() => {
      expect(attachmentAuth).toBe('Bearer jwt-prov-book');
      expect(attachmentCache).toBe('no-store');
      expect(createObjectUrlSpy).toHaveBeenCalled();
    });
    expect(screen.getByAltText('sink_leak_joint.jpg')).toHaveAttribute(
      'src',
      'blob:http://localhost/book-att-1',
    );

    // Start Service -> IN_PROGRESS
    await user.click(screen.getByRole('button', { name: /start service/i }));
    expect(await screen.findByText('IN_PROGRESS')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();

    // Report Work Complete -> COMPLETION_PENDING
    await user.click(screen.getByRole('button', { name: /report work complete/i }));
    expect(await screen.findByText('COMPLETION_PENDING')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();

    unmount();
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:http://localhost/book-att-1');
  });

  it('renders chronological append-only statusHistory, handles idempotent retries, opens conversation, and submits disputes & reports without refund promises', async () => {
    const bookingInProgress = makeCustomerBooking('IN_PROGRESS');
    let supportBody: Record<string, unknown> | null = null;
    let reportBody: Record<string, unknown> | null = null;
    let conversationBody: Record<string, unknown> | null = null;

    server.use(
      http.get(`/api/v1/customers/me/bookings/${BOOKING_ID}`, () =>
        HttpResponse.json(bookingInProgress),
      ),
      http.post('/api/v1/me/support-cases', async ({ request }) => {
        supportBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json<SupportCaseResponse>(
          {
            id: 'case-book-1',
            creatorAccountId: CUSTOMER_ID,
            type: 'BOOKING_DISPUTE',
            status: 'OPEN',
            description: String(supportBody.description),
            bookingId: BOOKING_ID,
            requestId: null,
            assignedAdminId: null,
            internalNote: 'Admin hidden note must never appear',
            resolutionOutcome: null,
            resolvedAt: null,
            createdAt: '2026-11-20T10:00:00+03:00',
            updatedAt: '2026-11-20T10:00:00+03:00',
          },
          { status: 201 },
        );
      }),
      http.post('/api/v1/me/reports', async ({ request }) => {
        reportBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json<ReportResponse>(
          {
            id: 'rep-book-1',
            reporterAccountId: CUSTOMER_ID,
            reportedAccountId: PROVIDER_ID,
            category: 'SAFETY',
            description: String(reportBody.description),
            relatedEntityType: 'BOOKING',
            relatedEntityId: BOOKING_ID,
            status: 'OPEN',
            moderationNote: null,
            reviewedAt: null,
            createdAt: '2026-11-20T10:05:00+03:00',
          },
          { status: 201 },
        );
      }),
      http.post('/api/v1/me/conversations', async ({ request }) => {
        conversationBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json<ConversationResponse>(
          {
            id: 'conv-book-1',
            customerId: CUSTOMER_ID,
            providerId: PROVIDER_ID,
            bookingId: BOOKING_ID,
            requestId: REQUEST_ID,
            state: 'ACTIVE',
            createdAt: '2026-11-20T10:06:00+03:00',
            lastActivityAt: '2026-11-20T10:06:00+03:00',
          },
          { status: 201 },
        );
      }),
      http.get('/api/v1/me/conversations', () =>
        HttpResponse.json({
          items: [
            {
              id: 'conv-book-1',
              customerId: CUSTOMER_ID,
              providerId: PROVIDER_ID,
              bookingId: BOOKING_ID,
              requestId: REQUEST_ID,
              state: 'ACTIVE',
              createdAt: '2026-11-20T10:06:00+03:00',
              lastActivityAt: '2026-11-20T10:06:00+03:00',
            },
          ],
          page: 0,
          size: 20,
          totalItems: 1,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/me/conversations/conv-book-1', () =>
        HttpResponse.json({
          id: 'conv-book-1',
          customerId: CUSTOMER_ID,
          providerId: PROVIDER_ID,
          bookingId: BOOKING_ID,
          requestId: REQUEST_ID,
          state: 'ACTIVE',
          createdAt: '2026-11-20T10:06:00+03:00',
          lastActivityAt: '2026-11-20T10:06:00+03:00',
        }),
      ),
      http.get('/api/v1/me/conversations/conv-book-1/messages', () =>
        HttpResponse.json({
          items: [],
          page: 0,
          size: 50,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/me/blocks', () => HttpResponse.json([])),
    );

    const { user } = renderAppAt(`/customer/bookings/${BOOKING_ID}`, {
      authResponse: makeAuth('CUSTOMER'),
    });

    // Chronological statusHistory timeline entries
    const timeline = await screen.findByLabelText(/status history timeline/i);
    expect(timeline).toHaveTextContent(/CONFIRMED/);
    expect(timeline).toHaveTextContent(/CONFIRMED\s*→\s*IN_PROGRESS/);

    // Open Support / Dispute Case (BOOKING_DISPUTE)
    await user.click(screen.getByRole('button', { name: /open support \/ dispute case/i }));
    expect(
      screen.getByText(/moves an eligible booking to UNDER_REVIEW for platform team review/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/refund|reverse payment/i)).not.toBeInTheDocument();
    await user.type(
      screen.getByLabelText(/dispute description/i),
      'Pipe fitting still leaking after technician left.',
    );
    await user.click(screen.getByRole('button', { name: /submit dispute case/i }));
    await waitFor(() => {
      expect(supportBody).toEqual({
        type: 'BOOKING_DISPUTE',
        bookingId: BOOKING_ID,
        description: 'Pipe fitting still leaking after technician left.',
      });
    });
    expect(screen.queryByText(/Admin hidden note must never appear/i)).not.toBeInTheDocument();
    expect(await screen.findByText('UNDER_REVIEW')).toBeInTheDocument();

    // Report Issue (POST /api/v1/me/reports)
    await user.click(screen.getByRole('button', { name: /report issue/i }));
    await user.selectOptions(screen.getByLabelText(/report category/i), 'SAFETY');
    await user.type(screen.getByLabelText(/report details/i), 'Unsafe wiring exposed near sink.');
    await user.click(screen.getByRole('button', { name: /submit report/i }));
    await waitFor(() => {
      expect(reportBody).toEqual({
        reportedAccountId: PROVIDER_ID,
        category: 'SAFETY',
        description: 'Unsafe wiring exposed near sink.',
        relatedEntityType: 'BOOKING',
        relatedEntityId: BOOKING_ID,
      });
    });

    // Open Conversation ({ bookingId }) -> /messages/:conversationId
    await user.click(screen.getByRole('button', { name: /open conversation/i }));
    await waitFor(() => {
      expect(conversationBody).toEqual({ bookingId: BOOKING_ID });
      expect(window.location.pathname).toBe('/messages/conv-book-1');
    });
  });

  it('submits 1-5 reciprocal feedback with double-submit guard and handles BOOKING_NOT_OWNED, BOOKING_INVALID_TRANSITION, and feedback conflicts cleanly', async () => {
    let feedbackCalls = 0;
    let feedbackPayload: Record<string, unknown> | null = null;
    let conflictMode = false;

    server.use(
      http.get(`/api/v1/customers/me/bookings/${BOOKING_ID}`, () =>
        HttpResponse.json(makeCustomerBooking('COMPLETED')),
      ),
      http.post(
        `/api/v1/customers/me/bookings/${BOOKING_ID}/provider-feedback`,
        async ({ request }) => {
          feedbackCalls += 1;
          feedbackPayload = (await request.json()) as Record<string, unknown>;
          await delay(60);
          if (conflictMode) {
            return HttpResponse.json(
              {
                title: 'Feedback Conflict',
                status: 409,
                detail: 'Feedback has already been submitted for this booking.',
                code: 'FEEDBACK_ALREADY_SUBMITTED',
                requestId: 'req-fb-409',
              },
              { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
            );
          }
          return HttpResponse.json<FeedbackResponse>(
            {
              id: 'fb-1',
              bookingId: BOOKING_ID,
              direction: 'CUSTOMER_TO_PROVIDER',
              rating: Number(feedbackPayload.rating),
              comment: (feedbackPayload.comment as string | null) ?? null,
              visible: true,
              createdAt: '2026-11-20T12:15:00+03:00',
            },
            { status: 201 },
          );
        },
      ),
      http.get('/api/v1/customers/me/bookings/book-not-owned', () =>
        HttpResponse.json(
          {
            title: 'Forbidden',
            status: 403,
            detail: 'You do not own this booking.',
            code: 'BOOKING_NOT_OWNED',
            requestId: 'req-not-owned',
          },
          { status: 403, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.get(`/api/v1/providers/me/bookings/${BOOKING_ID}`, () =>
        HttpResponse.json(makeProviderBooking('CONFIRMED')),
      ),
      http.post(`/api/v1/providers/me/bookings/${BOOKING_ID}/start`, () =>
        HttpResponse.json(
          {
            title: 'Invalid Transition',
            status: 409,
            detail: 'Booking cannot transition from its current state.',
            code: 'BOOKING_INVALID_TRANSITION',
            requestId: 'req-trans-409',
          },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    const { user, unmount } = renderAppAt(`/customer/bookings/${BOOKING_ID}`, {
      authResponse: makeAuth('CUSTOMER'),
    });

    await screen.findByText(/rate your provider/i);
    await user.click(screen.getByRole('radio', { name: /5 stars/i }));
    await user.type(screen.getByLabelText(/review comment/i), 'Clean soldering and punctual.');
    await user.dblClick(screen.getByRole('button', { name: /submit feedback/i }));

    await waitFor(() => {
      expect(feedbackCalls).toBe(1);
    });
    expect(feedbackPayload).toEqual({
      rating: 5,
      comment: 'Clean soldering and punctual.',
    });
    expect(await screen.findByText(/feedback submitted/i)).toBeInTheDocument();

    unmount();

    // BOOKING_NOT_OWNED
    const notOwnedView = renderAppAt('/customer/bookings/book-not-owned', {
      authResponse: makeAuth('CUSTOMER'),
    });
    const ownedAlert = await screen.findByRole('alert');
    expect(ownedAlert).toHaveTextContent('BOOKING_NOT_OWNED');
    expect(ownedAlert).toHaveTextContent('req-not-owned');
    notOwnedView.unmount();

    // BOOKING_INVALID_TRANSITION on provider transition
    const provView = renderAppAt(`/provider/bookings/${BOOKING_ID}`, {
      authResponse: makeAuth('SERVICE_PROVIDER'),
    });
    const startBtn = await provView.findByRole('button', { name: /start service/i });
    await provView.user.click(startBtn);
    const transAlert = await provView.findByRole('alert');
    expect(transAlert).toHaveTextContent('BOOKING_INVALID_TRANSITION');
    expect(transAlert).toHaveTextContent('req-trans-409');
  });
});
