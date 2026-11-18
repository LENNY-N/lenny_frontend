import { http, HttpResponse } from 'msw';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  CategoryResponse,
  CategorySuggestionResponse,
  CustomerOnboardingStatusResponse,
  CustomerServiceRequestResponse,
  DistrictResponse,
  PaymentNextActionResponse,
  PostingFeePaymentResponse,
  PostingFeeStatusResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const CAT_PLUMBING_ID = 'cat-1111-1111-1111-111111111111';
const SUB_PIPE_ID = 'sub-1111-1111-1111-111111111111';
const CAT_ELECTRICAL_ID = 'cat-2222-2222-2222-222222222222';

function makeCustomerAuth(overrides: Partial<AccountResponse> = {}): AuthResponse {
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-customer-post-job',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-customer-post-job',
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

function makeOnboarding(
  overrides: Partial<CustomerOnboardingStatusResponse> = {},
): CustomerOnboardingStatusResponse {
  return {
    accountStatus: 'ACTIVE',
    role: 'CUSTOMER',
    setupStatus: 'COMPLETE',
    setupComplete: true,
    verificationStatus: 'APPROVED',
    verificationSubmittedAt: '2026-11-10T08:00:00Z',
    marketplaceEligible: true,
    contactVerification: { emailVerified: true, phoneVerified: true },
    requirements: {
      fullNameProvided: true,
      preferredLanguageSelected: true,
      requiredContactVerified: true,
      serviceAreaSelected: true,
    },
    ...overrides,
  };
}

const CATEGORIES: CategoryResponse[] = [
  {
    id: CAT_PLUMBING_ID,
    name: { en: 'Plumbing', am: 'የቧንቧ ስራ' },
    description: 'Pipe repair & leaks',
    parentId: null,
    active: true,
    subcategories: [
      {
        id: SUB_PIPE_ID,
        name: { en: 'Pipe Repair & Leak Detection', am: 'የቧንቧ ጥገና' },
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
  {
    id: CAT_ELECTRICAL_ID,
    name: { en: 'Electrical', am: 'የኤሌክትሪክ ስራ' },
    description: 'Wiring & lighting',
    parentId: null,
    active: true,
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
];

const DISTRICTS: DistrictResponse[] = [
  { id: 'bole', name: 'Bole', city: 'Addis Ababa' },
  { id: 'yeka', name: 'Yeka', city: 'Addis Ababa' },
];

describe('Post a Job, AI Category Suggestion & Posting Fee (/customer/requests/*)', () => {
  it('enforces >=10 char gate before calling /category-suggestions, presents suggestion strictly as advisory with manual override, and degrades gracefully on AI_SUGGESTION_UNAVAILABLE and AI_SUGGESTION_INVALID', async () => {
    let suggestCalls = 0;
    let suggestMode: 'ok' | 'unavailable' | 'invalid' = 'ok';
    let capturedCreateBody: Record<string, unknown> | null = null;

    server.use(
      http.get('/api/v1/customers/me/onboarding', () => HttpResponse.json(makeOnboarding())),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.post('/api/v1/customers/me/category-suggestions', async () => {
        suggestCalls += 1;
        if (suggestMode === 'unavailable') {
          return HttpResponse.json(
            {
              title: 'Service Unavailable',
              status: 503,
              detail: 'AI suggestion service is temporarily offline.',
              code: 'AI_SUGGESTION_UNAVAILABLE',
              requestId: 'req-ai-503',
            },
            { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        if (suggestMode === 'invalid') {
          return HttpResponse.json(
            {
              title: 'Bad Request',
              status: 400,
              detail: 'Provide clearer trade details for AI suggestion.',
              code: 'AI_SUGGESTION_INVALID',
              requestId: 'req-ai-400',
            },
            { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return HttpResponse.json<CategorySuggestionResponse>({
          advisory: true,
          suggestedCategoryId: SUB_PIPE_ID,
          name: { en: 'Pipe Repair & Leak Detection', am: 'የቧንቧ ጥገና' },
          confidence: 0.96,
          explanation: 'Kitchen sink drainage leak matches plumbing pipe repair.',
        });
      }),
      http.post('/api/v1/customers/me/requests', async ({ request }) => {
        capturedCreateBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json<CustomerServiceRequestResponse>({
          id: 'req-draft-201',
          type: 'JOB_POSTING',
          status: 'DRAFT',
          categoryId: String(capturedCreateBody.categoryId),
          providerId: null,
          invitationStatus: null,
          description: String(capturedCreateBody.description),
          generalArea: String(capturedCreateBody.generalArea),
          exactLocation: String(capturedCreateBody.exactLocation),
          preferredDate: String(capturedCreateBody.preferredDate),
          preferredStartTime: null,
          preferredEndTime: null,
          budgetMin: (capturedCreateBody.budgetMin as number | null) ?? null,
          budgetMax: (capturedCreateBody.budgetMax as number | null) ?? null,
          urgency: 'NORMAL',
          specialInstructions: null,
          postingFeeRequired: false,
          published: false,
          attachments: [],
          cancelledAt: null,
          createdAt: '2026-11-18T09:00:00Z',
          updatedAt: '2026-11-18T09:00:00Z',
        });
      }),
      http.get('/api/v1/customers/me/requests/req-draft-201', () =>
        HttpResponse.json<CustomerServiceRequestResponse>({
          id: 'req-draft-201',
          type: 'JOB_POSTING',
          status: 'DRAFT',
          categoryId: CAT_ELECTRICAL_ID,
          providerId: null,
          invitationStatus: null,
          description: 'Water is leaking from pipe near electrical outlet, need circuit check.',
          generalArea: 'Bole',
          exactLocation: 'Cameroon St., House 412',
          preferredDate: '2026-11-24',
          preferredStartTime: null,
          preferredEndTime: null,
          budgetMin: 600.25,
          budgetMax: 950.75,
          urgency: 'NORMAL',
          specialInstructions: null,
          postingFeeRequired: false,
          published: false,
          attachments: [],
          cancelledAt: null,
          createdAt: '2026-11-18T09:00:00Z',
          updatedAt: '2026-11-18T09:00:00Z',
        }),
      ),
      http.get('/api/v1/customers/me/requests/req-draft-201/proposals', () =>
        HttpResponse.json([]),
      ),
    );

    const { user } = renderAppAt('/customer/requests/new', {
      authResponse: makeCustomerAuth(),
    });

    await screen.findByRole('heading', { level: 1, name: /post a job/i });

    // Under 10 chars must NOT trigger API call
    const aiInput = screen.getByLabelText(/describe your problem for category suggestion/i);
    await user.type(aiInput, 'Leak');
    await user.click(screen.getByRole('button', { name: /suggest category/i }));
    expect(suggestCalls).toBe(0);
    expect(await screen.findByText(/at least 10 characters/i)).toBeInTheDocument();

    // >= 10 chars calls API and presents strictly advisory suggestion
    await user.clear(aiInput);
    await user.type(aiInput, 'Water is leaking from the pipe under my kitchen sink.');
    await user.click(screen.getByRole('button', { name: /suggest category/i }));

    expect(await screen.findByText(/advisory suggestion/i)).toBeInTheDocument();
    expect(screen.getAllByText(/pipe repair & leak detection/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/96%/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /accept suggestion/i }));

    // Customer retains authoritative manual override
    await user.click(screen.getByRole('button', { name: /choose another category/i }));
    await user.selectOptions(screen.getByLabelText(/^service category/i), CAT_ELECTRICAL_ID);

    // Degrade gracefully on AI_SUGGESTION_UNAVAILABLE & AI_SUGGESTION_INVALID
    suggestMode = 'unavailable';
    await user.click(screen.getByRole('button', { name: /suggest category/i }));
    const aiUnavailableAlert = await screen.findByRole('alert');
    expect(aiUnavailableAlert).toHaveTextContent('AI_SUGGESTION_UNAVAILABLE');

    suggestMode = 'invalid';
    await user.click(screen.getByRole('button', { name: /suggest category/i }));
    const aiInvalidAlert = await screen.findByRole('alert');
    expect(aiInvalidAlert).toHaveTextContent('AI_SUGGESTION_INVALID');

    // Manual category still submits cleanly as JOB_POSTING without providerId
    await user.type(
      screen.getByLabelText(/scope of work \/ description/i),
      'Water is leaking from pipe near electrical outlet, need circuit check.',
    );
    await user.type(screen.getByLabelText(/preferred date/i), '2026-11-24');
    await user.type(screen.getByLabelText(/minimum budget/i), '600.25');
    await user.type(screen.getByLabelText(/maximum budget/i), '950.75');
    await user.selectOptions(screen.getByLabelText(/service area \/ sub-city/i), 'Bole');
    await user.type(
      screen.getByLabelText(/exact street address \/ landmark/i),
      'Cameroon St., House 412',
    );

    await user.click(screen.getByRole('button', { name: /save as draft/i }));

    await waitFor(() => {
      expect(capturedCreateBody).not.toBeNull();
    });
    expect(capturedCreateBody).not.toHaveProperty('providerId');
    expect(capturedCreateBody).toMatchObject({
      type: 'JOB_POSTING',
      categoryId: CAT_ELECTRICAL_ID,
      budgetMin: 600.25,
      budgetMax: 950.75,
    });
  });

  it('transitions DRAFT -> AWAITING_POSTING_FEE, renders server PostingFeeStatusResponse amount+currency, handles REDIRECT/DISPLAY_INSTRUCTIONS/NONE nextAction, and polls until published without calling payment webhooks', async () => {
    let webhookCalled = false;
    let currentNextAction: PaymentNextActionResponse | null = {
      type: 'REDIRECT',
      url: 'https://payments.example.test/checkout/pay-1',
      instructions: null,
    };
    let feePolls = 0;
    let paymentInitiated = false;

    const draftRequest: CustomerServiceRequestResponse = {
      id: 'req-job-301',
      type: 'JOB_POSTING',
      status: 'DRAFT',
      categoryId: CAT_PLUMBING_ID,
      providerId: null,
      invitationStatus: null,
      description: 'Kitchen drainage replacement and sink seal inspection.',
      generalArea: 'Bole',
      exactLocation: 'Cameroon St., House 412',
      preferredDate: '2026-11-25',
      preferredStartTime: null,
      preferredEndTime: null,
      budgetMin: 600,
      budgetMax: 900,
      urgency: 'NORMAL',
      specialInstructions: null,
      postingFeeRequired: true,
      published: false,
      attachments: [],
      cancelledAt: null,
      createdAt: '2026-11-18T09:00:00Z',
      updatedAt: '2026-11-18T09:00:00Z',
    };

    server.use(
      http.get('/api/v1/customers/me/onboarding', () => HttpResponse.json(makeOnboarding())),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.post('/api/v1/payment-webhooks/*', () => {
        webhookCalled = true;
        return HttpResponse.json({}, { status: 500 });
      }),
      http.post('/api/v1/customers/me/requests', () => HttpResponse.json(draftRequest)),
      http.post('/api/v1/customers/me/requests/req-job-301/request-publication', () =>
        HttpResponse.json<CustomerServiceRequestResponse>({
          ...draftRequest,
          status: 'AWAITING_POSTING_FEE',
          postingFeeRequired: true,
          published: false,
        }),
      ),
      http.get('/api/v1/customers/me/requests/req-job-301', () =>
        HttpResponse.json<CustomerServiceRequestResponse>({
          ...draftRequest,
          status: feePolls >= 2 ? 'OPEN' : 'AWAITING_POSTING_FEE',
          published: feePolls >= 2,
        }),
      ),
      http.get('/api/v1/customers/me/requests/req-job-301/posting-fee', () => {
        if (paymentInitiated) {
          feePolls += 1;
        }
        const published = feePolls >= 2;
        return HttpResponse.json<PostingFeeStatusResponse>({
          requestId: 'req-job-301',
          paymentId: paymentInitiated ? 'pay-301' : null,
          amount: 125.5,
          currency: 'ETB',
          paymentRequired: !published,
          published,
          transactionStatus: published ? 'SUCCESSFUL' : paymentInitiated ? 'PENDING' : null,
        });
      }),
      http.post('/api/v1/customers/me/requests/req-job-301/posting-fee/payments', () => {
        paymentInitiated = true;
        return HttpResponse.json<PostingFeePaymentResponse>({
          paymentId: 'pay-301',
          requestId: 'req-job-301',
          amount: 125.5,
          currency: 'ETB',
          provider: 'local-test',
          status: 'PENDING',
          published: false,
          nextAction: currentNextAction,
          createdAt: '2026-11-18T09:10:00Z',
          verifiedAt: null,
        });
      }),
    );

    const { user, unmount, container } = renderAppAt('/customer/requests/new', {
      authResponse: makeCustomerAuth(),
    });

    await screen.findByRole('heading', { level: 1, name: /post a job/i });
    expect(container.textContent ?? '').not.toMatch(/escrow|wallet|payout/i);

    await user.selectOptions(screen.getByLabelText(/^service category/i), CAT_PLUMBING_ID);
    await user.type(
      screen.getByLabelText(/scope of work \/ description/i),
      'Kitchen drainage replacement and sink seal inspection.',
    );
    await user.type(screen.getByLabelText(/preferred date/i), '2026-11-25');
    await user.type(screen.getByLabelText(/minimum budget/i), '600');
    await user.type(screen.getByLabelText(/maximum budget/i), '900');
    await user.selectOptions(screen.getByLabelText(/service area \/ sub-city/i), 'Bole');
    await user.type(
      screen.getByLabelText(/exact street address \/ landmark/i),
      'Cameroon St., House 412',
    );

    await user.click(screen.getByRole('button', { name: /continue to posting fee/i }));

    await waitFor(() => {
      expect(window.location.pathname).toBe('/customer/requests/req-job-301/posting-fee');
    });

    // Server-authoritative PostingFeeStatusResponse amount + currency
    expect((await screen.findAllByText(/ETB 125\.50/)).length).toBeGreaterThanOrEqual(1);

    // 1) REDIRECT nextAction
    await user.click(screen.getByRole('button', { name: /pay posting fee/i }));
    const redirectLink = await screen.findByRole('link', { name: /open payment checkout/i });
    expect(redirectLink).toHaveAttribute('href', 'https://payments.example.test/checkout/pay-1');

    // Wait for polling to observe published === true
    expect(await screen.findByText(/job published/i, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(webhookCalled).toBe(false);
    unmount();

    // 2) Verify DISPLAY_INSTRUCTIONS and NONE on fresh /posting-fee mounts
    feePolls = 0;
    paymentInitiated = false;
    currentNextAction = {
      type: 'DISPLAY_INSTRUCTIONS',
      url: null,
      instructions: 'Dial *127# and confirm reference PAY-301.',
    };
    const displayView = renderAppAt('/customer/requests/req-job-301/posting-fee', {
      authResponse: makeCustomerAuth(),
    });
    await displayView.user.click(
      await displayView.findByRole('button', { name: /pay posting fee/i }),
    );
    expect(
      await displayView.findByText(/dial \*127# and confirm reference pay-301\./i),
    ).toBeInTheDocument();
    displayView.unmount();

    feePolls = 0;
    paymentInitiated = false;
    currentNextAction = { type: 'NONE', url: null, instructions: null };
    const noneView = renderAppAt('/customer/requests/req-job-301/posting-fee', {
      authResponse: makeCustomerAuth(),
    });
    await noneView.user.click(await noneView.findByRole('button', { name: /pay posting fee/i }));
    expect(await noneView.findByText(/awaiting provider confirmation/i)).toBeInTheDocument();
    expect(webhookCalled).toBe(false);
  });

  it('warns on /edit when status is AWAITING_POSTING_FEE that editing reverts to DRAFT and sends strictly UpdateServiceRequestRequest via PATCH', async () => {
    let capturedPatchBody: Record<string, unknown> | null = null;

    const awaitingRequest: CustomerServiceRequestResponse = {
      id: 'req-edit-401',
      type: 'JOB_POSTING',
      status: 'AWAITING_POSTING_FEE',
      categoryId: CAT_PLUMBING_ID,
      providerId: null,
      invitationStatus: null,
      description: 'Original kitchen drainage leak scope description.',
      generalArea: 'Bole',
      exactLocation: 'Cameroon St., House 412',
      preferredDate: '2026-11-26',
      preferredStartTime: '09:00',
      preferredEndTime: '12:00',
      budgetMin: 500,
      budgetMax: 800,
      urgency: 'NORMAL',
      specialInstructions: 'Call on arrival.',
      postingFeeRequired: true,
      published: false,
      attachments: [],
      cancelledAt: null,
      createdAt: '2026-11-18T08:00:00Z',
      updatedAt: '2026-11-18T08:10:00Z',
    };

    server.use(
      http.get('/api/v1/customers/me/onboarding', () => HttpResponse.json(makeOnboarding())),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/customers/me/requests/req-edit-401', () =>
        HttpResponse.json(awaitingRequest),
      ),
      http.patch('/api/v1/customers/me/requests/req-edit-401', async ({ request }) => {
        capturedPatchBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json<CustomerServiceRequestResponse>({
          ...awaitingRequest,
          status: 'DRAFT',
          postingFeeRequired: false,
          published: false,
          description: String(capturedPatchBody.description ?? awaitingRequest.description),
        });
      }),
      http.get('/api/v1/customers/me/requests/req-edit-401/proposals', () =>
        HttpResponse.json([]),
      ),
    );

    const { user } = renderAppAt('/customer/requests/req-edit-401/edit', {
      authResponse: makeCustomerAuth(),
    });

    expect(
      await screen.findByText(/editing this request while awaiting posting fee returns it to draft/i),
    ).toBeInTheDocument();

    const scopeField = screen.getByLabelText(/scope of work \/ description/i);
    await user.clear(scopeField);
    await user.type(scopeField, 'Updated kitchen drainage pipe scope with isolator valve check.');

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(capturedPatchBody).not.toBeNull();
    });
    expect(capturedPatchBody).not.toHaveProperty('categoryId');
    expect(capturedPatchBody).not.toHaveProperty('type');
    expect(capturedPatchBody).not.toHaveProperty('providerId');
    expect(capturedPatchBody).toMatchObject({
      description: 'Updated kitchen drainage pipe scope with isolator valve check.',
      generalArea: 'Bole',
      exactLocation: 'Cameroon St., House 412',
    });
  });

  it('renders ProblemAlert for PAYMENT_PROVIDER_UNAVAILABLE, PAYMENT_INITIATION_FAILED, POSTING_FEE_NOT_REQUIRED, POSTING_FEE_ALREADY_PAID, INVALID_REQUEST_STATE, and CUSTOMER_NOT_MARKETPLACE_ELIGIBLE', async () => {
    const feeErrorCodes = [
      { code: 'PAYMENT_PROVIDER_UNAVAILABLE', status: 503, reqId: 'err-pay-503' },
      { code: 'PAYMENT_INITIATION_FAILED', status: 502, reqId: 'err-pay-502' },
      { code: 'POSTING_FEE_NOT_REQUIRED', status: 400, reqId: 'err-fee-none' },
      { code: 'POSTING_FEE_ALREADY_PAID', status: 409, reqId: 'err-fee-paid' },
      { code: 'INVALID_REQUEST_STATE', status: 409, reqId: 'err-req-state' },
      { code: 'CUSTOMER_NOT_MARKETPLACE_ELIGIBLE', status: 403, reqId: 'err-cust-elig' },
    ];
    let idx = 0;

    server.use(
      http.get('/api/v1/customers/me/onboarding', () => HttpResponse.json(makeOnboarding())),
      http.get('/api/v1/customers/me/requests/req-err-501', () =>
        HttpResponse.json<CustomerServiceRequestResponse>({
          id: 'req-err-501',
          type: 'JOB_POSTING',
          status: 'AWAITING_POSTING_FEE',
          categoryId: CAT_PLUMBING_ID,
          providerId: null,
          invitationStatus: null,
          description: 'Replace residential water pump pressure switch.',
          generalArea: 'Bole',
          exactLocation: 'Bole Atlas, House 20',
          preferredDate: '2026-11-26',
          preferredStartTime: null,
          preferredEndTime: null,
          budgetMin: 500,
          budgetMax: 900,
          urgency: 'NORMAL',
          specialInstructions: null,
          postingFeeRequired: true,
          published: false,
          attachments: [],
          cancelledAt: null,
          createdAt: '2026-11-18T08:00:00Z',
          updatedAt: '2026-11-18T08:00:00Z',
        }),
      ),
      http.get('/api/v1/customers/me/requests/req-err-501/posting-fee', () =>
        HttpResponse.json<PostingFeeStatusResponse>({
          requestId: 'req-err-501',
          paymentId: null,
          amount: 100,
          currency: 'ETB',
          paymentRequired: true,
          published: false,
          transactionStatus: null,
        }),
      ),
      http.post('/api/v1/customers/me/requests/req-err-501/posting-fee/payments', () => {
        const current = feeErrorCodes[idx]!;
        idx += 1;
        return HttpResponse.json(
          {
            title: 'Payment Action Failed',
            status: current.status,
            detail: `Failure code ${current.code}`,
            code: current.code,
            requestId: current.reqId,
          },
          { status: current.status, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
    );

    const { user } = renderAppAt('/customer/requests/req-err-501/posting-fee', {
      authResponse: makeCustomerAuth(),
    });

    const payBtn = await screen.findByRole('button', { name: /pay posting fee/i });

    for (const expected of feeErrorCodes) {
      await user.click(payBtn);
      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(expected.code);
      expect(alert).toHaveTextContent(expected.reqId);
    }
  });
});
