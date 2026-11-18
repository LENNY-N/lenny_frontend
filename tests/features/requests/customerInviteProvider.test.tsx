import { delay, http, HttpResponse } from 'msw';
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  CategoryResponse,
  CategorySuggestionResponse,
  CustomerOnboardingStatusResponse,
  CustomerServiceRequestResponse,
  DistrictResponse,
  PublicProviderResponse,
  RequestAttachmentResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const PROVIDER_ID = '11111111-1111-1111-1111-111111111111';
const CAT_PLUMBING_ID = 'cat-1111-1111-1111-111111111111';
const SUB_PIPE_ID = 'sub-1111-1111-1111-111111111111';

function makeCustomerAuth(overrides: Partial<AccountResponse> = {}): AuthResponse {
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-customer-invite',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-customer-invite',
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
    description: 'Pipe repair & installation',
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
];

const DISTRICTS: DistrictResponse[] = [
  { id: 'bole', name: 'Bole', city: 'Addis Ababa' },
  { id: 'yeka', name: 'Yeka', city: 'Addis Ababa' },
];

function makeProvider(overrides: Partial<PublicProviderResponse> = {}): PublicProviderResponse {
  return {
    providerId: PROVIDER_ID,
    available: true,
    availability: [{ dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '17:00' }],
    averageRating: null,
    ratingCount: 0,
    categories: CATEGORIES,
    experienceYears: 5,
    portfolioSummary: 'Residential pipe and fixture maintenance across Bole.',
    pricingSummary: 'ETB 500 / call',
    professionalDescription: 'Certified residential plumber in Addis Ababa.',
    profilePhotoAvailable: false,
    profilePhotoUrl: null,
    profileUpdatedAt: '2026-11-12T08:00:00Z',
    serviceArea: 'Bole',
    skills: ['Pipe Repair', 'Leak Detection'],
    verificationApproved: true,
    ...overrides,
  };
}

