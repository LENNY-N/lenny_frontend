import { http, HttpResponse } from 'msw';
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  CategoryResponse,
  ConversationResponse,
  PageResponse,
  ProposalResponse,
  ProviderJobResponse,
  ProviderOnboardingStatusResponse,
  SubmitProposalRequest,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const CAT_PLUMBING_ID = 'cat-1111-1111-1111-111111111111';
const SUB_LEAK_ID = 'sub-1111-1111-1111-111111111111';
const JOB_ID = 'req-open-job-101';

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
    accessToken: 'jwt-provider-jobs',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-provider-jobs',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user,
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
    verificationStatus: 'APPROVED',
    verificationSubmittedAt: '2026-11-10T08:00:00Z',
    marketplaceEligible: true,
    contactVerification: { emailVerified: true, phoneVerified: true },
    requirements: {
      fullNameProvided: true,
      professionalProfileProvided: true,
      requiredContactVerified: true,
    },
    ...overrides,
  };
}

const CATEGORIES: CategoryResponse[] = [
  {
    id: CAT_PLUMBING_ID,
    name: { en: 'Plumbing', am: 'የቧንቧ ስራ' },
    description: 'Pipe & leak repairs',
    parentId: null,
    active: true,
    subcategories: [
      {
        id: SUB_LEAK_ID,
        name: { en: 'Leak Repair', am: 'የፍሳሽ ጥገና' },
        description: null,
        parentId: CAT_PLUMBING_ID,
        active: true,
        subcategories: [],
        createdAt: '2026-11-01T00:00:00Z',
        updatedAt: '2026-11-01T00:00:00Z',
      },
    ],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
];

const SAMPLE_JOB: ProviderJobResponse = {
  requestId: JOB_ID,
  categoryId: SUB_LEAK_ID,
  description:
    'Water is leaking from the pipe near the bathroom sink. An isolator valve is located just outside the door.',
  generalArea: 'Nifas Silk-Lafto',
  preferredDate: '2026-11-24',
  preferredStartTime: '10:00',
  preferredEndTime: '13:00',
  budgetMin: 1200,
  budgetMax: 1500,
  urgency: 'URGENT',
  specialInstructions: 'Compound gate is black metal. Bring 1/2 inch PPR connectors.',
  attachments: [
    {
      id: 'att-pipe-1',
      originalFilename: 'pipe_joint_corrosion.png',
      contentType: 'image/png',
      sizeBytes: 18400,
      downloadPath: '/api/v1/requests/attachments/att-pipe-1/content',
      uploadedAt: '2026-11-18T08:00:00Z',
    },
  ],
  publishedAt: '2026-11-18T08:00:00Z',
};

describe('Provider Open Job Feed & Job Detail (/provider/jobs, /provider/jobs/:requestId)', () => {
  it('blocks ineligible providers (marketplaceEligible: false) without calling restricted feed endpoints', async () => {
    let feedCalled = false;
    let detailCalled = false;

    server.use(
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json(
          makeOnboarding({
            setupComplete: true,
            verificationStatus: 'PENDING',
            marketplaceEligible: false,
          }),
        ),
      ),
      http.get('/api/v1/providers/me/jobs', () => {
        feedCalled = true;
        return HttpResponse.json({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        });
      }),
      http.get('/api/v1/providers/me/jobs/:requestId', () => {
        detailCalled = true;
        return HttpResponse.json(SAMPLE_JOB);
      }),
    );

    renderAppAt('/provider/jobs', { authResponse: makeProviderAuth() });

    expect(
      await screen.findByRole('heading', { name: /marketplace eligibility required/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/platform verification approval/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view onboarding status/i })).toHaveAttribute(
      'href',
      '/onboarding/complete',
    );
    expect(feedCalled).toBe(false);

    renderAppAt(`/provider/jobs/${JOB_ID}`, { authResponse: makeProviderAuth() });
    await screen.findAllByRole('heading', { name: /marketplace eligibility required/i });
    expect(detailCalled).toBe(false);
  });

  it('lists category-matched OPEN jobs on /provider/jobs, displays generalArea only on detail, loads protected attachments via Bearer + no-store, and replaces 8242 hotline with /support', async () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:mock-job-attachment');
    let capturedAuthHeader: string | null = null;
    let capturedCacheControl: string | null = null;

    const jobsPage: PageResponse<ProviderJobResponse> = {
      items: [SAMPLE_JOB],
      page: 0,
      size: 20,
      totalItems: 1,
      totalPages: 1,
      hasNext: false,
    };

    server.use(
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json(makeOnboarding()),
      ),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/providers/me/jobs', () => HttpResponse.json(jobsPage)),
      http.get('/api/v1/providers/me/jobs/:requestId', () => HttpResponse.json(SAMPLE_JOB)),
      http.get('/api/v1/requests/attachments/:attachmentId/content', ({ request }) => {
        capturedAuthHeader = request.headers.get('authorization');
        capturedCacheControl = request.headers.get('cache-control');
        return new HttpResponse(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' },
        });
      }),
      http.post('/api/v1/me/conversations', async ({ request }) => {
        const body = (await request.json()) as { requestId?: string };
        expect(body.requestId).toBe(JOB_ID);
        const conv: ConversationResponse = {
          id: 'conv-job-101',
          customerId: 'acc-cust-1',
          providerId: 'acc-prov-0001',
          bookingId: null,
          requestId: JOB_ID,
          state: 'ACTIVE',
          createdAt: '2026-11-18T09:00:00Z',
          lastActivityAt: '2026-11-18T09:00:00Z',
        };
        return HttpResponse.json(conv, { status: 201 });
      }),
      http.get('/api/v1/me/conversations', () =>
        HttpResponse.json({
          items: [
            {
              id: 'conv-job-101',
              customerId: 'acc-cust-1',
              providerId: 'acc-prov-0001',
              bookingId: null,
              requestId: JOB_ID,
              state: 'ACTIVE',
              createdAt: '2026-11-18T09:00:00Z',
              lastActivityAt: '2026-11-18T09:00:00Z',
            },
          ],
          page: 0,
          size: 20,
          totalItems: 1,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/me/conversations/conv-job-101', () =>
        HttpResponse.json({
          id: 'conv-job-101',
          customerId: 'acc-cust-1',
          providerId: 'acc-prov-0001',
          bookingId: null,
          requestId: JOB_ID,
          state: 'ACTIVE',
          createdAt: '2026-11-18T09:00:00Z',
          lastActivityAt: '2026-11-18T09:00:00Z',
        }),
      ),
      http.get('/api/v1/me/conversations/conv-job-101/messages', () =>
        HttpResponse.json({
          items: [],
          page: 0,
          size: 50,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
      http.post('/api/v1/me/conversations/conv-job-101/read', () =>
        HttpResponse.json({ markedReadCount: 0 }),
      ),
      http.get('/api/v1/me/blocks', () => HttpResponse.json([])),
    );

    const { user, container } = renderAppAt('/provider/jobs', {
      authResponse: makeProviderAuth(),
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: /open job feed/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/plumbing.*leak repair/i)).toBeInTheDocument();
    expect(screen.getByText(/ETB 1,200.*ETB 1,500/)).toBeInTheDocument();
    expect(screen.getByText('URGENT')).toBeInTheDocument();

    // Navigate into job detail
    await user.click(screen.getByRole('link', { name: /view job & propose/i }));

    await waitFor(() => {
      expect(window.location.pathname).toBe(`/provider/jobs/${JOB_ID}`);
    });

    expect(
      await screen.findByText(/exact street address and customer phone remain hidden until a booking is confirmed/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Nifas Silk-Lafto')).toBeInTheDocument();

    // Protected attachment fetched with Bearer auth and no-store
    await waitFor(() => {
      expect(capturedAuthHeader).toBe('Bearer jwt-provider-jobs');
      expect(capturedCacheControl).toBe('no-store');
      expect(createObjectUrlSpy).toHaveBeenCalled();
    });
    expect(screen.getByAltText('pipe_joint_corrosion.png')).toBeInTheDocument();

    // Hotline 8242 is removed and replaced with /support link inside main content
    const text = container.textContent ?? '';
    expect(text).not.toMatch(/8242|escrow|telebirr|payout/i);
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: /help & support/i }),
    ).toHaveAttribute('href', '/support');

    // Open conversation button posts { requestId } and navigates to /messages/:id
    await user.click(screen.getByRole('button', { name: /message customer/i }));
    await waitFor(() => {
      expect(window.location.pathname).toBe('/messages/conv-job-101');
    });
  });

  it('validates decimal-safe proposedPrice > 0, expectedTimeline, and providerMessage >= 10 chars, submits proposal, and handles PROPOSAL_ALREADY_EXISTS / JOB_NOT_OPEN / JOB_NOT_ELIGIBLE / FORBIDDEN_REQUEST_ATTACHMENT_ACCESS', async () => {
    let submittedPayload: SubmitProposalRequest | null = null;
    let mode: 'conflict' | 'not_open' | 'not_eligible' | 'success' = 'conflict';

    server.use(
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json(makeOnboarding()),
      ),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/providers/me/jobs/:requestId', () => HttpResponse.json(SAMPLE_JOB)),
      http.get('/api/v1/requests/attachments/:attachmentId/content', () =>
        HttpResponse.json(
          {
            title: 'Forbidden',
            status: 403,
            detail: 'Attachment access forbidden.',
            code: 'FORBIDDEN_REQUEST_ATTACHMENT_ACCESS',
            requestId: 'req-att-403',
          },
          { status: 403, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.post('/api/v1/providers/me/requests/:requestId/proposals', async ({ request }) => {
        submittedPayload = (await request.json()) as SubmitProposalRequest;
        if (mode === 'conflict') {
          return HttpResponse.json(
            {
              title: 'Conflict',
              status: 409,
              detail: 'You already submitted a proposal for this request.',
              code: 'PROPOSAL_ALREADY_EXISTS',
              requestId: 'req-prop-409',
            },
            { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        if (mode === 'not_open') {
          return HttpResponse.json(
            {
              title: 'Conflict',
              status: 409,
              detail: 'Job posting is no longer open.',
              code: 'JOB_NOT_OPEN',
              requestId: 'req-prop-closed',
            },
            { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        if (mode === 'not_eligible') {
          return HttpResponse.json(
            {
              title: 'Forbidden',
              status: 403,
              detail: 'Category or service area is not eligible.',
              code: 'JOB_NOT_ELIGIBLE',
              requestId: 'req-prop-403',
            },
            { status: 403, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        const created: ProposalResponse = {
          id: 'prop-new-101',
          requestId: JOB_ID,
          providerId: 'acc-prov-0001',
          status: 'PENDING',
          proposedPrice: submittedPayload.proposedPrice,
          expectedTimeline: submittedPayload.expectedTimeline,
          providerMessage: submittedPayload.providerMessage,
          conditions: submittedPayload.conditions ?? null,
          rejectedAt: null,
          withdrawnAt: null,
          createdAt: '2026-11-18T09:15:00Z',
          updatedAt: '2026-11-18T09:15:00Z',
        };
        return HttpResponse.json(created);
      }),
    );

    const { user } = renderAppAt(`/provider/jobs/${JOB_ID}`, {
      authResponse: makeProviderAuth(),
    });

    await screen.findByText('Nifas Silk-Lafto');

    // Client-side validation: invalid price, short timeline, short message
    await user.type(screen.getByLabelText(/proposed price/i), '0');
    await user.type(screen.getByLabelText(/expected timeline/i), 'A');
    await user.type(screen.getByLabelText(/proposal message/i), 'Too short');
    await user.click(screen.getByRole('button', { name: /submit proposal/i }));

    expect(screen.getByText(/proposed price must be greater than 0/i)).toBeInTheDocument();
    expect(screen.getByText(/expected timeline must be between 2 and 500/i)).toBeInTheDocument();
    expect(screen.getByText(/proposal message must be at least 10/i)).toBeInTheDocument();
    expect(submittedPayload).toBeNull();

    // Fill valid decimal-safe values and verify ProblemDetail errors
    const priceInput = screen.getByLabelText(/proposed price/i);
    await user.clear(priceInput);
    await user.type(priceInput, '1400.50');
    const timelineInput = screen.getByLabelText(/expected timeline/i);
    await user.clear(timelineInput);
    await user.type(timelineInput, '3 hours tomorrow morning');
    const msgInput = screen.getByLabelText(/proposal message/i);
    await user.clear(msgInput);
    await user.type(
      msgInput,
      'I can replace the corroded joint with 1/2 inch PPR connectors and seal tape.',
    );
    await user.type(screen.getByLabelText(/conditions/i), 'Water shutoff access needed.');

    await user.click(screen.getByRole('button', { name: /submit proposal/i }));
    expect(await screen.findByText(/PROPOSAL_ALREADY_EXISTS/i)).toBeInTheDocument();

    mode = 'not_open';
    await user.click(screen.getByRole('button', { name: /submit proposal/i }));
    expect(await screen.findByText(/JOB_NOT_OPEN/i)).toBeInTheDocument();

    mode = 'not_eligible';
    await user.click(screen.getByRole('button', { name: /submit proposal/i }));
    expect(await screen.findByText(/JOB_NOT_ELIGIBLE/i)).toBeInTheDocument();

    mode = 'success';
    await user.click(screen.getByRole('button', { name: /submit proposal/i }));
    await waitFor(() => {
      expect(submittedPayload).toEqual({
        proposedPrice: 1400.5,
        expectedTimeline: '3 hours tomorrow morning',
        providerMessage:
          'I can replace the corroded joint with 1/2 inch PPR connectors and seal tape.',
        conditions: 'Water shutoff access needed.',
      });
    });
    expect(await screen.findByText(/proposal submitted/i)).toBeInTheDocument();
  });
});
