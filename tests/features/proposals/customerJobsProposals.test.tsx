import { delay, http, HttpResponse } from 'msw';
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  CategoryResponse,
  ConversationResponse,
  CustomerBookingResponse,
  CustomerProposalResponse,
  CustomerServiceRequestResponse,
  PageResponse,
  ProposalResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const CAT_PAINTING_ID = 'cat-6666-6666-6666-666666666666';
const REQUEST_ID = 'req-open-901';
const PROVIDER_ID = '11111111-1111-1111-1111-111111111111';
const PROPOSAL_ID = 'prop-pending-901';

function makeCustomerAuth(overrides: Partial<AccountResponse> = {}): AuthResponse {
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-customer-jobs',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-customer-jobs',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user: {
      id: 'acc-cust-0001',
      email: 'abebe.customer@example.test',
      phone: '+251911234567',
      status: 'ACTIVE',
      roles: ['CUSTOMER'],
      contactVerification: { emailVerified: true, phoneVerified: true },
      marketplaceVerifications: [{ role: 'CUSTOMER', status: 'APPROVED' }],
      createdAt: '2026-11-01T08:00:00Z',
      updatedAt: '2026-11-01T08:00:00Z',
      ...overrides,
    },
  };
}

const CATEGORIES: CategoryResponse[] = [
  {
    id: CAT_PAINTING_ID,
    name: { en: 'Painting', am: 'የቀለም ስራ' },
    description: 'Interior & exterior painting',
    parentId: null,
    active: true,
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
];

const SAMPLE_REQUEST: CustomerServiceRequestResponse = {
  id: REQUEST_ID,
  type: 'JOB_POSTING',
  status: 'OPEN',
  categoryId: CAT_PAINTING_ID,
  providerId: null,
  invitationStatus: null,
  description: 'Living room painting and baseboard touch-up in Kazanchis.',
  generalArea: 'Kirkos',
  exactLocation: 'Kazanchis Street, Building 14, Apt 3A',
  preferredDate: '2026-11-28',
  preferredStartTime: '09:00',
  preferredEndTime: '17:00',
  budgetMin: 2500,
  budgetMax: 3500,
  urgency: 'FLEXIBLE',
  specialInstructions: 'Bring drop cloths for oak flooring.',
  postingFeeRequired: true,
  published: true,
  attachments: [
    {
      id: 'att-wall-1',
      originalFilename: 'living_room_wall.png',
      contentType: 'image/png',
      sizeBytes: 1200,
      downloadPath: '/api/v1/requests/attachments/att-wall-1/content',
      uploadedAt: '2026-11-18T08:00:00Z',
    },
  ],
  cancelledAt: null,
  createdAt: '2026-11-18T08:00:00Z',
  updatedAt: '2026-11-18T08:00:00Z',
};

const SAMPLE_PROPOSALS: CustomerProposalResponse[] = [
  {
    proposal: {
      id: PROPOSAL_ID,
      requestId: REQUEST_ID,
      providerId: PROVIDER_ID,
      status: 'PENDING',
      proposedPrice: 2800,
      expectedTimeline: '2 Days',
      providerMessage: 'I can start this Thursday with premium primer and wall prep.',
      conditions: 'Paint supplies provided by homeowner.',
      rejectedAt: null,
      withdrawnAt: null,
      createdAt: '2026-11-18T08:30:00Z',
      updatedAt: '2026-11-18T08:30:00Z',
    },
    provider: {
      providerId: PROVIDER_ID,
      experienceYears: 6,
      pricingSummary: 'ETB 1,400 / day',
      professionalDescription: 'Residential interior painter serving Kirkos and Bole.',
      profilePhotoAvailable: false,
      serviceArea: 'Bole',
      skills: ['Interior Painting', 'Baseboard Prep'],
    },
  },
];

describe('Customer My Jobs & Proposal Review (/customer/jobs, /customer/requests/:requestId)', () => {
  it('renders KPI cards and segmented tabs on /customer/jobs using PageResponse.items, retains COMPLETED and CANCELLED rows in History, and omits excluded escrow UI', async () => {
    const requestsPage: PageResponse<CustomerServiceRequestResponse> = {
      items: [
        SAMPLE_REQUEST,
        {
          ...SAMPLE_REQUEST,
          id: 'req-draft-902',
          status: 'DRAFT',
          description: 'Kitchen cabinet hinge repair draft.',
          postingFeeRequired: true,
          published: false,
          attachments: [],
        },
      ],
      page: 0,
      size: 20,
      totalItems: 2,
      totalPages: 1,
      hasNext: false,
    };

    const bookingsPage: PageResponse<CustomerBookingResponse> = {
      items: [
        {
          id: 'book-active-1',
          requestId: 'req-booked-1',
          proposalId: 'prop-booked-1',
          providerId: PROVIDER_ID,
          status: 'CONFIRMED',
          agreedPrice: 1200,
          currency: 'ETB',
          description: 'Water heater valve replacement',
          generalArea: 'Bole',
          exactLocation: 'Bole Rwanda, House 8',
          scheduledStart: '2026-11-22T09:00:00+03:00',
          scheduledEnd: '2026-11-22T11:00:00+03:00',
          confirmedAt: '2026-11-17T10:00:00Z',
          startedAt: null,
          providerReportedCompleteAt: null,
          completedAt: null,
          cancelledAt: null,
          cancellationReason: null,
          statusHistory: [],
        },
        {
          id: 'book-done-2',
          requestId: 'req-done-2',
          proposalId: 'prop-done-2',
          providerId: PROVIDER_ID,
          status: 'COMPLETED',
          agreedPrice: 1850,
          currency: 'ETB',
          description: 'Completed bedroom ceiling light wiring',
          generalArea: 'Yeka',
          exactLocation: 'Yeka CMC, Block 5',
          scheduledStart: '2026-11-10T10:00:00+03:00',
          scheduledEnd: '2026-11-10T12:00:00+03:00',
          confirmedAt: '2026-11-09T10:00:00Z',
          startedAt: '2026-11-10T10:05:00Z',
          providerReportedCompleteAt: '2026-11-10T11:45:00Z',
          completedAt: '2026-11-10T12:15:00Z',
          cancelledAt: null,
          cancellationReason: null,
          statusHistory: [],
        },
        {
          id: 'book-cancel-3',
          requestId: 'req-cancel-3',
          proposalId: 'prop-cancel-3',
          providerId: PROVIDER_ID,
          status: 'CANCELLED',
          agreedPrice: 900,
          currency: 'ETB',
          description: 'Cancelled balcony pressure wash booking',
          generalArea: 'Arada',
          exactLocation: 'Arada Piassa, Unit 4',
          scheduledStart: '2026-11-12T14:00:00+03:00',
          scheduledEnd: '2026-11-12T16:00:00+03:00',
          confirmedAt: '2026-11-11T08:00:00Z',
          startedAt: null,
          providerReportedCompleteAt: null,
          completedAt: null,
          cancelledAt: '2026-11-11T15:00:00Z',
          cancellationReason: 'Rescheduled by customer',
          statusHistory: [],
        },
      ],
      page: 0,
      size: 20,
      totalItems: 3,
      totalPages: 1,
      hasNext: false,
    };

    server.use(
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/customers/me/requests', () => HttpResponse.json(requestsPage)),
      http.get('/api/v1/customers/me/bookings', () => HttpResponse.json(bookingsPage)),
    );

    const { user, container } = renderAppAt('/customer/jobs', {
      authResponse: makeCustomerAuth(),
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: /my jobs/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /\+ post a job/i })).toHaveAttribute(
      'href',
      '/customer/requests/new',
    );
    expect(container.textContent ?? '').not.toMatch(/escrow|wallet|payout/i);

    // Switch to History tab and confirm both COMPLETED and CANCELLED rows are retained permanently
    await user.click(screen.getByRole('tab', { name: /history/i }));
    expect(screen.getByText(/completed bedroom ceiling light wiring/i)).toBeInTheDocument();
    expect(screen.getByText(/cancelled balcony pressure wash booking/i)).toBeInTheDocument();
    expect(screen.queryByText(/water heater valve replacement/i)).not.toBeInTheDocument();

    // Switch to Requests & Proposals tab
    await user.click(screen.getByRole('tab', { name: /requests & proposals/i }));
    expect(
      screen.getByText(/living room painting and baseboard touch-up/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/kitchen cabinet hinge repair draft/i)).toBeInTheDocument();
  });

  it('loads protected attachments with Bearer + no-store, opens conversation, rejects a proposal, and cancels a request', async () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:http://localhost/wall-att-1');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    let attachmentAuthHeader: string | null = null;
    let attachmentCacheHeader: string | null = null;
    let conversationBody: Record<string, unknown> | null = null;
    let rejectedProposalCalled = false;
    let cancelledRequestCalled = false;
    let currentProposalStatus: ProposalResponse['status'] = 'PENDING';
    let currentRequestStatus: CustomerServiceRequestResponse['status'] = 'OPEN';

    server.use(
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get(`/api/v1/customers/me/requests/${REQUEST_ID}`, () =>
        HttpResponse.json({
          ...SAMPLE_REQUEST,
          status: currentRequestStatus,
        }),
      ),
      http.get(`/api/v1/customers/me/requests/${REQUEST_ID}/proposals`, () =>
        HttpResponse.json(
          SAMPLE_PROPOSALS.map((entry) => ({
            ...entry,
            proposal: { ...entry.proposal, status: currentProposalStatus },
          })),
        ),
      ),
      http.get('/api/v1/requests/attachments/att-wall-1/content', ({ request }) => {
        attachmentAuthHeader = request.headers.get('Authorization');
        attachmentCacheHeader = request.headers.get('Cache-Control');
        return new HttpResponse(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        });
      }),
      http.post(`/api/v1/customers/me/proposals/${PROPOSAL_ID}/reject`, () => {
        rejectedProposalCalled = true;
        currentProposalStatus = 'REJECTED';
        return HttpResponse.json<ProposalResponse>({
          ...SAMPLE_PROPOSALS[0]!.proposal,
          status: 'REJECTED',
          rejectedAt: '2026-11-18T09:15:00Z',
        });
      }),
      http.post(`/api/v1/customers/me/requests/${REQUEST_ID}/cancel`, () => {
        cancelledRequestCalled = true;
        currentRequestStatus = 'CANCELLED';
        return HttpResponse.json({
          ...SAMPLE_REQUEST,
          status: 'CANCELLED',
          cancelledAt: '2026-11-18T09:16:00Z',
        });
      }),
      http.post('/api/v1/me/conversations', async ({ request }) => {
        conversationBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json<ConversationResponse>(
          {
            id: 'conv-room-77',
            customerId: 'acc-cust-0001',
            providerId: PROVIDER_ID,
            bookingId: null,
            requestId: REQUEST_ID,
            state: 'ACTIVE',
            createdAt: '2026-11-18T09:17:00Z',
            lastActivityAt: '2026-11-18T09:17:00Z',
          },
          { status: 201 },
        );
      }),
      http.get('/api/v1/me/conversations', () =>
        HttpResponse.json({
          items: [
            {
              id: 'conv-room-77',
              customerId: 'acc-cust-0001',
              providerId: PROVIDER_ID,
              bookingId: null,
              requestId: REQUEST_ID,
              state: 'ACTIVE',
              createdAt: '2026-11-18T09:17:00Z',
              lastActivityAt: '2026-11-18T09:17:00Z',
            },
          ],
          page: 0,
          size: 20,
          totalItems: 1,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/me/conversations/conv-room-77', () =>
        HttpResponse.json({
          id: 'conv-room-77',
          customerId: 'acc-cust-0001',
          providerId: PROVIDER_ID,
          bookingId: null,
          requestId: REQUEST_ID,
          state: 'ACTIVE',
          createdAt: '2026-11-18T09:17:00Z',
          lastActivityAt: '2026-11-18T09:17:00Z',
        }),
      ),
      http.get('/api/v1/me/conversations/conv-room-77/messages', () =>
        HttpResponse.json({
          items: [],
          page: 0,
          size: 50,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
      http.post('/api/v1/me/conversations/conv-room-77/read', () =>
        HttpResponse.json({ markedReadCount: 0 }),
      ),
      http.get('/api/v1/me/blocks', () => HttpResponse.json([])),
    );

    const { user, unmount } = renderAppAt(`/customer/requests/${REQUEST_ID}`, {
      authResponse: makeCustomerAuth(),
    });

    expect(
      await screen.findByText(/living room painting and baseboard touch-up/i),
    ).toBeInTheDocument();

    // Protected attachment fetched with Bearer token and no-store
    await waitFor(() => {
      expect(attachmentAuthHeader).toBe('Bearer jwt-customer-jobs');
      expect(attachmentCacheHeader).toBe('no-store');
      expect(createObjectUrlSpy).toHaveBeenCalled();
    });
    expect(screen.getByAltText('living_room_wall.png')).toHaveAttribute(
      'src',
      'blob:http://localhost/wall-att-1',
    );

    // Reject proposal
    await user.click(screen.getByRole('button', { name: /decline proposal/i }));
    await waitFor(() => {
      expect(rejectedProposalCalled).toBe(true);
    });
    expect(await screen.findByText('REJECTED')).toBeInTheDocument();

    // Message provider
    await user.click(screen.getByRole('button', { name: /message provider/i }));
    await waitFor(() => {
      expect(conversationBody).toEqual({
        requestId: REQUEST_ID,
        counterpartAccountId: PROVIDER_ID,
      });
      expect(window.location.pathname).toBe('/messages/conv-room-77');
    });

    unmount();
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:http://localhost/wall-att-1');

    // Also test request cancel cleanly on a fresh render
    const cancelView = renderAppAt(`/customer/requests/${REQUEST_ID}`, {
      authResponse: makeCustomerAuth(),
    });
    await cancelView.findByText(/living room painting and baseboard touch-up/i);
    await cancelView.user.click(cancelView.getByRole('button', { name: /cancel request/i }));
    await waitFor(() => {
      expect(cancelledRequestCalled).toBe(true);
    });
  });

  it('accepts a pending proposal sending strictly { scheduledStart, scheduledEnd } with +03:00 offset, guards against double-click, and redirects to /customer/bookings/:bookingId', async () => {
    let acceptCalls = 0;
    let capturedBody: Record<string, unknown> | null = null;

    server.use(
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get(`/api/v1/customers/me/requests/${REQUEST_ID}`, () =>
        HttpResponse.json(SAMPLE_REQUEST),
      ),
      http.get(`/api/v1/customers/me/requests/${REQUEST_ID}/proposals`, () =>
        HttpResponse.json(SAMPLE_PROPOSALS),
      ),
      http.get('/api/v1/requests/attachments/att-wall-1/content', () =>
        new HttpResponse(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        }),
      ),
      http.post(`/api/v1/customers/me/proposals/${PROPOSAL_ID}/accept`, async ({ request }) => {
        acceptCalls += 1;
        capturedBody = (await request.json()) as Record<string, unknown>;
        await delay(80);
        return HttpResponse.json<CustomerBookingResponse>({
          id: 'book-confirmed-777',
          requestId: REQUEST_ID,
          proposalId: PROPOSAL_ID,
          providerId: PROVIDER_ID,
          status: 'CONFIRMED',
          agreedPrice: 2800,
          currency: 'ETB',
          description: SAMPLE_REQUEST.description,
          generalArea: SAMPLE_REQUEST.generalArea,
          exactLocation: SAMPLE_REQUEST.exactLocation,
          scheduledStart: String(capturedBody.scheduledStart),
          scheduledEnd: String(capturedBody.scheduledEnd),
          confirmedAt: '2026-11-18T09:20:00Z',
          startedAt: null,
          providerReportedCompleteAt: null,
          completedAt: null,
          cancelledAt: null,
          cancellationReason: null,
          statusHistory: [],
        });
      }),
      http.get('/api/v1/customers/me/bookings/book-confirmed-777', () =>
        HttpResponse.json<CustomerBookingResponse>({
          id: 'book-confirmed-777',
          requestId: REQUEST_ID,
          proposalId: PROPOSAL_ID,
          providerId: PROVIDER_ID,
          status: 'CONFIRMED',
          agreedPrice: 2800,
          currency: 'ETB',
          description: SAMPLE_REQUEST.description,
          generalArea: SAMPLE_REQUEST.generalArea,
          exactLocation: SAMPLE_REQUEST.exactLocation,
          scheduledStart: '2026-11-28T09:30:00+03:00',
          scheduledEnd: '2026-11-28T12:30:00+03:00',
          confirmedAt: '2026-11-18T09:20:00Z',
          startedAt: null,
          providerReportedCompleteAt: null,
          completedAt: null,
          cancelledAt: null,
          cancellationReason: null,
          statusHistory: [],
        }),
      ),
    );

    const { user } = renderAppAt(`/customer/requests/${REQUEST_ID}`, {
      authResponse: makeCustomerAuth(),
    });

    await screen.findByText('ETB 2,800');
    await user.click(screen.getByRole('button', { name: /accept & confirm booking/i }));

    const dialog = await screen.findByRole('dialog');
    const dateInput = within(dialog).getByLabelText(/service date/i);
    const startInput = within(dialog).getByLabelText(/start time/i);
    const endInput = within(dialog).getByLabelText(/end time/i);

    await user.clear(dateInput);
    await user.type(dateInput, '2026-11-28');
    await user.clear(startInput);
    await user.type(startInput, '09:30');
    await user.clear(endInput);
    await user.type(endInput, '12:30');

    const confirmBtn = within(dialog).getByRole('button', { name: /confirm booking/i });
    await user.dblClick(confirmBtn);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/customer/bookings/book-confirmed-777');
    });

    expect(acceptCalls).toBe(1);
    expect(capturedBody).toEqual({
      scheduledStart: '2026-11-28T09:30:00+03:00',
      scheduledEnd: '2026-11-28T12:30:00+03:00',
    });
    expect(Object.keys(capturedBody!)).toEqual(['scheduledStart', 'scheduledEnd']);
  });

  it('surfaces BOOKING_SCHEDULE_CONFLICT, PROVIDER_NOT_AVAILABLE, BOOKING_SCHEDULE_INVALID, REQUEST_ALREADY_HAS_BOOKING, and PROPOSAL_NOT_ACCEPTABLE inline inside the modal via ProblemAlert', async () => {
    const conflictCodes = [
      { code: 'BOOKING_SCHEDULE_CONFLICT', status: 409, reqId: 'err-conflict' },
      { code: 'PROVIDER_NOT_AVAILABLE', status: 409, reqId: 'err-avail' },
      { code: 'BOOKING_SCHEDULE_INVALID', status: 400, reqId: 'err-sched' },
      { code: 'REQUEST_ALREADY_HAS_BOOKING', status: 409, reqId: 'err-already' },
      { code: 'PROPOSAL_NOT_ACCEPTABLE', status: 409, reqId: 'err-prop' },
    ];
    let idx = 0;

    server.use(
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get(`/api/v1/customers/me/requests/${REQUEST_ID}`, () =>
        HttpResponse.json(SAMPLE_REQUEST),
      ),
      http.get(`/api/v1/customers/me/requests/${REQUEST_ID}/proposals`, () =>
        HttpResponse.json(SAMPLE_PROPOSALS),
      ),
      http.get('/api/v1/requests/attachments/att-wall-1/content', () =>
        new HttpResponse(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        }),
      ),
      http.post(`/api/v1/customers/me/proposals/${PROPOSAL_ID}/accept`, () => {
        const current = conflictCodes[idx]!;
        idx += 1;
        return HttpResponse.json(
          {
            title: 'Booking Confirmation Rejected',
            status: current.status,
            detail: `Rejected due to ${current.code}`,
            code: current.code,
            requestId: current.reqId,
          },
          { status: current.status, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
    );

    const { user } = renderAppAt(`/customer/requests/${REQUEST_ID}`, {
      authResponse: makeCustomerAuth(),
    });

    await screen.findByText('ETB 2,800');
    await user.click(screen.getByRole('button', { name: /accept & confirm booking/i }));
    const dialog = await screen.findByRole('dialog');

    for (const expected of conflictCodes) {
      await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }));
      const alert = await within(dialog).findByRole('alert');
      expect(alert).toHaveTextContent(expected.code);
      expect(alert).toHaveTextContent(expected.reqId);
    }
  });
});