describe('Invite Provider — Direct Invitation (/customer/requests/invite/:providerId)', () => {
  it('renders unrated provider badge honestly, shows readiness banner when ineligible, sends type DIRECT_INVITATION + providerId without posting fee, and navigates to request detail', async () => {
    let capturedCreateBody: Record<string, unknown> | null = null;
    let postingFeeCalled = false;

    server.use(
      http.get('/api/v1/customers/me/onboarding', () =>
        HttpResponse.json(
          makeOnboarding({
            setupComplete: true,
            verificationStatus: 'PENDING',
            marketplaceEligible: false,
          }),
        ),
      ),
      http.get(`/api/v1/providers/${PROVIDER_ID}`, () => HttpResponse.json(makeProvider())),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.post('/api/v1/customers/me/requests', async ({ request }) => {
        capturedCreateBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json<CustomerServiceRequestResponse>({
          id: 'req-direct-101',
          type: 'DIRECT_INVITATION',
          status: 'OPEN',
          categoryId: String(capturedCreateBody.categoryId),
          providerId: PROVIDER_ID,
          invitationStatus: 'PENDING',
          description: String(capturedCreateBody.description),
          generalArea: String(capturedCreateBody.generalArea),
          exactLocation: String(capturedCreateBody.exactLocation),
          preferredDate: String(capturedCreateBody.preferredDate),
          preferredStartTime: (capturedCreateBody.preferredStartTime as string | null) ?? null,
          preferredEndTime: (capturedCreateBody.preferredEndTime as string | null) ?? null,
          budgetMin: (capturedCreateBody.budgetMin as number | null) ?? null,
          budgetMax: (capturedCreateBody.budgetMax as number | null) ?? null,
          urgency: (capturedCreateBody.urgency as CustomerServiceRequestResponse['urgency']) ?? 'NORMAL',
          specialInstructions: (capturedCreateBody.specialInstructions as string | null) ?? null,
          postingFeeRequired: false,
          published: true,
          attachments: [],
          cancelledAt: null,
          createdAt: '2026-11-18T09:00:00Z',
          updatedAt: '2026-11-18T09:00:00Z',
        });
      }),
      http.post('/api/v1/customers/me/requests/:id/request-publication', () => {
        postingFeeCalled = true;
        return HttpResponse.json({}, { status: 500 });
      }),
      http.get('/api/v1/customers/me/requests/:id/posting-fee', () => {
        postingFeeCalled = true;
        return HttpResponse.json({}, { status: 500 });
      }),
      http.get('/api/v1/customers/me/requests/req-direct-101', () =>
        HttpResponse.json<CustomerServiceRequestResponse>({
          id: 'req-direct-101',
          type: 'DIRECT_INVITATION',
          status: 'OPEN',
          categoryId: SUB_PIPE_ID,
          providerId: PROVIDER_ID,
          invitationStatus: 'PENDING',
          description: 'Kitchen Sink Pipe Leak Repair — Under-sink pipe is leaking continuously.',
          generalArea: 'Bole',
          exactLocation: 'Cameroon St., near Bole Medhanialem, House 412',
          preferredDate: '2026-11-24',
          preferredStartTime: '09:00',
          preferredEndTime: '12:00',
          budgetMin: 500,
          budgetMax: 900.5,
          urgency: 'URGENT',
          specialInstructions: 'Compound gate is brown metal.',
          postingFeeRequired: false,
          published: true,
          attachments: [],
          cancelledAt: null,
          createdAt: '2026-11-18T09:00:00Z',
          updatedAt: '2026-11-18T09:00:00Z',
        }),
      ),
      http.get('/api/v1/customers/me/requests/req-direct-101/proposals', () =>
        HttpResponse.json([]),
      ),
    );

    const { user, container } = renderAppAt(`/customer/requests/invite/${PROVIDER_ID}`, {
      authResponse: makeCustomerAuth(),
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: /invite provider/i }),
    ).toBeInTheDocument();

    // Unrated provider MUST display "Unrated / New", never fabricated 0.0
    expect(screen.getByText(/unrated \/ new/i)).toBeInTheDocument();
    expect(screen.queryByText('0.0')).not.toBeInTheDocument();

    // Readiness banner distinguishes eligibility while keeping form actionable
    const readiness = screen.getByRole('region', { name: /account readiness/i });
    expect(within(readiness).getByText(/marketplace verification pending/i)).toBeInTheDocument();

    // Verify Direct Invitation copy & zero excluded escrow/instant-booking-fee copy
    expect(screen.getAllByText(/no posting fee/i).length).toBeGreaterThanOrEqual(1);
    expect(container.textContent ?? '').not.toMatch(/escrow|wallet|payout/i);

    await user.selectOptions(screen.getByLabelText(/subcategory/i), SUB_PIPE_ID);
    await user.type(
      screen.getByLabelText(/job summary/i),
      'Kitchen Sink Pipe Leak Repair',
    );
    await user.type(
      screen.getByLabelText(/detailed scope of work/i),
      'Under-sink drainage pipe is leaking under pressure into lower cabinet.',
    );
    await user.type(screen.getByLabelText(/preferred service date/i), '2026-11-24');
    await user.type(screen.getByLabelText(/preferred start time/i), '09:00');
    await user.type(screen.getByLabelText(/preferred end time/i), '12:00');
    await user.type(screen.getByLabelText(/minimum budget/i), '500');
    await user.type(screen.getByLabelText(/maximum budget/i), '900.50');
    await user.selectOptions(screen.getByLabelText(/service area \(sub-city\)/i), 'Bole');
    await user.type(
      screen.getByLabelText(/exact street & building address/i),
      'Cameroon St., near Bole Medhanialem, House 412',
    );
    await user.type(
      screen.getByLabelText(/additional instructions/i),
      'Compound gate is brown metal.',
    );

    await user.click(screen.getByRole('button', { name: /send invitation/i }));

    await waitFor(() => {
      expect(capturedCreateBody).not.toBeNull();
    });

    expect(capturedCreateBody).toMatchObject({
      type: 'DIRECT_INVITATION',
      providerId: PROVIDER_ID,
      categoryId: SUB_PIPE_ID,
      generalArea: 'Bole',
      exactLocation: 'Cameroon St., near Bole Medhanialem, House 412',
      preferredDate: '2026-11-24',
      preferredStartTime: '09:00',
      preferredEndTime: '12:00',
      budgetMin: 500,
      budgetMax: 900.5,
      specialInstructions: 'Compound gate is brown metal.',
    });
    expect(capturedCreateBody).not.toHaveProperty('title');
    expect(String(capturedCreateBody!.description)).toContain('Kitchen Sink Pipe Leak Repair');
    expect(postingFeeCalled).toBe(false);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/customer/requests/req-direct-101');
    });
  });

  it('validates paired time window (both supplied, start < end) and decimal-safe ETB budgetMin <= budgetMax before calling API', async () => {
    let postCalled = false;

    server.use(
      http.get('/api/v1/customers/me/onboarding', () => HttpResponse.json(makeOnboarding())),
      http.get(`/api/v1/providers/${PROVIDER_ID}`, () =>
        HttpResponse.json(makeProvider({ averageRating: 4.8, ratingCount: 24 })),
      ),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.post('/api/v1/customers/me/requests', () => {
        postCalled = true;
        return HttpResponse.json({}, { status: 200 });
      }),
    );

    const { user } = renderAppAt(`/customer/requests/invite/${PROVIDER_ID}`, {
      authResponse: makeCustomerAuth(),
    });

    await screen.findByRole('heading', { level: 1, name: /invite provider/i });

    await user.type(
      screen.getByLabelText(/detailed scope of work/i),
      'Under-sink drainage pipe leak requires urgent seal replacement.',
    );
    await user.type(screen.getByLabelText(/preferred service date/i), '2026-11-24');
    await user.selectOptions(screen.getByLabelText(/service area \(sub-city\)/i), 'Bole');
    await user.type(
      screen.getByLabelText(/exact street & building address/i),
      'Cameroon St., House 412',
    );

    // 1. Only start time supplied without end time
    await user.type(screen.getByLabelText(/preferred start time/i), '14:00');
    await user.click(screen.getByRole('button', { name: /send invitation/i }));
    expect(
      await screen.findByText(/provide both preferred start time and end time/i),
    ).toBeInTheDocument();
    expect(postCalled).toBe(false);

    // 2. End time earlier than start time
    await user.type(screen.getByLabelText(/preferred end time/i), '10:00');
    await user.click(screen.getByRole('button', { name: /send invitation/i }));
    expect(await screen.findByText(/start time must be earlier than end time/i)).toBeInTheDocument();
    expect(postCalled).toBe(false);

    // Fix time window, test budgetMin > budgetMax
    await user.clear(screen.getByLabelText(/preferred end time/i));
    await user.type(screen.getByLabelText(/preferred end time/i), '16:00');
    await user.type(screen.getByLabelText(/minimum budget/i), '1200.50');
    await user.type(screen.getByLabelText(/maximum budget/i), '900.25');
    await user.click(screen.getByRole('button', { name: /send invitation/i }));
    expect(
      await screen.findByText(/minimum budget cannot exceed maximum budget/i),
    ).toBeInTheDocument();
    expect(postCalled).toBe(false);
  });

  it('uploads attachments via multipart part "file" without manual Content-Type and preserves created request on partial upload failure', async () => {
    let createCalls = 0;
    let uploadAttempt = 0;
    let uploadContentType = '';
    let hasFilePart = false;

    server.use(
      http.get('/api/v1/customers/me/onboarding', () => HttpResponse.json(makeOnboarding())),
      http.get(`/api/v1/providers/${PROVIDER_ID}`, () =>
        HttpResponse.json(makeProvider({ averageRating: 4.8, ratingCount: 24 })),
      ),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.post('/api/v1/customers/me/requests', () => {
        createCalls += 1;
        return HttpResponse.json<CustomerServiceRequestResponse>({
          id: 'req-attach-55',
          type: 'DIRECT_INVITATION',
          status: 'OPEN',
          categoryId: CAT_PLUMBING_ID,
          providerId: PROVIDER_ID,
          invitationStatus: 'PENDING',
          description: 'Pipe leak behind kitchen wall needing camera diagnostic.',
          generalArea: 'Bole',
          exactLocation: 'Bole Atlas Road, Building 7',
          preferredDate: '2026-11-24',
          preferredStartTime: null,
          preferredEndTime: null,
          budgetMin: null,
          budgetMax: null,
          urgency: 'NORMAL',
          specialInstructions: null,
          postingFeeRequired: false,
          published: true,
          attachments: [],
          cancelledAt: null,
          createdAt: '2026-11-18T09:00:00Z',
          updatedAt: '2026-11-18T09:00:00Z',
        });
      }),
      http.post('/api/v1/customers/me/requests/req-attach-55/attachments', async ({ request }) => {
        uploadAttempt += 1;
        uploadContentType = request.headers.get('Content-Type') ?? '';
        const fd = await request.formData();
        hasFilePart = fd.get('file') instanceof File;

        if (uploadAttempt === 1) {
          return HttpResponse.json(
            {
              title: 'Upload Failed',
              status: 413,
              detail: 'Temporary upload error for attachment.',
              code: 'UPLOAD_TOO_LARGE',
              requestId: 'req-up-413',
            },
            { status: 413, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }

        return HttpResponse.json<RequestAttachmentResponse>({
          id: 'att-55-1',
          originalFilename: 'leak.png',
          contentType: 'image/png',
          sizeBytes: 4,
          downloadPath: '/api/v1/requests/attachments/att-55-1/content',
          uploadedAt: '2026-11-18T09:05:00Z',
        });
      }),
      http.get('/api/v1/customers/me/requests/req-attach-55', () =>
        HttpResponse.json<CustomerServiceRequestResponse>({
          id: 'req-attach-55',
          type: 'DIRECT_INVITATION',
          status: 'OPEN',
          categoryId: CAT_PLUMBING_ID,
          providerId: PROVIDER_ID,
          invitationStatus: 'PENDING',
          description: 'Pipe leak behind kitchen wall needing camera diagnostic.',
          generalArea: 'Bole',
          exactLocation: 'Bole Atlas Road, Building 7',
          preferredDate: '2026-11-24',
          preferredStartTime: null,
          preferredEndTime: null,
          budgetMin: null,
          budgetMax: null,
          urgency: 'NORMAL',
          specialInstructions: null,
          postingFeeRequired: false,
          published: true,
          attachments: [
            {
              id: 'att-55-1',
              originalFilename: 'leak.png',
              contentType: 'image/png',
              sizeBytes: 4,
              downloadPath: '/api/v1/requests/attachments/att-55-1/content',
              uploadedAt: '2026-11-18T09:05:00Z',
            },
          ],
          cancelledAt: null,
          createdAt: '2026-11-18T09:00:00Z',
          updatedAt: '2026-11-18T09:05:00Z',
        }),
      ),
      http.get('/api/v1/customers/me/requests/req-attach-55/proposals', () =>
        HttpResponse.json([]),
      ),
      http.get('/api/v1/requests/attachments/att-55-1/content', () =>
        new HttpResponse(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        }),
      ),
    );

    const { user } = renderAppAt(`/customer/requests/invite/${PROVIDER_ID}`, {
      authResponse: makeCustomerAuth(),
    });

    await screen.findByRole('heading', { level: 1, name: /invite provider/i });

    await user.type(
      screen.getByLabelText(/detailed scope of work/i),
      'Pipe leak behind kitchen wall needing camera diagnostic.',
    );
    await user.type(screen.getByLabelText(/preferred service date/i), '2026-11-24');
    await user.selectOptions(screen.getByLabelText(/service area \(sub-city\)/i), 'Bole');
    await user.type(
      screen.getByLabelText(/exact street & building address/i),
      'Bole Atlas Road, Building 7',
    );

    const pngFile = new File([new Uint8Array([137, 80, 78, 71])], 'leak.png', {
      type: 'image/png',
    });
    await user.upload(screen.getByLabelText(/attach photos or documents/i), pngFile);

    await user.click(screen.getByRole('button', { name: /send invitation/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('UPLOAD_TOO_LARGE');
    expect(alert).toHaveTextContent('req-up-413');
    expect(createCalls).toBe(1);
    expect(hasFilePart).toBe(true);
    expect(uploadContentType).toContain('multipart/form-data; boundary=');

    // Retry uploading remaining attachments does NOT re-create the request
    await user.click(screen.getByRole('button', { name: /retry failed uploads/i }));

    await waitFor(() => {
      expect(window.location.pathname).toBe('/customer/requests/req-attach-55');
    });
    expect(createCalls).toBe(1);
  });

  it('supports optional advisory AI suggestion and surfaces ProblemAlert on documented backend error codes', async () => {
    const errorCases = [
      { code: 'CUSTOMER_NOT_MARKETPLACE_ELIGIBLE', status: 403, reqId: 'err-cust-elig' },
      { code: 'PROVIDER_NOT_MARKETPLACE_ELIGIBLE', status: 400, reqId: 'err-prov-elig' },
      { code: 'PROVIDER_NOT_PUBLICLY_AVAILABLE', status: 404, reqId: 'err-prov-pub' },
      { code: 'CATEGORY_INACTIVE', status: 400, reqId: 'err-cat-inact' },
      { code: 'INVALID_BUDGET_RANGE', status: 400, reqId: 'err-budget' },
      { code: 'INVALID_SERVICE_DATE', status: 400, reqId: 'err-date' },
    ];
    let errorIdx = 0;

    server.use(
      http.get('/api/v1/customers/me/onboarding', () => HttpResponse.json(makeOnboarding())),
      http.get(`/api/v1/providers/${PROVIDER_ID}`, () =>
        HttpResponse.json(makeProvider({ averageRating: 4.8, ratingCount: 24 })),
      ),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.post('/api/v1/customers/me/category-suggestions', async () => {
        await delay(15);
        return HttpResponse.json<CategorySuggestionResponse>({
          advisory: true,
          suggestedCategoryId: SUB_PIPE_ID,
          name: { en: 'Pipe Repair & Leak Detection', am: 'የቧንቧ ጥገና' },
          confidence: 0.92,
          explanation: 'Matches kitchen sink pipe leak description.',
        });
      }),
      http.post('/api/v1/customers/me/requests', () => {
        const current = errorCases[errorIdx]!;
        errorIdx += 1;
        return HttpResponse.json(
          {
            title: 'Request Rejected',
            status: current.status,
            detail: `Rejected with ${current.code}`,
            code: current.code,
            requestId: current.reqId,
          },
          { status: current.status, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
    );

    const { user } = renderAppAt(`/customer/requests/invite/${PROVIDER_ID}`, {
      authResponse: makeCustomerAuth(),
    });

    await screen.findByRole('heading', { level: 1, name: /invite provider/i });

    await user.type(
      screen.getByLabelText(/detailed scope of work/i),
      'Water leaking under kitchen sink trap and isolating valve.',
    );
    await user.click(screen.getByRole('button', { name: /suggest category/i }));

    expect(await screen.findByText(/advisory suggestion/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /accept suggestion/i }));

    await user.type(screen.getByLabelText(/preferred service date/i), '2026-11-24');
    await user.selectOptions(screen.getByLabelText(/service area \(sub-city\)/i), 'Bole');
    await user.type(
      screen.getByLabelText(/exact street & building address/i),
      'Cameroon St., House 412',
    );

    for (const expected of errorCases) {
      await user.click(screen.getByRole('button', { name: /send invitation/i }));
      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(expected.code);
      expect(alert).toHaveTextContent(expected.reqId);
    }
  });
});
