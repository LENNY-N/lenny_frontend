import type { Page } from '@playwright/test';
import type {
  AccountResponse,
  AdminAccountResponse,
  AdminActivityEvent,
  AdminDashboardMetrics,
  AdminFeedbackResponse,
  AuthResponse,
  BlockResponse,
  CategoryResponse,
  CategorySuggestionResponse,
  ChangeAccountStatusRequest,
  ConfirmBookingRequest,
  ContactVerificationResponse,
  ConversationResponse,
  CreateBlockRequest,
  CreateCategoryRequest,
  CreateConversationRequest,
  CreateReportRequest,
  CreateServiceRequestRequest,
  CreateSupportCaseRequest,
  CustomerBookingResponse,
  CustomerOnboardingStatusResponse,
  CustomerProfileRequest,
  CustomerProfileResponse,
  CustomerProposalResponse,
  CustomerServiceRequestResponse,
  DistrictResponse,
  ExternalIdentityResponse,
  FeedbackResponse,
  InvitationStateResponse,
  MessageResponse,
  ModerateFeedbackRequest,
  NotificationResponse,
  PageResponse,
  PaymentNextActionResponse,
  PhoneOtpRequestedResponse,
  PostingFeePaymentResponse,
  PostingFeeStatusResponse,
  PreferencesResponse,
  ProposalResponse,
  ProviderAvailabilityRequest,
  ProviderAvailabilityResponse,
  ProviderBookingResponse,
  ProviderCategoriesRequest,
  ProviderInvitationResponse,
  ProviderJobResponse,
  ProviderOnboardingStatusResponse,
  ProviderProfileRequest,
  ProviderProfileResponse,
  PublicProviderResponse,
  PublicProviderReviewResponse,
  ReportResponse,
  RequestAttachmentResponse,
  ReviewReportRequest,
  ReviewSupportCaseRequest,
  SendMessageRequest,
  SubmitFeedbackRequest,
  SubmitProposalRequest,
  SupportCaseResponse,
  UpdateCategoryRequest,
  UpdatePreferencesRequest,
  UpdateServiceRequestRequest,
  VerificationDecisionRequest,
  VerificationResponse,
  VerificationSummaryResponse,
} from '../../../src/api/types';

export const E2E_CATEGORIES: CategoryResponse[] = [
  {
    id: 'cat-1111-1111-1111-111111111111',
    name: { en: 'Plumbing', am: 'የቧንቧ ስራ' },
    description: 'Pipe repair, leak detection, and fixture installation.',
    parentId: null,
    active: true,
    subcategories: [
      {
        id: 'sub-1111-1111-1111-111111111111',
        name: { en: 'Pipe Repair', am: 'የቧንቧ ጥገና' },
        description: null,
        parentId: 'cat-1111-1111-1111-111111111111',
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
    id: 'cat-2222-2222-2222-222222222222',
    name: { en: 'Electrical', am: 'የኤሌክትሪክ ስራ' },
    description: 'Residential wiring, breaker panels, and lighting.',
    parentId: null,
    active: true,
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 'cat-3333-3333-3333-333333333333',
    name: { en: 'House Cleaning', am: 'የቤት ጽዳት' },
    description: 'Residential deep cleaning and regular upkeep.',
    parentId: null,
    active: true,
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 'cat-4444-4444-4444-444444444444',
    name: { en: 'Carpentry', am: 'የእንጨት ስራ' },
    description: 'Cabinets, doors, and furniture repairs.',
    parentId: null,
    active: true,
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 'cat-5555-5555-5555-555555555555',
    name: { en: 'Appliance Repair', am: 'የቤት መገልገያ ጥገና' },
    description: 'Washer, fridge, and stove diagnostics.',
    parentId: null,
    active: true,
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 'cat-6666-6666-6666-666666666666',
    name: { en: 'Painting', am: 'የቀለም ስራ' },
    description: 'Interior and exterior residential painting.',
    parentId: null,
    active: true,
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
];

export const E2E_DISTRICTS: DistrictResponse[] = [
  { id: 'arada', name: 'Arada', city: 'Addis Ababa' },
  { id: 'addis-ketema', name: 'Addis Ketema', city: 'Addis Ababa' },
  { id: 'akaky-kaliti', name: 'Akaky Kaliti', city: 'Addis Ababa' },
  { id: 'bole', name: 'Bole', city: 'Addis Ababa' },
  { id: 'gullele', name: 'Gullele', city: 'Addis Ababa' },
  { id: 'kirkos', name: 'Kirkos', city: 'Addis Ababa' },
  { id: 'kolfe-keranio', name: 'Kolfe Keranio', city: 'Addis Ababa' },
  { id: 'lemi-kura', name: 'Lemi Kura', city: 'Addis Ababa' },
  { id: 'lideta', name: 'Lideta', city: 'Addis Ababa' },
  { id: 'nifas-silk-lafto', name: 'Nifas Silk-Lafto', city: 'Addis Ababa' },
  { id: 'yeka', name: 'Yeka', city: 'Addis Ababa' },
];

export const E2E_PROVIDERS: PublicProviderResponse[] = [
  {
    providerId: '11111111-1111-1111-1111-111111111111',
    available: true,
    availability: [
      { dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '17:00' },
      { dayOfWeek: 'WEDNESDAY', startTime: '10:00', endTime: '15:00' },
    ],
    averageRating: 4.8,
    ratingCount: 24,
    categories: [E2E_CATEGORIES[0]!],
    experienceYears: 5,
    portfolioSummary: '40+ residential sink, pipe, and water-tank installations across Bole and CMC.',
    pricingSummary: 'ETB 500 / service call',
    professionalDescription:
      'Experienced plumber specializing in residential plumbing repairs, leak detection, and fixture installation across Addis Ababa.',
    profilePhotoAvailable: false,
    profilePhotoUrl: null,
    profileUpdatedAt: '2026-11-15T09:00:00Z',
    serviceArea: 'Bole',
    skills: ['Pipe Repair', 'Leak Detection', 'Sink Installation'],
    verificationApproved: true,
  },
  {
    providerId: '22222222-2222-2222-2222-222222222222',
    available: true,
    availability: [{ dayOfWeek: 'TUESDAY', startTime: '08:30', endTime: '16:30' }],
    averageRating: null,
    ratingCount: 0,
    categories: [E2E_CATEGORIES[0]!, E2E_CATEGORIES[1]!],
    experienceYears: 4,
    portfolioSummary: 'Concealed bathroom pipe replacements and residential electrical diagnostics.',
    pricingSummary: 'ETB 450 / inspection',
    professionalDescription:
      'Detail-focused technician handling residential pipe balancing and emergency leak remediation in Bole and Yeka.',
    profilePhotoAvailable: false,
    profilePhotoUrl: null,
    profileUpdatedAt: '2026-11-14T09:00:00Z',
    serviceArea: 'Bole',
    skills: ['Water Pressure Balancing', 'Drainage Clearing'],
    verificationApproved: true,
  },
  {
    providerId: '33333333-3333-3333-3333-333333333333',
    available: false,
    availability: [{ dayOfWeek: 'FRIDAY', startTime: '09:00', endTime: '14:00' }],
    averageRating: 4.9,
    ratingCount: 18,
    categories: [E2E_CATEGORIES[1]!],
    experienceYears: 7,
    portfolioSummary: 'Commercial and residential breaker panel upgrades in Yeka.',
    pricingSummary: 'ETB 600 / callout',
    professionalDescription: 'Licensed residential electrician serving Yeka and Kirkos.',
    profilePhotoAvailable: false,
    profilePhotoUrl: null,
    profileUpdatedAt: '2026-11-13T09:00:00Z',
    serviceArea: 'Yeka',
    skills: ['Wiring', 'Breaker Panels', 'Lighting Installation'],
    verificationApproved: true,
  },
];

const REVIEWS_BY_PROVIDER: Record<string, PublicProviderReviewResponse[]> = {
  '11111111-1111-1111-1111-111111111111': [
    {
      id: 'rev-e2e-1',
      rating: 5,
      comment: 'Arrived on time and repaired the kitchen sink professionally.',
      reviewerLabel: 'Verified customer',
      createdAt: '2026-11-10T10:00:00Z',
    },
    {
      id: 'rev-e2e-2',
      rating: 5,
      comment: 'Fast response to an urgent pipe leak in Bole.',
      reviewerLabel: 'Verified customer',
      createdAt: '2026-11-04T10:00:00Z',
    },
  ],
};

function makeAccount(email: string, roles: AccountResponse['roles']): AccountResponse {
  return {
    id: roles.includes('ADMIN') ? 'acc-admin-e2e-0001' : 'acc-e2e-0001',
    email,
    phone: null,
    status: 'ACTIVE',
    roles,
    contactVerification: { emailVerified: true, phoneVerified: false },
    marketplaceVerifications: [{ role: roles[0] ?? 'CUSTOMER', status: 'PENDING' }],
    createdAt: '2026-11-18T07:00:00Z',
    updatedAt: '2026-11-18T07:00:00Z',
  };
}

const PNG_1X1_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

export interface MockPostingFeeState extends PostingFeeStatusResponse {
  pollCount?: number;
  autoPublishAfterPolls?: number;
  nextAction?: PaymentNextActionResponse | null;
}

export interface MockCustomerApiState {
  profile: CustomerProfileResponse | null;
  onboarding: CustomerOnboardingStatusResponse;
  verification: VerificationResponse;
  requests: CustomerServiceRequestResponse[];
  bookings: CustomerBookingResponse[];
  notifications: NotificationResponse[];
  proposalsByRequestId: Record<string, CustomerProposalResponse[]>;
  postingFeeByRequestId: Record<string, MockPostingFeeState>;
}

export interface MockProviderApiState {
  profile: ProviderProfileResponse | null;
  categories: CategoryResponse[];
  onboarding: ProviderOnboardingStatusResponse;
  verification: VerificationResponse;
  availability: ProviderAvailabilityResponse;
  bookings: ProviderBookingResponse[];
  invitations: ProviderInvitationResponse[];
  openJobs: ProviderJobResponse[];
  proposals: ProposalResponse[];
}

export interface MockSharedApiState {
  conversations: ConversationResponse[];
  messagesByConversationId: Record<string, MessageResponse[]>;
  preferences: PreferencesResponse;
  supportCases: SupportCaseResponse[];
  reports: ReportResponse[];
  blocks: BlockResponse[];
}

export interface MockAdminApiState {
  dashboard: AdminDashboardMetrics;
  auditEvents: AdminActivityEvent[];
  verifications: VerificationResponse[];
  accountStatusesById: Record<string, AdminAccountResponse>;
  supportCases: SupportCaseResponse[];
  reports: ReportResponse[];
  feedback: AdminFeedbackResponse[];
  categories: CategoryResponse[];
}

export interface MockApiOptions {
  customerState?: Partial<MockCustomerApiState>;
  providerState?: Partial<MockProviderApiState>;
  sharedState?: Partial<MockSharedApiState>;
  adminState?: Partial<MockAdminApiState>;
  aiSuggestionMode?: 'success' | 'unavailable' | 'invalid';
}

/**
 * Seeds an authenticated Admin session in `window.sessionStorage` before page navigation.
 */
export async function seedAdminSession(
  page: Page,
  email = 'admin@lenny.et',
): Promise<AuthResponse> {
  const auth: AuthResponse = {
    tokenType: 'Bearer',
    accessToken: 'e2e-admin-jwt',
    accessTokenExpiresAt: '2026-12-01T00:00:00Z',
    refreshToken: 'e2e-admin-ref',
    refreshTokenExpiresAt: '2026-12-30T00:00:00Z',
    user: makeAccount(email, ['ADMIN']),
  };

  await page.addInitScript((sessionData) => {
    window.sessionStorage.setItem(
      'lenny.web.auth.session',
      JSON.stringify({
        accessToken: sessionData.accessToken,
        accessTokenExpiresAt: sessionData.accessTokenExpiresAt,
        refreshToken: sessionData.refreshToken,
        refreshTokenExpiresAt: sessionData.refreshTokenExpiresAt,
        user: sessionData.user,
      }),
    );
  }, auth);

  return auth;
}

/**
 * Seeds an authenticated Service Provider session in `window.sessionStorage` before page navigation.
 */
export async function seedProviderSession(
  page: Page,
  email = 'abebe.provider@example.test',
): Promise<AuthResponse> {
  const auth: AuthResponse = {
    tokenType: 'Bearer',
    accessToken: 'e2e-prov-jwt',
    accessTokenExpiresAt: '2026-12-01T00:00:00Z',
    refreshToken: 'e2e-prov-ref',
    refreshTokenExpiresAt: '2026-12-30T00:00:00Z',
    user: makeAccount(email, ['SERVICE_PROVIDER']),
  };

  await page.addInitScript((sessionData) => {
    window.sessionStorage.setItem(
      'lenny.web.auth.session',
      JSON.stringify({
        accessToken: sessionData.accessToken,
        accessTokenExpiresAt: sessionData.accessTokenExpiresAt,
        refreshToken: sessionData.refreshToken,
        refreshTokenExpiresAt: sessionData.refreshTokenExpiresAt,
        user: sessionData.user,
      }),
    );
  }, auth);

  return auth;
}

/**
 * Seeds an authenticated session in `window.sessionStorage` before page navigation.
 */
export async function seedCustomerSession(
  page: Page,
  email = 'sara.tadesse@example.test',
): Promise<AuthResponse> {
  const auth: AuthResponse = {
    tokenType: 'Bearer',
    accessToken: 'e2e-cust-jwt',
    accessTokenExpiresAt: '2026-12-01T00:00:00Z',
    refreshToken: 'e2e-cust-ref',
    refreshTokenExpiresAt: '2026-12-30T00:00:00Z',
    user: makeAccount(email, ['CUSTOMER']),
  };

  await page.addInitScript((sessionData) => {
    window.sessionStorage.setItem(
      'lenny.web.auth.session',
      JSON.stringify({
        accessToken: sessionData.accessToken,
        accessTokenExpiresAt: sessionData.accessTokenExpiresAt,
        refreshToken: sessionData.refreshToken,
        refreshTokenExpiresAt: sessionData.refreshTokenExpiresAt,
        user: sessionData.user,
      }),
    );
  }, auth);

  return auth;
}

/**
 * Installs deterministic Playwright network handlers for Public Web, Auth, and Customer Slice 2 `/api/v1/**` calls.
 */
export async function mockPublicApi(page: Page, options: MockApiOptions = {}) {
  const state: MockCustomerApiState = {
    profile:
      options.customerState?.profile !== undefined
        ? options.customerState.profile
        : {
            accountId: 'acc-e2e-0001',
            email: 'sara.tadesse@example.test',
            emailVerified: true,
            fullName: 'Sara Tadesse',
            phone: '+251911234567',
            phoneVerified: true,
            preferredLanguage: 'EN',
            profilePhotoUrl: null,
            serviceAreaId: 'bole',
            serviceAreaName: 'Bole',
            setupComplete: true,
            createdAt: '2026-11-10T08:00:00Z',
            updatedAt: '2026-11-18T07:00:00Z',
          },
    onboarding: options.customerState?.onboarding ?? {
      accountStatus: 'ACTIVE',
      role: 'CUSTOMER',
      setupStatus: 'COMPLETE',
      setupComplete: true,
      verificationStatus: 'PENDING',
      verificationSubmittedAt: null,
      marketplaceEligible: false,
      contactVerification: { emailVerified: true, phoneVerified: true },
      requirements: {
        fullNameProvided: true,
        preferredLanguageSelected: true,
        requiredContactVerified: true,
        serviceAreaSelected: true,
      },
    },
    verification: options.customerState?.verification ?? {
      id: 'ver-e2e-0001',
      subjectType: 'CUSTOMER',
      subjectUserId: 'acc-e2e-0001',
      status: 'PENDING',
      submittedAt: null,
      reviewedAt: null,
      reviewerAdminId: null,
      decisionReason: null,
      decisions: [],
      submissions: [],
      createdAt: '2026-11-10T08:00:00Z',
      updatedAt: '2026-11-10T08:00:00Z',
    },
    requests: options.customerState?.requests ?? [
      {
        id: 'req-e2e-0001',
        type: 'JOB_POSTING',
        status: 'OPEN',
        categoryId: 'cat-1111-1111-1111-111111111111',
        providerId: null,
        invitationStatus: null,
        description: 'Repair kitchen sink trap and replace flexible valve in Bole',
        generalArea: 'Bole',
        exactLocation: 'Bole Rwanda Street, Apt 4B',
        preferredDate: '2026-11-24',
        preferredStartTime: '09:00',
        preferredEndTime: '12:00',
        budgetMin: 600,
        budgetMax: 1200,
        urgency: 'NORMAL',
        specialInstructions: null,
        postingFeeRequired: true,
        published: true,
        attachments: [],
        cancelledAt: null,
        createdAt: '2026-11-17T08:00:00Z',
        updatedAt: '2026-11-17T08:00:00Z',
      },
    ],
    bookings: options.customerState?.bookings ?? [
      {
        id: 'book-e2e-0001',
        requestId: 'req-e2e-0002',
        proposalId: 'prop-e2e-0001',
        providerId: '11111111-1111-1111-1111-111111111111',
        status: 'CONFIRMED',
        agreedPrice: 1250,
        currency: 'ETB',
        description: 'Circuit breaker panel inspection and switch replacement',
        generalArea: 'Bole',
        exactLocation: 'Bole Medhanialem, House 12',
        scheduledStart: '2026-11-21T10:00:00+03:00',
        scheduledEnd: '2026-11-21T12:00:00+03:00',
        confirmedAt: '2026-11-17T11:00:00Z',
        startedAt: null,
        providerReportedCompleteAt: null,
        completedAt: null,
        cancelledAt: null,
        cancellationReason: null,
        statusHistory: [],
      },
    ],
    notifications: options.customerState?.notifications ?? [
      {
        id: 'notif-e2e-1',
        type: 'BOOKING_CONFIRMED',
        title: 'Booking confirmed',
        message: 'Electrical panel inspection is confirmed for Nov 21.',
        relatedEntityType: 'BOOKING',
        relatedEntityId: 'book-e2e-0001',
        createdAt: '2026-11-18T07:30:00Z',
        readAt: null,
      },
    ],
    proposalsByRequestId: options.customerState?.proposalsByRequestId ?? {
      'req-e2e-0001': [
        {
          proposal: {
            id: 'prop-e2e-open-1',
            requestId: 'req-e2e-0001',
            providerId: '11111111-1111-1111-1111-111111111111',
            status: 'PENDING',
            proposedPrice: 950,
            expectedTimeline: 'Tomorrow morning (2 hours)',
            providerMessage:
              'I can inspect the kitchen sink trap, replace the flexible supply valve, and pressure-test all joints.',
            conditions: 'Water shutoff valve access required inside lower cabinet.',
            rejectedAt: null,
            withdrawnAt: null,
            createdAt: '2026-11-18T06:00:00Z',
            updatedAt: '2026-11-18T06:00:00Z',
          },
          provider: {
            providerId: '11111111-1111-1111-1111-111111111111',
            experienceYears: 5,
            pricingSummary: 'ETB 500 / service call',
            professionalDescription:
              'Experienced plumber specializing in residential plumbing repairs, leak detection, and fixture installation across Addis Ababa.',
            profilePhotoAvailable: false,
            serviceArea: 'Bole',
            skills: ['Pipe Repair', 'Leak Detection', 'Sink Installation'],
          },
        },
        {
          proposal: {
            id: 'prop-e2e-open-2',
            requestId: 'req-e2e-0001',
            providerId: '22222222-2222-2222-2222-222222222222',
            status: 'PENDING',
            proposedPrice: 1100,
            expectedTimeline: 'Within 48 hours',
            providerMessage:
              'Available with replacement brass isolation valve and full drain seal kit.',
            conditions: null,
            rejectedAt: null,
            withdrawnAt: null,
            createdAt: '2026-11-18T07:15:00Z',
            updatedAt: '2026-11-18T07:15:00Z',
          },
          provider: {
            providerId: '22222222-2222-2222-2222-222222222222',
            experienceYears: 4,
            pricingSummary: 'ETB 450 / inspection',
            professionalDescription:
              'Detail-focused technician handling residential pipe balancing and emergency leak remediation in Bole and Yeka.',
            profilePhotoAvailable: false,
            serviceArea: 'Bole',
            skills: ['Water Pressure Balancing', 'Drainage Clearing'],
          },
        },
      ],
    },
    postingFeeByRequestId: options.customerState?.postingFeeByRequestId ?? {},
  };

  const providerState: MockProviderApiState = {
    profile:
      options.providerState?.profile !== undefined
        ? options.providerState.profile
        : {
            accountId: 'acc-e2e-0001',
            email: 'abebe.provider@example.test',
            emailVerified: true,
            fullName: 'Abebe Alemayehu',
            phone: '+251911234567',
            phoneVerified: true,
            experienceYears: 5,
            pricingSummary: 'Pipe leak repair from ETB 500; Fixture installation from ETB 800.',
            professionalDescription:
              'Experienced residential plumber specializing in PPR piping, leak repairs, and fixtures across Bole.',
            portfolioSummary: '40+ residential plumbing installations across Bole and Yeka.',
            profilePhotoAvailable: false,
            profilePhotoUrl: null,
            serviceArea: 'Bole',
            setupComplete: true,
            skills: ['Leak Repair', 'Pipe Installation'],
            createdAt: '2026-11-10T08:00:00Z',
            updatedAt: '2026-11-18T07:00:00Z',
          },
    categories: options.providerState?.categories ?? [E2E_CATEGORIES[0]!],
    onboarding: options.providerState?.onboarding ?? {
      accountStatus: 'ACTIVE',
      role: 'SERVICE_PROVIDER',
      setupStatus: 'COMPLETE',
      setupComplete: true,
      verificationStatus: 'PENDING',
      verificationSubmittedAt: null,
      marketplaceEligible: false,
      contactVerification: { emailVerified: true, phoneVerified: true },
      requirements: {
        fullNameProvided: true,
        professionalProfileProvided: true,
        requiredContactVerified: true,
      },
    },
    verification: options.providerState?.verification ?? {
      id: 'ver-prov-e2e-0001',
      subjectType: 'PROVIDER',
      subjectUserId: 'acc-e2e-0001',
      status: 'PENDING',
      submittedAt: null,
      reviewedAt: null,
      reviewerAdminId: null,
      decisionReason: null,
      decisions: [],
      submissions: [],
      createdAt: '2026-11-10T08:00:00Z',
      updatedAt: '2026-11-10T08:00:00Z',
    },
    availability: options.providerState?.availability ?? {
      available: false,
      ranges: [],
      updatedAt: null,
    },
    bookings: options.providerState?.bookings ?? [
      {
        id: 'book-prov-e2e-1',
        requestId: 'req-prov-booked-1',
        proposalId: 'prop-prov-booked-1',
        providerId: 'acc-e2e-0001',
        customerId: 'acc-cust-e2e-1',
        customerPhone: '+251911000111',
        status: 'IN_PROGRESS',
        agreedPrice: 1200,
        currency: 'ETB',
        description: 'Kitchen Sink Leak Repair',
        generalArea: 'Bole',
        exactLocation: 'Bole Rwanda Street, Apt 2B',
        scheduledStart: '2026-11-20T09:00:00+03:00',
        scheduledEnd: '2026-11-20T12:00:00+03:00',
        confirmedAt: '2026-11-17T09:00:00Z',
        startedAt: '2026-11-20T09:05:00+03:00',
        providerReportedCompleteAt: null,
        completedAt: null,
        cancelledAt: null,
        cancellationReason: null,
        statusHistory: [],
      },
      {
        id: 'book-prov-e2e-2',
        requestId: 'req-prov-booked-2',
        proposalId: 'prop-prov-booked-2',
        providerId: 'acc-e2e-0001',
        customerId: 'acc-cust-e2e-2',
        customerPhone: '+251911000222',
        status: 'CONFIRMED',
        agreedPrice: 2500,
        currency: 'ETB',
        description: 'Bathroom Pipe Installation',
        generalArea: 'Yeka',
        exactLocation: 'Yeka CMC Sector 3, House 14',
        scheduledStart: '2026-11-22T10:00:00+03:00',
        scheduledEnd: '2026-11-22T14:00:00+03:00',
        confirmedAt: '2026-11-18T08:00:00Z',
        startedAt: null,
        providerReportedCompleteAt: null,
        completedAt: null,
        cancelledAt: null,
        cancellationReason: null,
        statusHistory: [],
      },
    ],
    invitations: options.providerState?.invitations ?? [
      {
        invitationId: 'inv-e2e-1',
        requestId: 'req-inv-e2e-1',
        categoryId: 'cat-1111-1111-1111-111111111111',
        invitationStatus: 'PENDING',
        description: 'Kitchen Tap Replacement & Supply Valve',
        generalArea: 'Yeka',
        preferredDate: '2026-11-25',
        preferredStartTime: '09:00',
        preferredEndTime: '11:30',
        budgetMin: 900,
        budgetMax: 1300,
        urgency: 'NORMAL',
        specialInstructions: 'Compound gate is dark green; please bring Teflon seal tape.',
        attachments: [],
        createdAt: '2026-11-18T08:00:00Z',
      },
    ],
    openJobs: options.providerState?.openJobs ?? [
      {
        requestId: 'job-e2e-1',
        categoryId: 'sub-1111-1111-1111-111111111111',
        description:
          'Water is leaking from the pipe near the bathroom sink. An isolator valve is located outside.',
        generalArea: 'Nifas Silk-Lafto',
        preferredDate: '2026-11-24',
        preferredStartTime: '10:00',
        preferredEndTime: '13:00',
        budgetMin: 1200,
        budgetMax: 1500,
        urgency: 'URGENT',
        specialInstructions: 'Bring 1/2 inch PPR connectors and seal tape.',
        attachments: [
          {
            id: 'att-e2e-job-1',
            originalFilename: 'pipe_joint_corrosion.png',
            contentType: 'image/png',
            sizeBytes: 2048,
            downloadPath: '/api/v1/requests/attachments/att-e2e-job-1/content',
            uploadedAt: '2026-11-18T08:00:00Z',
          },
        ],
        publishedAt: '2026-11-18T08:00:00Z',
      },
    ],
    proposals: options.providerState?.proposals ?? [],
  };

  const sharedState: MockSharedApiState = {
    conversations: options.sharedState?.conversations ?? [
      {
        id: 'conv-e2e-0001',
        customerId: 'acc-e2e-0001',
        providerId: '11111111-1111-1111-1111-111111111111',
        bookingId: 'book-e2e-0001',
        requestId: 'req-e2e-0002',
        state: 'ACTIVE',
        createdAt: '2026-11-17T11:30:00Z',
        lastActivityAt: '2026-11-18T08:15:00Z',
      },
    ],
    messagesByConversationId: options.sharedState?.messagesByConversationId ?? {
      'conv-e2e-0001': [
        {
          id: 'msg-e2e-2',
          conversationId: 'conv-e2e-0001',
          senderAccountId: '11111111-1111-1111-1111-111111111111',
          body: 'I will bring diagnostic testing gear for the breaker panel.',
          sentAt: '2026-11-18T08:15:00Z',
          readAt: null,
        },
        {
          id: 'msg-e2e-1',
          conversationId: 'conv-e2e-0001',
          senderAccountId: 'acc-e2e-0001',
          body: 'Confirmed for Saturday 10:00 AM.',
          sentAt: '2026-11-18T08:00:00Z',
          readAt: '2026-11-18T08:05:00Z',
        },
      ],
    },
    preferences: options.sharedState?.preferences ?? {
      preferredLanguage: 'EN',
      marketplaceNotificationsEnabled: true,
      communicationNotificationsEnabled: true,
      supportNotificationsEnabled: true,
      updatedAt: '2026-11-18T08:00:00Z',
    },
    supportCases: options.sharedState?.supportCases ?? [
      {
        id: 'sup-e2e-1042',
        creatorAccountId: 'acc-e2e-0001',
        type: 'BOOKING_DISPUTE',
        status: 'IN_REVIEW',
        description: 'Valve inspection follow-up requested after installation.',
        bookingId: 'book-e2e-0001',
        requestId: null,
        assignedAdminId: null,
        internalNote: null,
        resolutionOutcome: null,
        resolvedAt: null,
        createdAt: '2026-11-17T09:00:00Z',
        updatedAt: '2026-11-18T08:00:00Z',
      },
    ],
    reports: options.sharedState?.reports ?? [],
    blocks: options.sharedState?.blocks ?? [],
  };

  const adminState: MockAdminApiState = {
    dashboard: options.adminState?.dashboard ?? {
      totalCustomers: 892,
      totalProviders: 536,
      activeCategories: 24,
      averageProviderRating: 4.8,
      completedServices: 314,
      cancellationCount: 17,
      openReports: 4,
      openSupportCases: 3,
      verificationCounts: {
        PENDING: 2,
        APPROVED: 512,
        REJECTED: 18,
      },
      requestCounts: {
        DRAFT: 4,
        AWAITING_POSTING_FEE: 7,
        OPEN: 26,
        PROVIDER_SELECTED: 14,
        CANCELLED: 8,
      },
      bookingCounts: {
        CONFIRMED: 11,
        IN_PROGRESS: 12,
        COMPLETION_PENDING: 4,
        COMPLETED: 314,
        UNDER_REVIEW: 2,
        CANCELLED: 17,
      },
      postingFeeCounts: {
        PENDING: 5,
        SUCCESSFUL: 842,
        FAILED: 12,
      },
      recentActivity: [
        {
          id: 'evt-e2e-1',
          eventType: 'VERIFICATION_SUBMITTED',
          actorAccountId: '11111111-1111-1111-1111-111111111111',
          subjectType: 'VERIFICATION',
          subjectId: 'ver-admin-e2e-1',
          occurredAt: '2026-11-18T08:20:00Z',
        },
      ],
    },
    auditEvents: options.adminState?.auditEvents ?? [
      {
        id: 'evt-e2e-1',
        eventType: 'VERIFICATION_SUBMITTED',
        actorAccountId: '11111111-1111-1111-1111-111111111111',
        subjectType: 'VERIFICATION',
        subjectId: 'ver-admin-e2e-1',
        occurredAt: '2026-11-18T08:20:00Z',
      },
      {
        id: 'evt-e2e-2',
        eventType: 'BOOKING_UNDER_REVIEW',
        actorAccountId: '22222222-2222-2222-2222-222222222222',
        subjectType: 'BOOKING',
        subjectId: 'book-e2e-0001',
        occurredAt: '2026-11-18T07:50:00Z',
      },
      {
        id: 'evt-e2e-3',
        eventType: 'BOOKING_CONFIRMED',
        actorAccountId: '33333333-3333-3333-3333-333333333333',
        subjectType: 'BOOKING',
        subjectId: 'book-e2e-0002',
        occurredAt: '2026-11-17T15:30:00Z',
      },
      {
        id: 'evt-e2e-4',
        eventType: 'POSTING_FEE_PAID',
        actorAccountId: '22222222-2222-2222-2222-222222222222',
        subjectType: 'POSTING_FEE',
        subjectId: 'pay-e2e-1001',
        occurredAt: '2026-11-17T12:00:00Z',
      },
    ],
    verifications: options.adminState?.verifications ?? [
      {
        id: 'ver-admin-e2e-1',
        subjectType: 'PROVIDER',
        subjectUserId: '11111111-1111-1111-1111-111111111111',
        status: 'PENDING',
        submittedAt: '2026-11-18T08:20:00Z',
        reviewedAt: null,
        reviewerAdminId: null,
        decisionReason: null,
        decisions: [],
        submissions: [
          {
            id: 'sub-admin-e2e-1',
            submittedAt: '2026-11-18T08:20:00Z',
            evidence: [
              {
                id: 'ev-admin-img-1',
                identifier: 'identity-front',
                type: 'Identity evidence',
                contentType: 'image/png',
                originalFilename: 'provider-id-front.png',
                sizeBytes: 24576,
                downloadPath: '/api/v1/verifications/evidence/ev-admin-img-1/content',
                uploadedAt: '2026-11-18T08:20:00Z',
              },
              {
                id: 'ev-admin-pdf-2',
                identifier: 'qualification-1',
                type: 'Professional qualification',
                contentType: 'application/pdf',
                originalFilename: 'qualification-record.pdf',
                sizeBytes: 51200,
                downloadPath: '/api/v1/verifications/evidence/ev-admin-pdf-2/content',
                uploadedAt: '2026-11-18T08:20:00Z',
              },
            ],
          },
        ],
        createdAt: '2026-11-17T08:00:00Z',
        updatedAt: '2026-11-18T08:20:00Z',
      },
      {
        id: 'ver-admin-e2e-2',
        subjectType: 'CUSTOMER',
        subjectUserId: '22222222-2222-2222-2222-222222222222',
        status: 'PENDING',
        submittedAt: '2026-11-18T07:40:00Z',
        reviewedAt: null,
        reviewerAdminId: null,
        decisionReason: null,
        decisions: [],
        submissions: [
          {
            id: 'sub-admin-e2e-2',
            submittedAt: '2026-11-18T07:40:00Z',
            evidence: [
              {
                id: 'ev-admin-cust-1',
                identifier: 'identity-front',
                type: 'Identity evidence',
                contentType: 'image/png',
                originalFilename: 'customer-id.png',
                sizeBytes: 16384,
                downloadPath: '/api/v1/verifications/evidence/ev-admin-cust-1/content',
                uploadedAt: '2026-11-18T07:40:00Z',
              },
            ],
          },
        ],
        createdAt: '2026-11-17T07:00:00Z',
        updatedAt: '2026-11-18T07:40:00Z',
      },
    ],
    accountStatusesById: options.adminState?.accountStatusesById ?? {
      '11111111-1111-1111-1111-111111111111': {
        id: '11111111-1111-1111-1111-111111111111',
        roles: ['SERVICE_PROVIDER'],
        status: 'ACTIVE',
        updatedAt: '2026-11-18T08:00:00Z',
      },
      '22222222-2222-2222-2222-222222222222': {
        id: '22222222-2222-2222-2222-222222222222',
        roles: ['CUSTOMER'],
        status: 'ACTIVE',
        updatedAt: '2026-11-18T08:00:00Z',
      },
    },
    supportCases: options.adminState?.supportCases ?? [
      {
        id: 'sup-admin-1042',
        creatorAccountId: '22222222-2222-2222-2222-222222222222',
        type: 'BOOKING_DISPUTE',
        status: 'IN_REVIEW',
        description: 'Shutoff valve scope review requested by customer in Bole.',
        bookingId: 'book-e2e-0001',
        requestId: 'req-e2e-0002',
        assignedAdminId: 'acc-admin-e2e-0001',
        internalNote: 'Awaiting provider inspection date confirmation.',
        resolutionOutcome: null,
        resolvedAt: null,
        createdAt: '2026-11-17T09:00:00Z',
        updatedAt: '2026-11-18T08:00:00Z',
      },
      {
        id: 'sup-admin-1038',
        creatorAccountId: '11111111-1111-1111-1111-111111111111',
        type: 'SUPPORT',
        status: 'OPEN',
        description: 'Assistance requested regarding profile document formatting.',
        bookingId: null,
        requestId: 'req-e2e-0001',
        assignedAdminId: null,
        internalNote: null,
        resolutionOutcome: null,
        resolvedAt: null,
        createdAt: '2026-11-16T10:00:00Z',
        updatedAt: '2026-11-16T10:00:00Z',
      },
    ],
    reports: options.adminState?.reports ?? [
      {
        id: 'rep-admin-2001',
        reporterAccountId: '22222222-2222-2222-2222-222222222222',
        reportedAccountId: '11111111-1111-1111-1111-111111111111',
        category: 'SPAM',
        description: 'Duplicate follow-up messages sent after request closed.',
        relatedEntityType: 'CONVERSATION',
        relatedEntityId: 'conv-e2e-0001',
        status: 'OPEN',
        moderationNote: null,
        reviewedAt: null,
        createdAt: '2026-11-18T07:30:00Z',
      },
    ],
    feedback: options.adminState?.feedback ?? [
      {
        id: 'fb-admin-3001',
        bookingId: 'book-e2e-0001',
        direction: 'CUSTOMER_TO_PROVIDER',
        raterAccountId: '22222222-2222-2222-2222-222222222222',
        rateeAccountId: '11111111-1111-1111-1111-111111111111',
        rating: 3,
        comment: 'Work completed neatly, though arrival window shifted.',
        visible: true,
        moderatedAt: null,
        moderatedBy: null,
        moderationReason: null,
        createdAt: '2026-11-18T06:45:00Z',
      },
    ],
    categories: options.adminState?.categories ?? [
      ...E2E_CATEGORIES.map((cat) => ({
        ...cat,
        subcategories: [...cat.subcategories],
      })),
      {
        id: 'cat-7777-7777-7777-777777777777',
        name: { en: 'Seasonal Maintenance', am: 'ወቅታዊ ጥገና' },
        description: 'Temporarily paused seasonal inspection packages.',
        parentId: null,
        active: false,
        subcategories: [],
        createdAt: '2026-11-01T00:00:00Z',
        updatedAt: '2026-11-05T00:00:00Z',
      },
    ],
  };

  let adminCategorySeq = 100;

  let proposalSeq = 100;
  let createdSeq = 100;
  let attachmentSeq = 1;
  let bookingSeq = 100;
  let messageSeq = 100;
  let caseSeq = 1100;
  let reportSeq = 100;

  const syncBookingPatch = (
    bookingId: string,
    updater: <T extends CustomerBookingResponse>(existing: T) => T,
  ) => {
    state.bookings = state.bookings.map((b) => (b.id === bookingId ? updater(b) : b));
    providerState.bookings = providerState.bookings.map((b) =>
      b.id === bookingId ? updater(b) : b,
    );
  };

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const { pathname, searchParams } = url;

    if (pathname === '/api/v1/health') {
      return route.fulfill({ json: { status: 'UP' } });
    }

    if (pathname === '/api/v1/categories') {
      return route.fulfill({ json: E2E_CATEGORIES });
    }

    if (pathname === '/api/v1/districts') {
      return route.fulfill({ json: E2E_DISTRICTS });
    }

    if (pathname === '/api/v1/providers/compare') {
      const ids = searchParams.getAll('ids');
      const matched = E2E_PROVIDERS.filter((p) => ids.includes(p.providerId));
      return route.fulfill({ json: matched });
    }

    if (pathname === '/api/v1/providers') {
      const categoryId = searchParams.get('categoryId');
      const serviceArea = searchParams.get('serviceArea');
      const filtered = E2E_PROVIDERS.filter((provider) => {
        if (
          categoryId &&
          !provider.categories.some(
            (cat) => cat.id === categoryId || cat.subcategories.some((sub) => sub.id === categoryId),
          )
        ) {
          return false;
        }
        if (serviceArea && !provider.serviceArea.toLowerCase().includes(serviceArea.toLowerCase())) {
          return false;
        }
        return true;
      });
      const payload: PageResponse<PublicProviderResponse> = {
        items: filtered,
        page: 0,
        size: 20,
        totalItems: filtered.length,
        totalPages: filtered.length > 0 ? 1 : 0,
        hasNext: false,
      };
      return route.fulfill({ json: payload });
    }

    const reviewMatch = /^\/api\/v1\/providers\/([^/]+)\/reviews$/.exec(pathname);
    if (reviewMatch) {
      const providerId = reviewMatch[1] ?? '';
      const reviews = REVIEWS_BY_PROVIDER[providerId] ?? [];
      return route.fulfill({
        json: {
          items: reviews,
          page: 0,
          size: 20,
          totalItems: reviews.length,
          totalPages: reviews.length > 0 ? 1 : 0,
          hasNext: false,
        } satisfies PageResponse<PublicProviderReviewResponse>,
      });
    }

    const providerMatch = /^\/api\/v1\/providers\/([^/]+)$/.exec(pathname);
    if (providerMatch) {
      const providerId = providerMatch[1] ?? '';
      const found = E2E_PROVIDERS.find((p) => p.providerId === providerId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: {
            title: 'Not Found',
            status: 404,
            detail: 'Provider not publicly available.',
            code: 'PROVIDER_NOT_PUBLICLY_AVAILABLE',
            requestId: 'e2e-404',
          },
        });
      }
      return route.fulfill({ json: found });
    }

    /* Customer Onboarding & Home Endpoints */
    if (pathname === '/api/v1/customers/me/onboarding' && request.method() === 'GET') {
      return route.fulfill({ json: state.onboarding });
    }

    if (pathname === '/api/v1/customers/me/profile' && request.method() === 'GET') {
      if (!state.profile) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: {
            title: 'Not Found',
            status: 404,
            detail: 'Customer profile has not been created yet.',
            code: 'PROFILE_NOT_FOUND',
          },
        });
      }
      return route.fulfill({ json: state.profile });
    }

    if (pathname === '/api/v1/customers/me/profile' && request.method() === 'PUT') {
      const body = request.postDataJSON() as CustomerProfileRequest;
      const district = E2E_DISTRICTS.find((d) => d.id === body.serviceAreaId);
      const phoneChanged = (state.profile?.phone ?? null) !== (body.phone ?? null);
      const phoneVerified = phoneChanged ? false : (state.profile?.phoneVerified ?? false);

      state.profile = {
        accountId: 'acc-e2e-0001',
        email: body.email,
        emailVerified: true,
        fullName: body.fullName,
        phone: body.phone,
        phoneVerified,
        preferredLanguage: body.preferredLanguage,
        profilePhotoUrl: state.profile?.profilePhotoUrl ?? null,
        serviceAreaId: body.serviceAreaId,
        serviceAreaName: district?.name ?? body.serviceAreaId,
        setupComplete: true,
        createdAt: state.profile?.createdAt ?? '2026-11-18T08:00:00Z',
        updatedAt: '2026-11-18T08:30:00Z',
      };

      state.onboarding = {
        ...state.onboarding,
        setupStatus: 'COMPLETE',
        setupComplete: true,
        contactVerification: {
          emailVerified: true,
          phoneVerified,
        },
        requirements: {
          fullNameProvided: true,
          preferredLanguageSelected: true,
          requiredContactVerified: true,
          serviceAreaSelected: true,
        },
      };

      return route.fulfill({ json: state.profile });
    }

    if (pathname === '/api/v1/me/profile-photo') {
      if (request.method() === 'PUT') {
        const photoUrl = '/api/v1/me/profile-photo?v=e2e-photo-v1';
        if (state.profile) {
          state.profile = { ...state.profile, profilePhotoUrl: photoUrl };
        }
        if (providerState.profile) {
          providerState.profile = {
            ...providerState.profile,
            profilePhotoAvailable: true,
            profilePhotoUrl: photoUrl,
          };
        }
        return route.fulfill({ json: { profilePhotoUrl: photoUrl } });
      }
      if (request.method() === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'image/png',
          headers: { 'Cache-Control': 'no-store' },
          body: PNG_1X1_BYTES,
        });
      }
      if (request.method() === 'DELETE') {
        if (state.profile) {
          state.profile = { ...state.profile, profilePhotoUrl: null };
        }
        if (providerState.profile) {
          providerState.profile = {
            ...providerState.profile,
            profilePhotoAvailable: false,
            profilePhotoUrl: null,
          };
        }
        return route.fulfill({ status: 204 });
      }
    }

    if (
      pathname === '/api/v1/me/contact-verification/phone/otp' &&
      request.method() === 'POST'
    ) {
      return route.fulfill({
        status: 202,
        json: {
          challengeId: 'chal-e2e-1111',
          expiresAt: new Date(Date.now() + 300_000).toISOString(),
          resendAvailableAt: new Date(Date.now() + 30_000).toISOString(),
        } satisfies PhoneOtpRequestedResponse,
      });
    }

    if (
      pathname === '/api/v1/me/contact-verification/phone/otp/verify' &&
      request.method() === 'POST'
    ) {
      if (state.profile) {
        state.profile = { ...state.profile, phoneVerified: true };
      }
      state.onboarding = {
        ...state.onboarding,
        contactVerification: { emailVerified: true, phoneVerified: true },
      };
      if (providerState.profile) {
        providerState.profile = { ...providerState.profile, phoneVerified: true };
      }
      providerState.onboarding = {
        ...providerState.onboarding,
        contactVerification: { emailVerified: true, phoneVerified: true },
        requirements: {
          ...providerState.onboarding.requirements,
          requiredContactVerified: true,
        },
      };
      return route.fulfill({
        json: {
          emailVerified: true,
          phoneVerified: true,
        } satisfies ContactVerificationResponse,
      });
    }

    /* Provider Onboarding & Verification Endpoints */
    if (pathname === '/api/v1/providers/me/onboarding' && request.method() === 'GET') {
      return route.fulfill({ json: providerState.onboarding });
    }

    if (pathname === '/api/v1/providers/me/profile' && request.method() === 'GET') {
      if (!providerState.profile) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: {
            title: 'Not Found',
            status: 404,
            detail: 'Provider profile has not been created yet.',
            code: 'PROFILE_NOT_FOUND',
          },
        });
      }
      return route.fulfill({ json: providerState.profile });
    }

    if (pathname === '/api/v1/providers/me/profile' && request.method() === 'PUT') {
      const body = request.postDataJSON() as ProviderProfileRequest;
      const previousPhone = providerState.profile?.phone ?? null;
      const nextPhone = body.phone ?? null;
      const phoneVerified =
        previousPhone !== nextPhone ? false : (providerState.profile?.phoneVerified ?? false);

      providerState.profile = {
        accountId: 'acc-e2e-0001',
        email: body.email ?? providerState.profile?.email ?? 'abebe.provider@example.test',
        emailVerified: true,
        fullName: body.fullName ?? null,
        phone: nextPhone,
        phoneVerified,
        experienceYears: body.experienceYears,
        pricingSummary: body.pricingSummary,
        professionalDescription: body.professionalDescription,
        portfolioSummary: body.portfolioSummary ?? null,
        profilePhotoAvailable: providerState.profile?.profilePhotoAvailable ?? false,
        profilePhotoUrl: providerState.profile?.profilePhotoUrl ?? null,
        serviceArea: body.serviceArea,
        setupComplete: Boolean(body.fullName && body.fullName.trim().length >= 2),
        skills: body.skills,
        createdAt: providerState.profile?.createdAt ?? '2026-11-18T08:00:00Z',
        updatedAt: '2026-11-18T08:30:00Z',
      };

      const fullNameProvided = Boolean(
        providerState.profile.fullName && providerState.profile.fullName.trim().length >= 2,
      );
      providerState.onboarding = {
        ...providerState.onboarding,
        setupStatus: fullNameProvided ? 'COMPLETE' : 'IN_PROGRESS',
        setupComplete: fullNameProvided,
        contactVerification: {
          emailVerified: true,
          phoneVerified,
        },
        requirements: {
          fullNameProvided,
          professionalProfileProvided: true,
          requiredContactVerified: true,
        },
      };

      return route.fulfill({ json: providerState.profile });
    }

    if (pathname === '/api/v1/providers/me/categories' && request.method() === 'GET') {
      return route.fulfill({ json: providerState.categories });
    }

    if (pathname === '/api/v1/providers/me/categories' && request.method() === 'PUT') {
      const body = request.postDataJSON() as ProviderCategoriesRequest;
      const allCats = E2E_CATEGORIES.flatMap((c) => [c, ...c.subcategories]);
      providerState.categories = allCats.filter((c) => body.categoryIds.includes(c.id));
      return route.fulfill({ json: providerState.categories });
    }

    if (pathname === '/api/v1/providers/me/verification' && request.method() === 'GET') {
      return route.fulfill({ json: providerState.verification });
    }

    if (
      pathname === '/api/v1/providers/me/verification/submissions' &&
      request.method() === 'POST'
    ) {
      const submittedAt = '2026-11-18T09:15:00Z';
      providerState.verification = {
        ...providerState.verification,
        status: 'PENDING',
        submittedAt,
        submissions: [
          {
            id: 'sub-prov-e2e-1',
            submittedAt,
            evidence: [
              {
                id: 'ev-prov-e2e-1',
                identifier: 'identity-front',
                type: 'Identity evidence',
                contentType: 'image/png',
                originalFilename: 'id-front.png',
                sizeBytes: 128,
                downloadPath: '/api/v1/verifications/evidence/ev-prov-e2e-1/content',
                uploadedAt: submittedAt,
              },
              {
                id: 'ev-prov-e2e-2',
                identifier: 'qualification-1',
                type: 'Professional qualification',
                contentType: 'image/png',
                originalFilename: 'qualification.png',
                sizeBytes: 128,
                downloadPath: '/api/v1/verifications/evidence/ev-prov-e2e-2/content',
                uploadedAt: submittedAt,
              },
            ],
          },
        ],
      };
      providerState.onboarding = {
        ...providerState.onboarding,
        verificationStatus: 'PENDING',
        verificationSubmittedAt: submittedAt,
      };
      return route.fulfill({ json: providerState.verification });
    }

    if (pathname === '/api/v1/providers/me/availability' && request.method() === 'GET') {
      return route.fulfill({ json: providerState.availability });
    }

    if (pathname === '/api/v1/providers/me/availability' && request.method() === 'PUT') {
      const body = request.postDataJSON() as ProviderAvailabilityRequest;
      providerState.availability = {
        available: body.available,
        ranges: body.ranges.map((r, i) => ({
          ...r,
          id: `rng-e2e-${i + 1}`,
        })),
        updatedAt: '2026-11-18T09:30:00Z',
      };
      return route.fulfill({ json: providerState.availability });
    }

    /* Slice 5 Provider Workspace Endpoints */
    if (pathname === '/api/v1/providers/me/bookings' && request.method() === 'GET') {
      const statusFilter = searchParams.get('status');
      const filtered = statusFilter
        ? providerState.bookings.filter((b) => b.status === statusFilter)
        : providerState.bookings;
      const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
      const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '20', 10) || 20);
      const slice = filtered.slice(pageNum * sizeNum, (pageNum + 1) * sizeNum);
      return route.fulfill({
        json: {
          items: slice,
          page: pageNum,
          size: sizeNum,
          totalItems: filtered.length,
          totalPages: Math.ceil(filtered.length / sizeNum),
          hasNext: (pageNum + 1) * sizeNum < filtered.length,
        } satisfies PageResponse<ProviderBookingResponse>,
      });
    }

    const provBookingMatch = /^\/api\/v1\/providers\/me\/bookings\/([^/]+)$/.exec(pathname);
    if (provBookingMatch && request.method() === 'GET') {
      const bookingId = decodeURIComponent(provBookingMatch[1] ?? '');
      const found = providerState.bookings.find((b) => b.id === bookingId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'BOOKING_NOT_FOUND' },
        });
      }
      return route.fulfill({ json: found });
    }

    if (pathname === '/api/v1/providers/me/invitations' && request.method() === 'GET') {
      const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
      const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '20', 10) || 20);
      const slice = providerState.invitations.slice(pageNum * sizeNum, (pageNum + 1) * sizeNum);
      return route.fulfill({
        json: {
          items: slice,
          page: pageNum,
          size: sizeNum,
          totalItems: providerState.invitations.length,
          totalPages: Math.ceil(providerState.invitations.length / sizeNum),
          hasNext: (pageNum + 1) * sizeNum < providerState.invitations.length,
        } satisfies PageResponse<ProviderInvitationResponse>,
      });
    }

    const provInvAcceptMatch = /^\/api\/v1\/providers\/me\/invitations\/([^/]+)\/accept$/.exec(
      pathname,
    );
    if (provInvAcceptMatch && request.method() === 'POST') {
      const invId = decodeURIComponent(provInvAcceptMatch[1] ?? '');
      const found = providerState.invitations.find((inv) => inv.invitationId === invId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'INVITATION_NOT_FOUND' },
        });
      }
      found.invitationStatus = 'ACCEPTED';
      return route.fulfill({
        json: {
          invitationId: found.invitationId,
          requestId: found.requestId,
          status: 'ACCEPTED',
          updatedAt: '2026-11-18T09:35:00Z',
        } satisfies InvitationStateResponse,
      });
    }

    const provInvDeclineMatch = /^\/api\/v1\/providers\/me\/invitations\/([^/]+)\/decline$/.exec(
      pathname,
    );
    if (provInvDeclineMatch && request.method() === 'POST') {
      const invId = decodeURIComponent(provInvDeclineMatch[1] ?? '');
      const found = providerState.invitations.find((inv) => inv.invitationId === invId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'INVITATION_NOT_FOUND' },
        });
      }
      found.invitationStatus = 'DECLINED';
      return route.fulfill({
        json: {
          invitationId: found.invitationId,
          requestId: found.requestId,
          status: 'DECLINED',
          updatedAt: '2026-11-18T09:35:00Z',
        } satisfies InvitationStateResponse,
      });
    }

    const provInvDetailMatch = /^\/api\/v1\/providers\/me\/invitations\/([^/]+)$/.exec(pathname);
    if (provInvDetailMatch && request.method() === 'GET') {
      const invId = decodeURIComponent(provInvDetailMatch[1] ?? '');
      const found = providerState.invitations.find((inv) => inv.invitationId === invId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'INVITATION_NOT_FOUND' },
        });
      }
      return route.fulfill({ json: found });
    }

    if (pathname === '/api/v1/providers/me/jobs' && request.method() === 'GET') {
      if (!providerState.onboarding.marketplaceEligible) {
        return route.fulfill({
          status: 403,
          contentType: 'application/problem+json',
          json: {
            title: 'Forbidden',
            status: 403,
            detail: 'Provider is not marketplace eligible.',
            code: 'PROVIDER_NOT_MARKETPLACE_ELIGIBLE',
          },
        });
      }
      const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
      const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '20', 10) || 20);
      const slice = providerState.openJobs.slice(pageNum * sizeNum, (pageNum + 1) * sizeNum);
      return route.fulfill({
        json: {
          items: slice,
          page: pageNum,
          size: sizeNum,
          totalItems: providerState.openJobs.length,
          totalPages: Math.ceil(providerState.openJobs.length / sizeNum),
          hasNext: (pageNum + 1) * sizeNum < providerState.openJobs.length,
        } satisfies PageResponse<ProviderJobResponse>,
      });
    }

    const provJobDetailMatch = /^\/api\/v1\/providers\/me\/jobs\/([^/]+)$/.exec(pathname);
    if (provJobDetailMatch && request.method() === 'GET') {
      const reqId = decodeURIComponent(provJobDetailMatch[1] ?? '');
      const found = providerState.openJobs.find((j) => j.requestId === reqId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'REQUEST_NOT_FOUND' },
        });
      }
      return route.fulfill({ json: found });
    }

    const provSubmitProposalMatch =
      /^\/api\/v1\/providers\/me\/requests\/([^/]+)\/proposals$/.exec(pathname);
    if (provSubmitProposalMatch && request.method() === 'POST') {
      const reqId = decodeURIComponent(provSubmitProposalMatch[1] ?? '');
      const body = request.postDataJSON() as SubmitProposalRequest;
      const existing = providerState.proposals.find((p) => p.requestId === reqId);
      if (existing) {
        return route.fulfill({
          status: 409,
          contentType: 'application/problem+json',
          json: {
            title: 'Conflict',
            status: 409,
            detail: 'Proposal already exists for this request.',
            code: 'PROPOSAL_ALREADY_EXISTS',
          },
        });
      }
      proposalSeq += 1;
      const created: ProposalResponse = {
        id: `prop-e2e-${proposalSeq}`,
        requestId: reqId,
        providerId: 'acc-e2e-0001',
        status: 'PENDING',
        proposedPrice: body.proposedPrice,
        expectedTimeline: body.expectedTimeline,
        providerMessage: body.providerMessage,
        conditions: body.conditions ?? null,
        rejectedAt: null,
        withdrawnAt: null,
        createdAt: '2026-11-18T09:40:00Z',
        updatedAt: '2026-11-18T09:40:00Z',
      };
      providerState.proposals = [created, ...providerState.proposals];
      return route.fulfill({ json: created });
    }

    const provWithdrawMatch = /^\/api\/v1\/providers\/me\/proposals\/([^/]+)\/withdraw$/.exec(
      pathname,
    );
    if (provWithdrawMatch && request.method() === 'POST') {
      const propId = decodeURIComponent(provWithdrawMatch[1] ?? '');
      const found = providerState.proposals.find((p) => p.id === propId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'PROPOSAL_NOT_FOUND' },
        });
      }
      found.status = 'WITHDRAWN';
      found.withdrawnAt = '2026-11-18T09:45:00Z';
      found.updatedAt = '2026-11-18T09:45:00Z';
      return route.fulfill({ json: found });
    }

    if (pathname === '/api/v1/customers/me/verification' && request.method() === 'GET') {
      return route.fulfill({ json: state.verification });
    }

    if (
      pathname === '/api/v1/customers/me/verification/submissions' &&
      request.method() === 'POST'
    ) {
      const submittedAt = '2026-11-18T09:00:00Z';
      state.verification = {
        ...state.verification,
        status: 'PENDING',
        submittedAt,
        submissions: [
          {
            id: 'sub-e2e-1',
            submittedAt,
            evidence: [
              {
                id: 'ev-e2e-1',
                identifier: 'kebele-id-front',
                type: 'Identity evidence',
                contentType: 'image/png',
                originalFilename: 'id-front.png',
                sizeBytes: 128,
                downloadPath: '/api/v1/verifications/evidence/ev-e2e-1/content',
                uploadedAt: submittedAt,
              },
            ],
          },
        ],
      };
      state.onboarding = {
        ...state.onboarding,
        verificationStatus: 'PENDING',
        verificationSubmittedAt: submittedAt,
      };
      return route.fulfill({ json: state.verification });
    }

    if (pathname.startsWith('/api/v1/verifications/evidence/') && pathname.endsWith('/content')) {
      const isPdf = pathname.includes('ev-admin-pdf-2');
      if (isPdf) {
        return route.fulfill({
          status: 200,
          contentType: 'application/pdf',
          headers: { 'Cache-Control': 'no-store' },
          body: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n', 'utf8'),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'image/png',
        headers: { 'Cache-Control': 'no-store' },
        body: PNG_1X1_BYTES,
      });
    }

    if (pathname === '/api/v1/customers/me/category-suggestions' && request.method() === 'POST') {
      const mode = options.aiSuggestionMode ?? 'success';
      if (mode === 'unavailable') {
        return route.fulfill({
          status: 503,
          contentType: 'application/problem+json',
          json: {
            title: 'AI Suggestion Unavailable',
            status: 503,
            detail: 'Category suggestion service is temporarily unavailable. Select a category manually.',
            code: 'AI_SUGGESTION_UNAVAILABLE',
            requestId: 'e2e-ai-503',
          },
        });
      }
      if (mode === 'invalid') {
        return route.fulfill({
          status: 400,
          contentType: 'application/problem+json',
          json: {
            title: 'Invalid Suggestion Input',
            status: 400,
            detail: 'Description must be at least 10 characters.',
            code: 'AI_SUGGESTION_INVALID',
            requestId: 'e2e-ai-400',
          },
        });
      }
      const subCategory = E2E_CATEGORIES[0]!.subcategories[0]!;
      return route.fulfill({
        json: {
          advisory: true,
          suggestedCategoryId: subCategory.id,
          name: subCategory.name,
          confidence: 0.94,
          explanation: 'Matched plumbing leak keywords to Pipe Repair.',
        } satisfies CategorySuggestionResponse,
      });
    }

    if (pathname === '/api/v1/customers/me/requests' && request.method() === 'GET') {
      const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
      const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '20', 10) || 20);
      const slice = state.requests.slice(pageNum * sizeNum, (pageNum + 1) * sizeNum);
      const totalPages = Math.ceil(state.requests.length / sizeNum);
      return route.fulfill({
        json: {
          items: slice,
          page: pageNum,
          size: sizeNum,
          totalItems: state.requests.length,
          totalPages,
          hasNext: (pageNum + 1) * sizeNum < state.requests.length,
        } satisfies PageResponse<CustomerServiceRequestResponse>,
      });
    }

    if (pathname === '/api/v1/customers/me/requests' && request.method() === 'POST') {
      const body = request.postDataJSON() as CreateServiceRequestRequest;
      createdSeq += 1;
      const newId = `req-e2e-${createdSeq}`;
      const isDirect = body.type === 'DIRECT_INVITATION';
      const now = '2026-11-18T09:15:00Z';
      const created: CustomerServiceRequestResponse = {
        id: newId,
        type: body.type,
        status: isDirect ? 'OPEN' : 'DRAFT',
        categoryId: body.categoryId,
        providerId: isDirect ? (body.providerId ?? null) : null,
        invitationStatus: isDirect ? 'PENDING' : null,
        description: body.description,
        generalArea: body.generalArea,
        exactLocation: body.exactLocation,
        preferredDate: body.preferredDate,
        preferredStartTime: body.preferredStartTime ?? null,
        preferredEndTime: body.preferredEndTime ?? null,
        budgetMin: body.budgetMin ?? null,
        budgetMax: body.budgetMax ?? null,
        urgency: body.urgency ?? 'NORMAL',
        specialInstructions: body.specialInstructions ?? null,
        postingFeeRequired: !isDirect,
        published: isDirect,
        attachments: [],
        cancelledAt: null,
        createdAt: now,
        updatedAt: now,
      };
      state.requests = [created, ...state.requests];
      if (!isDirect) {
        state.postingFeeByRequestId[newId] = {
          requestId: newId,
          paymentId: null,
          amount: 100,
          currency: 'ETB',
          paymentRequired: true,
          published: false,
          transactionStatus: null,
          pollCount: 0,
          autoPublishAfterPolls: 2,
          nextAction: {
            type: 'DISPLAY_INSTRUCTIONS',
            url: null,
            instructions: 'Complete the ETB 100 Telebirr or bank confirmation in your test session.',
          },
        };
      }
      return route.fulfill({ status: 200, json: created });
    }

    const requestAttachMatch = /^\/api\/v1\/customers\/me\/requests\/([^/]+)\/attachments$/.exec(
      pathname,
    );
    if (requestAttachMatch && request.method() === 'POST') {
      const reqId = decodeURIComponent(requestAttachMatch[1] ?? '');
      const target = state.requests.find((r) => r.id === reqId);
      if (!target) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'REQUEST_NOT_FOUND' },
        });
      }
      attachmentSeq += 1;
      const attId = `att-e2e-${attachmentSeq}`;
      const att: RequestAttachmentResponse = {
        id: attId,
        originalFilename: `diagnostic-${attachmentSeq}.png`,
        contentType: 'image/png',
        sizeBytes: PNG_1X1_BYTES.length,
        downloadPath: `/api/v1/requests/attachments/${attId}/content`,
        uploadedAt: '2026-11-18T09:16:00Z',
      };
      target.attachments = [...target.attachments, att];
      return route.fulfill({ json: att });
    }

    if (pathname.startsWith('/api/v1/requests/attachments/') && pathname.endsWith('/content')) {
      return route.fulfill({
        status: 200,
        contentType: 'image/png',
        headers: { 'Cache-Control': 'no-store' },
        body: PNG_1X1_BYTES,
      });
    }

    const requestPubMatch =
      /^\/api\/v1\/customers\/me\/requests\/([^/]+)\/request-publication$/.exec(pathname);
    if (requestPubMatch && request.method() === 'POST') {
      const reqId = decodeURIComponent(requestPubMatch[1] ?? '');
      const target = state.requests.find((r) => r.id === reqId);
      if (!target) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'REQUEST_NOT_FOUND' },
        });
      }
      target.status = 'AWAITING_POSTING_FEE';
      target.postingFeeRequired = true;
      target.published = false;
      target.updatedAt = '2026-11-18T09:17:00Z';
      if (!state.postingFeeByRequestId[reqId]) {
        state.postingFeeByRequestId[reqId] = {
          requestId: reqId,
          paymentId: null,
          amount: 100,
          currency: 'ETB',
          paymentRequired: true,
          published: false,
          transactionStatus: null,
          pollCount: 0,
          autoPublishAfterPolls: 2,
          nextAction: {
            type: 'DISPLAY_INSTRUCTIONS',
            url: null,
            instructions: 'Complete the ETB 100 posting fee payment to publish your job.',
          },
        };
      }
      return route.fulfill({ json: target });
    }

    const feePaymentsMatch =
      /^\/api\/v1\/customers\/me\/requests\/([^/]+)\/posting-fee\/payments$/.exec(pathname);
    if (feePaymentsMatch && request.method() === 'POST') {
      const reqId = decodeURIComponent(feePaymentsMatch[1] ?? '');
      const feeState = state.postingFeeByRequestId[reqId] ?? {
        requestId: reqId,
        paymentId: null,
        amount: 100,
        currency: 'ETB',
        paymentRequired: true,
        published: false,
        transactionStatus: null,
        pollCount: 0,
        autoPublishAfterPolls: 2,
        nextAction: {
          type: 'DISPLAY_INSTRUCTIONS',
          url: null,
          instructions: 'Follow local payment instructions.',
        },
      };
      feeState.paymentId = feeState.paymentId ?? `pay-e2e-${reqId}`;
      feeState.transactionStatus = 'PENDING';
      feeState.pollCount = 0;
      state.postingFeeByRequestId[reqId] = feeState;

      return route.fulfill({
        json: {
          paymentId: feeState.paymentId,
          requestId: reqId,
          amount: feeState.amount,
          currency: feeState.currency,
          provider: 'local-test',
          status: 'PENDING',
          published: false,
          nextAction: feeState.nextAction ?? null,
          createdAt: '2026-11-18T09:18:00Z',
          verifiedAt: null,
        } satisfies PostingFeePaymentResponse,
      });
    }

    const feeStatusMatch = /^\/api\/v1\/customers\/me\/requests\/([^/]+)\/posting-fee$/.exec(
      pathname,
    );
    if (feeStatusMatch && request.method() === 'GET') {
      const reqId = decodeURIComponent(feeStatusMatch[1] ?? '');
      const feeState = state.postingFeeByRequestId[reqId] ?? {
        requestId: reqId,
        paymentId: null,
        amount: 100,
        currency: 'ETB',
        paymentRequired: true,
        published: false,
        transactionStatus: null,
        pollCount: 0,
        autoPublishAfterPolls: 2,
      };
      if (feeState.transactionStatus === 'PENDING') {
        feeState.pollCount = (feeState.pollCount ?? 0) + 1;
        const threshold = feeState.autoPublishAfterPolls ?? 2;
        if (feeState.pollCount >= threshold) {
          feeState.transactionStatus = 'SUCCESSFUL';
          feeState.published = true;
          const req = state.requests.find((r) => r.id === reqId);
          if (req) {
            req.status = 'OPEN';
            req.published = true;
          }
        }
      }
      state.postingFeeByRequestId[reqId] = feeState;
      return route.fulfill({
        json: {
          requestId: feeState.requestId,
          paymentId: feeState.paymentId,
          amount: feeState.amount,
          currency: feeState.currency,
          paymentRequired: feeState.paymentRequired,
          published: feeState.published,
          transactionStatus: feeState.transactionStatus,
        } satisfies PostingFeeStatusResponse,
      });
    }

    const cancelReqMatch = /^\/api\/v1\/customers\/me\/requests\/([^/]+)\/cancel$/.exec(pathname);
    if (cancelReqMatch && request.method() === 'POST') {
      const reqId = decodeURIComponent(cancelReqMatch[1] ?? '');
      const target = state.requests.find((r) => r.id === reqId);
      if (!target) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'REQUEST_NOT_FOUND' },
        });
      }
      target.status = 'CANCELLED';
      target.cancelledAt = '2026-11-18T09:20:00Z';
      if (target.invitationStatus === 'PENDING') {
        target.invitationStatus = 'WITHDRAWN';
      }
      return route.fulfill({ json: target });
    }

    const requestProposalsMatch =
      /^\/api\/v1\/customers\/me\/requests\/([^/]+)\/proposals$/.exec(pathname);
    if (requestProposalsMatch && request.method() === 'GET') {
      const reqId = decodeURIComponent(requestProposalsMatch[1] ?? '');
      return route.fulfill({ json: state.proposalsByRequestId[reqId] ?? [] });
    }

    const singleRequestMatch = /^\/api\/v1\/customers\/me\/requests\/([^/]+)$/.exec(pathname);
    if (singleRequestMatch) {
      const reqId = decodeURIComponent(singleRequestMatch[1] ?? '');
      const target = state.requests.find((r) => r.id === reqId);
      if (!target) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'REQUEST_NOT_FOUND' },
        });
      }
      if (request.method() === 'GET') {
        return route.fulfill({ json: target });
      }
      if (request.method() === 'PATCH') {
        const patch = request.postDataJSON() as UpdateServiceRequestRequest;
        Object.assign(target, {
          description: patch.description ?? target.description,
          generalArea: patch.generalArea ?? target.generalArea,
          exactLocation: patch.exactLocation ?? target.exactLocation,
          preferredDate: patch.preferredDate ?? target.preferredDate,
          preferredStartTime:
            patch.preferredStartTime !== undefined
              ? patch.preferredStartTime
              : target.preferredStartTime,
          preferredEndTime:
            patch.preferredEndTime !== undefined
              ? patch.preferredEndTime
              : target.preferredEndTime,
          budgetMin: patch.budgetMin !== undefined ? patch.budgetMin : target.budgetMin,
          budgetMax: patch.budgetMax !== undefined ? patch.budgetMax : target.budgetMax,
          urgency: patch.urgency !== undefined ? patch.urgency : target.urgency,
          specialInstructions:
            patch.specialInstructions !== undefined
              ? patch.specialInstructions
              : target.specialInstructions,
          status: target.status === 'AWAITING_POSTING_FEE' ? 'DRAFT' : target.status,
          updatedAt: '2026-11-18T09:19:00Z',
        });
        return route.fulfill({ json: target });
      }
    }

    const rejectPropMatch = /^\/api\/v1\/customers\/me\/proposals\/([^/]+)\/reject$/.exec(
      pathname,
    );
    if (rejectPropMatch && request.method() === 'POST') {
      const propId = decodeURIComponent(rejectPropMatch[1] ?? '');
      for (const list of Object.values(state.proposalsByRequestId)) {
        const entry = list.find((item) => item.proposal.id === propId);
        if (entry) {
          entry.proposal.status = 'REJECTED';
          entry.proposal.rejectedAt = '2026-11-18T09:21:00Z';
          return route.fulfill({ json: entry.proposal satisfies ProposalResponse });
        }
      }
      return route.fulfill({
        status: 404,
        contentType: 'application/problem+json',
        json: { title: 'Not Found', status: 404, code: 'PROPOSAL_NOT_FOUND' },
      });
    }

    const acceptPropMatch = /^\/api\/v1\/customers\/me\/proposals\/([^/]+)\/accept$/.exec(
      pathname,
    );
    if (acceptPropMatch && request.method() === 'POST') {
      const propId = decodeURIComponent(acceptPropMatch[1] ?? '');
      const body = request.postDataJSON() as ConfirmBookingRequest;
      for (const [reqId, list] of Object.entries(state.proposalsByRequestId)) {
        const entry = list.find((item) => item.proposal.id === propId);
        if (entry) {
          entry.proposal.status = 'ACCEPTED';
          const req = state.requests.find((r) => r.id === reqId);
          if (req) {
            req.status = 'PROVIDER_SELECTED';
          }
          bookingSeq += 1;
          const booking: CustomerBookingResponse = {
            id: `book-e2e-${bookingSeq}`,
            requestId: reqId,
            proposalId: propId,
            providerId: entry.proposal.providerId,
            status: 'CONFIRMED',
            agreedPrice: entry.proposal.proposedPrice,
            currency: 'ETB',
            description: req?.description ?? 'Confirmed job booking',
            generalArea: req?.generalArea ?? 'Bole',
            exactLocation: req?.exactLocation ?? 'Bole Rwanda Street, Apt 4B',
            scheduledStart: body.scheduledStart,
            scheduledEnd: body.scheduledEnd,
            confirmedAt: '2026-11-18T09:22:00Z',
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
                occurredAt: '2026-11-18T09:22:00Z',
              },
            ],
          };
          state.bookings = [booking, ...state.bookings];
          return route.fulfill({ json: booking });
        }
      }
      return route.fulfill({
        status: 404,
        contentType: 'application/problem+json',
        json: { title: 'Not Found', status: 404, code: 'PROPOSAL_NOT_FOUND' },
      });
    }

    const getPropMatch = /^\/api\/v1\/customers\/me\/proposals\/([^/]+)$/.exec(pathname);
    if (getPropMatch && request.method() === 'GET') {
      const propId = decodeURIComponent(getPropMatch[1] ?? '');
      for (const list of Object.values(state.proposalsByRequestId)) {
        const entry = list.find((item) => item.proposal.id === propId);
        if (entry) {
          return route.fulfill({ json: entry });
        }
      }
      return route.fulfill({
        status: 404,
        contentType: 'application/problem+json',
        json: { title: 'Not Found', status: 404, code: 'PROPOSAL_NOT_FOUND' },
      });
    }

    if (pathname === '/api/v1/customers/me/bookings' && request.method() === 'GET') {
      const statusFilter = searchParams.get('status');
      const filtered = statusFilter
        ? state.bookings.filter((b) => b.status === statusFilter)
        : state.bookings;
      const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
      const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '20', 10) || 20);
      const slice = filtered.slice(pageNum * sizeNum, (pageNum + 1) * sizeNum);
      return route.fulfill({
        json: {
          items: slice,
          page: pageNum,
          size: sizeNum,
          totalItems: filtered.length,
          totalPages: Math.ceil(filtered.length / sizeNum),
          hasNext: (pageNum + 1) * sizeNum < filtered.length,
        } satisfies PageResponse<CustomerBookingResponse>,
      });
    }

    const custBookDetailMatch = /^\/api\/v1\/customers\/me\/bookings\/([^/]+)$/.exec(pathname);
    if (custBookDetailMatch && request.method() === 'GET') {
      const bookingId = decodeURIComponent(custBookDetailMatch[1] ?? '');
      const found = state.bookings.find((b) => b.id === bookingId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'BOOKING_NOT_FOUND' },
        });
      }
      return route.fulfill({ json: found });
    }

    const custBookConfirmMatch =
      /^\/api\/v1\/customers\/me\/bookings\/([^/]+)\/confirm-completion$/.exec(pathname);
    if (custBookConfirmMatch && request.method() === 'POST') {
      const bookingId = decodeURIComponent(custBookConfirmMatch[1] ?? '');
      const found = state.bookings.find((b) => b.id === bookingId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'BOOKING_NOT_FOUND' },
        });
      }
      const now = '2026-11-20T12:10:00+03:00';
      syncBookingPatch(bookingId, (b) => ({
        ...b,
        status: 'COMPLETED',
        completedAt: b.completedAt ?? now,
        statusHistory:
          b.status === 'COMPLETED'
            ? b.statusHistory
            : [
                ...b.statusHistory,
                {
                  fromStatus: b.status,
                  toStatus: 'COMPLETED',
                  actorContext: 'CUSTOMER',
                  reason: null,
                  occurredAt: now,
                },
              ],
      }));
      return route.fulfill({ json: state.bookings.find((b) => b.id === bookingId) });
    }

    const custBookCancelMatch = /^\/api\/v1\/customers\/me\/bookings\/([^/]+)\/cancel$/.exec(
      pathname,
    );
    if (custBookCancelMatch && request.method() === 'POST') {
      const bookingId = decodeURIComponent(custBookCancelMatch[1] ?? '');
      const found = state.bookings.find((b) => b.id === bookingId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'BOOKING_NOT_FOUND' },
        });
      }
      const body = (request.postDataJSON() as { reason?: string | null } | null) ?? {};
      const now = '2026-11-20T08:30:00+03:00';
      syncBookingPatch(bookingId, (b) => ({
        ...b,
        status: 'CANCELLED',
        cancelledAt: b.cancelledAt ?? now,
        cancellationReason: body.reason ?? null,
        statusHistory: [
          ...b.statusHistory,
          {
            fromStatus: b.status,
            toStatus: 'CANCELLED',
            actorContext: 'CUSTOMER',
            reason: body.reason ?? null,
            occurredAt: now,
          },
        ],
      }));
      return route.fulfill({ json: state.bookings.find((b) => b.id === bookingId) });
    }

    const custBookFeedbackMatch =
      /^\/api\/v1\/customers\/me\/bookings\/([^/]+)\/provider-feedback$/.exec(pathname);
    if (custBookFeedbackMatch && request.method() === 'POST') {
      const bookingId = decodeURIComponent(custBookFeedbackMatch[1] ?? '');
      const body = request.postDataJSON() as SubmitFeedbackRequest;
      return route.fulfill({
        status: 201,
        json: {
          id: `fb-cust-${bookingId}`,
          bookingId,
          direction: 'CUSTOMER_TO_PROVIDER',
          rating: body.rating,
          comment: body.comment ?? null,
          visible: true,
          createdAt: '2026-11-20T12:15:00+03:00',
        } satisfies FeedbackResponse,
      });
    }

    const provBookStartMatch = /^\/api\/v1\/providers\/me\/bookings\/([^/]+)\/start$/.exec(
      pathname,
    );
    if (provBookStartMatch && request.method() === 'POST') {
      const bookingId = decodeURIComponent(provBookStartMatch[1] ?? '');
      const found = providerState.bookings.find((b) => b.id === bookingId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'BOOKING_NOT_FOUND' },
        });
      }
      const now = '2026-11-20T09:05:00+03:00';
      syncBookingPatch(bookingId, (b) => ({
        ...b,
        status: 'IN_PROGRESS',
        startedAt: b.startedAt ?? now,
        statusHistory:
          b.status === 'IN_PROGRESS'
            ? b.statusHistory
            : [
                ...b.statusHistory,
                {
                  fromStatus: b.status,
                  toStatus: 'IN_PROGRESS',
                  actorContext: 'SERVICE_PROVIDER',
                  reason: null,
                  occurredAt: now,
                },
              ],
      }));
      return route.fulfill({ json: providerState.bookings.find((b) => b.id === bookingId) });
    }

    const provBookReportCompleteMatch =
      /^\/api\/v1\/providers\/me\/bookings\/([^/]+)\/report-complete$/.exec(pathname);
    if (provBookReportCompleteMatch && request.method() === 'POST') {
      const bookingId = decodeURIComponent(provBookReportCompleteMatch[1] ?? '');
      const found = providerState.bookings.find((b) => b.id === bookingId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'BOOKING_NOT_FOUND' },
        });
      }
      const now = '2026-11-20T11:45:00+03:00';
      syncBookingPatch(bookingId, (b) => ({
        ...b,
        status: 'COMPLETION_PENDING',
        providerReportedCompleteAt: b.providerReportedCompleteAt ?? now,
        statusHistory:
          b.status === 'COMPLETION_PENDING'
            ? b.statusHistory
            : [
                ...b.statusHistory,
                {
                  fromStatus: b.status,
                  toStatus: 'COMPLETION_PENDING',
                  actorContext: 'SERVICE_PROVIDER',
                  reason: null,
                  occurredAt: now,
                },
              ],
      }));
      return route.fulfill({ json: providerState.bookings.find((b) => b.id === bookingId) });
    }

    const provBookFeedbackMatch =
      /^\/api\/v1\/providers\/me\/bookings\/([^/]+)\/customer-feedback$/.exec(pathname);
    if (provBookFeedbackMatch && request.method() === 'POST') {
      const bookingId = decodeURIComponent(provBookFeedbackMatch[1] ?? '');
      const body = request.postDataJSON() as SubmitFeedbackRequest;
      return route.fulfill({
        status: 201,
        json: {
          id: `fb-prov-${bookingId}`,
          bookingId,
          direction: 'PROVIDER_TO_CUSTOMER',
          rating: body.rating,
          comment: body.comment ?? null,
          visible: true,
          createdAt: '2026-11-20T12:20:00+03:00',
        } satisfies FeedbackResponse,
      });
    }

    /* Slice 6 Conversations, Notifications, Preferences, Support, Reports & Blocks */
    if (pathname === '/api/v1/me' && request.method() === 'GET') {
      const authHeader = request.headers()['authorization'] ?? '';
      if (authHeader.includes('admin')) {
        return route.fulfill({ json: makeAccount('admin@lenny.et', ['ADMIN']) });
      }
      if (authHeader.includes('prov')) {
        return route.fulfill({
          json: makeAccount(
            providerState.profile?.email ?? 'abebe.provider@example.test',
            ['SERVICE_PROVIDER'],
          ),
        });
      }
      return route.fulfill({
        json: makeAccount(
          state.profile?.email ?? providerState.profile?.email ?? 'sara.tadesse@example.test',
          ['CUSTOMER'],
        ),
      });
    }

    if (pathname === '/api/v1/me/auth-identities/google' && request.method() === 'POST') {
      return route.fulfill({
        json: {
          provider: 'GOOGLE',
          verifiedEmail: state.profile?.email ?? 'sara.tadesse@example.test',
          linkedAt: '2026-11-18T10:00:00Z',
        } satisfies ExternalIdentityResponse,
      });
    }

    if (pathname === '/api/v1/me/conversations' && request.method() === 'GET') {
      const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
      const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '20', 10) || 20);
      const slice = sharedState.conversations.slice(pageNum * sizeNum, (pageNum + 1) * sizeNum);
      return route.fulfill({
        json: {
          items: slice,
          page: pageNum,
          size: sizeNum,
          totalItems: sharedState.conversations.length,
          totalPages: Math.ceil(sharedState.conversations.length / sizeNum),
          hasNext: (pageNum + 1) * sizeNum < sharedState.conversations.length,
        } satisfies PageResponse<ConversationResponse>,
      });
    }

    if (pathname === '/api/v1/me/conversations' && request.method() === 'POST') {
      const body = request.postDataJSON() as CreateConversationRequest;
      const existing = sharedState.conversations.find(
        (c) =>
          (body.bookingId && c.bookingId === body.bookingId) ||
          (body.requestId && c.requestId === body.requestId),
      );
      if (existing) {
        return route.fulfill({ status: 201, json: existing });
      }
      const created: ConversationResponse = {
        id: `conv-e2e-${sharedState.conversations.length + 1}`,
        customerId: 'acc-e2e-0001',
        providerId: body.counterpartAccountId ?? '11111111-1111-1111-1111-111111111111',
        bookingId: body.bookingId ?? null,
        requestId: body.requestId ?? null,
        state: 'ACTIVE',
        createdAt: '2026-11-18T09:23:00Z',
        lastActivityAt: '2026-11-18T09:23:00Z',
      };
      sharedState.conversations = [created, ...sharedState.conversations];
      sharedState.messagesByConversationId[created.id] = [];
      return route.fulfill({ status: 201, json: created });
    }

    const convReadMatch = /^\/api\/v1\/me\/conversations\/([^/]+)\/read$/.exec(pathname);
    if (convReadMatch && request.method() === 'POST') {
      const convId = decodeURIComponent(convReadMatch[1] ?? '');
      const list = sharedState.messagesByConversationId[convId] ?? [];
      const now = '2026-11-18T09:25:00Z';
      let marked = 0;
      sharedState.messagesByConversationId[convId] = list.map((m) => {
        if (m.readAt === null && m.senderAccountId !== 'acc-e2e-0001') {
          marked += 1;
          return { ...m, readAt: now };
        }
        return m;
      });
      return route.fulfill({ json: { markedReadCount: marked } });
    }

    const convMessagesMatch = /^\/api\/v1\/me\/conversations\/([^/]+)\/messages$/.exec(pathname);
    if (convMessagesMatch) {
      const convId = decodeURIComponent(convMessagesMatch[1] ?? '');
      const list = sharedState.messagesByConversationId[convId] ?? [];
      if (request.method() === 'GET') {
        const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
        const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '50', 10) || 50);
        const slice = list.slice(pageNum * sizeNum, (pageNum + 1) * sizeNum);
        return route.fulfill({
          json: {
            items: slice,
            page: pageNum,
            size: sizeNum,
            totalItems: list.length,
            totalPages: Math.ceil(list.length / sizeNum),
            hasNext: (pageNum + 1) * sizeNum < list.length,
          } satisfies PageResponse<MessageResponse>,
        });
      }
      if (request.method() === 'POST') {
        const conv = sharedState.conversations.find((c) => c.id === convId);
        const isBlocked =
          conv &&
          sharedState.blocks.some(
            (b) => b.blockedAccountId === conv.providerId || b.blockedAccountId === conv.customerId,
          );
        if (isBlocked) {
          return route.fulfill({
            status: 403,
            contentType: 'application/problem+json',
            json: {
              title: 'Conversation Blocked',
              status: 403,
              detail: 'Messaging is disabled while either participant has blocked the other.',
              code: 'CONVERSATION_BLOCKED',
            },
          });
        }
        const body = request.postDataJSON() as SendMessageRequest;
        messageSeq += 1;
        const created: MessageResponse = {
          id: `msg-e2e-${messageSeq}`,
          conversationId: convId,
          senderAccountId: 'acc-e2e-0001',
          body: body.body,
          sentAt: new Date().toISOString(),
          readAt: null,
        };
        sharedState.messagesByConversationId[convId] = [created, ...list];
        return route.fulfill({ status: 201, json: created });
      }
    }

    const convDetailMatch = /^\/api\/v1\/me\/conversations\/([^/]+)$/.exec(pathname);
    if (convDetailMatch && request.method() === 'GET') {
      const convId = decodeURIComponent(convDetailMatch[1] ?? '');
      const found = sharedState.conversations.find((c) => c.id === convId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'CONVERSATION_NOT_FOUND' },
        });
      }
      return route.fulfill({ json: found });
    }

    if (pathname === '/api/v1/me/notifications' && request.method() === 'GET') {
      const unreadOnly = searchParams.get('unreadOnly') === 'true';
      const filtered = unreadOnly
        ? state.notifications.filter((n) => n.readAt === null)
        : state.notifications;
      const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
      const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '20', 10) || 20);
      const slice = filtered.slice(pageNum * sizeNum, (pageNum + 1) * sizeNum);
      return route.fulfill({
        json: {
          items: slice,
          page: pageNum,
          size: sizeNum,
          totalItems: filtered.length,
          totalPages: Math.ceil(filtered.length / sizeNum),
          hasNext: (pageNum + 1) * sizeNum < filtered.length,
        } satisfies PageResponse<NotificationResponse>,
      });
    }

    if (pathname === '/api/v1/me/notifications/read-all' && request.method() === 'POST') {
      const now = '2026-11-18T10:00:00Z';
      let count = 0;
      state.notifications = state.notifications.map((n) => {
        if (n.readAt === null) {
          count += 1;
          return { ...n, readAt: now };
        }
        return n;
      });
      return route.fulfill({ json: { markedReadCount: count } });
    }

    const notifReadMatch = /^\/api\/v1\/me\/notifications\/([^/]+)\/read$/.exec(pathname);
    if (notifReadMatch && request.method() === 'POST') {
      const notifId = decodeURIComponent(notifReadMatch[1] ?? '');
      const now = '2026-11-18T10:00:00Z';
      state.notifications = state.notifications.map((n) =>
        n.id === notifId ? { ...n, readAt: n.readAt ?? now } : n,
      );
      const updated = state.notifications.find((n) => n.id === notifId);
      if (!updated) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'NOTIFICATION_NOT_FOUND' },
        });
      }
      return route.fulfill({ json: updated });
    }

    if (pathname === '/api/v1/me/preferences') {
      if (request.method() === 'GET') {
        return route.fulfill({ json: sharedState.preferences });
      }
      if (request.method() === 'PUT') {
        const body = request.postDataJSON() as UpdatePreferencesRequest;
        sharedState.preferences = {
          ...body,
          updatedAt: '2026-11-18T10:05:00Z',
        };
        return route.fulfill({ json: sharedState.preferences });
      }
    }

    if (pathname === '/api/v1/me/support-cases') {
      if (request.method() === 'GET') {
        const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
        const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '20', 10) || 20);
        const slice = sharedState.supportCases.slice(pageNum * sizeNum, (pageNum + 1) * sizeNum);
        return route.fulfill({
          json: {
            items: slice,
            page: pageNum,
            size: sizeNum,
            totalItems: sharedState.supportCases.length,
            totalPages: Math.ceil(sharedState.supportCases.length / sizeNum),
            hasNext: (pageNum + 1) * sizeNum < sharedState.supportCases.length,
          } satisfies PageResponse<SupportCaseResponse>,
        });
      }
      if (request.method() === 'POST') {
        const body = request.postDataJSON() as CreateSupportCaseRequest;
        caseSeq += 1;
        const created: SupportCaseResponse = {
          id: `sup-e2e-${caseSeq}`,
          creatorAccountId: 'acc-e2e-0001',
          type: body.type,
          status: 'OPEN',
          description: body.description,
          bookingId: body.bookingId ?? null,
          requestId: body.requestId ?? null,
          assignedAdminId: null,
          internalNote: null,
          resolutionOutcome: null,
          resolvedAt: null,
          createdAt: '2026-11-18T10:10:00Z',
          updatedAt: '2026-11-18T10:10:00Z',
        };
        sharedState.supportCases = [created, ...sharedState.supportCases];
        if (body.type === 'BOOKING_DISPUTE' && body.bookingId) {
          syncBookingPatch(body.bookingId, (b) => ({
            ...b,
            status: 'UNDER_REVIEW',
            statusHistory: [
              ...b.statusHistory,
              {
                fromStatus: b.status,
                toStatus: 'UNDER_REVIEW',
                actorContext: 'CUSTOMER',
                reason: 'Support dispute opened',
                occurredAt: '2026-11-18T10:10:00Z',
              },
            ],
          }));
        }
        return route.fulfill({ status: 201, json: created });
      }
    }

    const supportDetailMatch = /^\/api\/v1\/me\/support-cases\/([^/]+)$/.exec(pathname);
    if (supportDetailMatch && request.method() === 'GET') {
      const caseId = decodeURIComponent(supportDetailMatch[1] ?? '');
      const found = sharedState.supportCases.find((c) => c.id === caseId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'SUPPORT_CASE_NOT_FOUND' },
        });
      }
      return route.fulfill({ json: found });
    }

    if (pathname === '/api/v1/me/reports') {
      if (request.method() === 'GET') {
        const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
        const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '20', 10) || 20);
        const slice = sharedState.reports.slice(pageNum * sizeNum, (pageNum + 1) * sizeNum);
        return route.fulfill({
          json: {
            items: slice,
            page: pageNum,
            size: sizeNum,
            totalItems: sharedState.reports.length,
            totalPages: Math.ceil(sharedState.reports.length / sizeNum),
            hasNext: (pageNum + 1) * sizeNum < sharedState.reports.length,
          } satisfies PageResponse<ReportResponse>,
        });
      }
      if (request.method() === 'POST') {
        const body = request.postDataJSON() as CreateReportRequest;
        reportSeq += 1;
        const created: ReportResponse = {
          id: `rep-e2e-${reportSeq}`,
          reporterAccountId: 'acc-e2e-0001',
          reportedAccountId: body.reportedAccountId,
          category: body.category,
          description: body.description,
          relatedEntityType: body.relatedEntityType ?? null,
          relatedEntityId: body.relatedEntityId ?? null,
          status: 'OPEN',
          moderationNote: null,
          reviewedAt: null,
          createdAt: '2026-11-18T10:15:00Z',
        };
        sharedState.reports = [created, ...sharedState.reports];
        return route.fulfill({ status: 201, json: created });
      }
    }

    if (pathname === '/api/v1/me/blocks') {
      if (request.method() === 'GET') {
        return route.fulfill({ json: sharedState.blocks });
      }
      if (request.method() === 'POST') {
        const body = request.postDataJSON() as CreateBlockRequest;
        const created: BlockResponse = {
          blockedAccountId: body.blockedAccountId,
          reasonCategory: body.reasonCategory ?? 'OTHER',
          createdAt: '2026-11-18T10:20:00Z',
        };
        sharedState.blocks = [
          created,
          ...sharedState.blocks.filter((b) => b.blockedAccountId !== body.blockedAccountId),
        ];
        return route.fulfill({ status: 201, json: created });
      }
    }

    const blockDeleteMatch = /^\/api\/v1\/me\/blocks\/([^/]+)$/.exec(pathname);
    if (blockDeleteMatch && request.method() === 'DELETE') {
      const blockedId = decodeURIComponent(blockDeleteMatch[1] ?? '');
      sharedState.blocks = sharedState.blocks.filter((b) => b.blockedAccountId !== blockedId);
      return route.fulfill({ status: 204 });
    }

    /* Slice 7 Admin Console Endpoints */
    if (pathname === '/api/v1/admin/dashboard' && request.method() === 'GET') {
      return route.fulfill({ json: adminState.dashboard });
    }

    if (pathname === '/api/v1/admin/audit-events' && request.method() === 'GET') {
      const actorId = searchParams.get('actorId');
      const eventType = searchParams.get('eventType');
      const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
      const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '20', 10) || 20);
      const filtered = adminState.auditEvents.filter((evt) => {
        if (actorId && evt.actorAccountId !== actorId) return false;
        if (eventType && evt.eventType !== eventType) return false;
        return true;
      });
      const slice = filtered.slice(pageNum * sizeNum, (pageNum + 1) * sizeNum);
      return route.fulfill({
        json: {
          items: slice,
          page: pageNum,
          size: sizeNum,
          totalItems: filtered.length,
          totalPages: Math.ceil(filtered.length / sizeNum),
          hasNext: (pageNum + 1) * sizeNum < filtered.length,
        } satisfies PageResponse<AdminActivityEvent>,
      });
    }

    if (pathname === '/api/v1/admin/verifications' && request.method() === 'GET') {
      const subjectType = searchParams.get('subjectType');
      const status = searchParams.get('status');
      const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
      const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '20', 10) || 20);
      const filtered = adminState.verifications.filter((v) => {
        if (subjectType && v.subjectType !== subjectType) return false;
        if (status && v.status !== status) return false;
        return true;
      });
      const slice: VerificationSummaryResponse[] = filtered
        .slice(pageNum * sizeNum, (pageNum + 1) * sizeNum)
        .map((v) => ({
          id: v.id,
          subjectType: v.subjectType,
          subjectUserId: v.subjectUserId,
          status: v.status,
          submittedAt: v.submittedAt,
          updatedAt: v.updatedAt,
        }));
      return route.fulfill({
        json: {
          items: slice,
          page: pageNum,
          size: sizeNum,
          totalItems: filtered.length,
          totalPages: Math.ceil(filtered.length / sizeNum),
          hasNext: (pageNum + 1) * sizeNum < filtered.length,
        } satisfies PageResponse<VerificationSummaryResponse>,
      });
    }

    const adminVerifDecisionMatch = /^\/api\/v1\/admin\/verifications\/([^/]+)\/decision$/.exec(
      pathname,
    );
    if (adminVerifDecisionMatch && request.method() === 'POST') {
      const verId = decodeURIComponent(adminVerifDecisionMatch[1] ?? '');
      const existing = adminState.verifications.find((v) => v.id === verId);
      if (!existing) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'VERIFICATION_NOT_FOUND' },
        });
      }
      if (existing.status !== 'PENDING' || !existing.submittedAt) {
        return route.fulfill({
          status: 409,
          contentType: 'application/problem+json',
          json: {
            title: 'Invalid Transition',
            status: 409,
            code: 'INVALID_VERIFICATION_TRANSITION',
          },
        });
      }
      const body = request.postDataJSON() as VerificationDecisionRequest;
      const now = '2026-11-18T11:15:00Z';
      const updated: VerificationResponse = {
        ...existing,
        status: body.decision,
        reviewedAt: now,
        reviewerAdminId: 'acc-admin-e2e-0001',
        decisionReason: body.reason,
        decisions: [
          ...existing.decisions,
          {
            decidedAt: now,
            reason: body.reason,
            resultingStatus: body.decision,
            reviewerAdminId: 'acc-admin-e2e-0001',
          },
        ],
        updatedAt: now,
      };
      adminState.verifications = adminState.verifications.map((v) =>
        v.id === verId ? updated : v,
      );
      adminState.auditEvents = [
        {
          id: `evt-ver-${Date.now()}`,
          eventType: 'VERIFICATION_DECIDED',
          actorAccountId: 'acc-admin-e2e-0001',
          subjectType: 'VERIFICATION',
          subjectId: verId,
          occurredAt: now,
        },
        ...adminState.auditEvents,
      ];
      return route.fulfill({ json: updated });
    }

    const adminVerifDetailMatch = /^\/api\/v1\/admin\/verifications\/([^/]+)$/.exec(pathname);
    if (adminVerifDetailMatch && request.method() === 'GET') {
      const verId = decodeURIComponent(adminVerifDetailMatch[1] ?? '');
      const found = adminState.verifications.find((v) => v.id === verId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'VERIFICATION_NOT_FOUND' },
        });
      }
      return route.fulfill({ json: found });
    }

    const adminAccountStatusMatch = /^\/api\/v1\/admin\/accounts\/([^/]+)\/status$/.exec(
      pathname,
    );
    if (adminAccountStatusMatch && request.method() === 'POST') {
      const accountId = decodeURIComponent(adminAccountStatusMatch[1] ?? '');
      if (accountId === 'acc-admin-e2e-0001') {
        return route.fulfill({
          status: 409,
          contentType: 'application/problem+json',
          json: {
            title: 'Forbidden',
            status: 409,
            detail: 'Administrators cannot alter their own account status.',
            code: 'SELF_STATUS_CHANGE_FORBIDDEN',
          },
        });
      }
      const body = request.postDataJSON() as ChangeAccountStatusRequest;
      const now = '2026-11-18T11:30:00Z';
      const existing = adminState.accountStatusesById[accountId];
      const updated: AdminAccountResponse = {
        id: accountId,
        roles: existing?.roles ?? ['SERVICE_PROVIDER'],
        status: body.status,
        updatedAt: now,
      };
      adminState.accountStatusesById[accountId] = updated;
      adminState.auditEvents = [
        {
          id: `evt-acct-${Date.now()}`,
          eventType: 'ACCOUNT_STATUS_CHANGED',
          actorAccountId: accountId,
          subjectType: 'ACCOUNT',
          subjectId: accountId,
          occurredAt: now,
        },
        ...adminState.auditEvents,
      ];
      return route.fulfill({ json: updated });
    }

    /* Slice 8 Admin Moderation, Support, Feedback & Categories Endpoints */
    if (pathname === '/api/v1/admin/support-cases' && request.method() === 'GET') {
      const status = searchParams.get('status');
      const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
      const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '20', 10) || 20);
      const filtered = adminState.supportCases.filter((c) => (!status ? true : c.status === status));
      const slice = filtered.slice(pageNum * sizeNum, (pageNum + 1) * sizeNum);
      return route.fulfill({
        json: {
          items: slice,
          page: pageNum,
          size: sizeNum,
          totalItems: filtered.length,
          totalPages: Math.ceil(filtered.length / sizeNum),
          hasNext: (pageNum + 1) * sizeNum < filtered.length,
        } satisfies PageResponse<SupportCaseResponse>,
      });
    }

    const adminSupportReviewMatch = /^\/api\/v1\/admin\/support-cases\/([^/]+)\/review$/.exec(
      pathname,
    );
    if (adminSupportReviewMatch && request.method() === 'POST') {
      const caseId = decodeURIComponent(adminSupportReviewMatch[1] ?? '');
      const existing = adminState.supportCases.find((c) => c.id === caseId);
      if (!existing) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'SUPPORT_CASE_NOT_FOUND' },
        });
      }
      const body = request.postDataJSON() as ReviewSupportCaseRequest;
      const now = '2026-11-18T12:00:00Z';
      const updated: SupportCaseResponse = {
        ...existing,
        status: body.status,
        assignedAdminId: 'acc-admin-e2e-0001',
        internalNote: body.internalNote !== undefined ? body.internalNote : existing.internalNote,
        resolutionOutcome:
          body.resolutionOutcome !== undefined ? body.resolutionOutcome : existing.resolutionOutcome,
        resolvedAt: body.status === 'RESOLVED' ? now : existing.resolvedAt,
        updatedAt: now,
      };
      adminState.supportCases = adminState.supportCases.map((c) => (c.id === caseId ? updated : c));
      return route.fulfill({ json: updated });
    }

    const adminSupportDetailMatch = /^\/api\/v1\/admin\/support-cases\/([^/]+)$/.exec(pathname);
    if (adminSupportDetailMatch && request.method() === 'GET') {
      const caseId = decodeURIComponent(adminSupportDetailMatch[1] ?? '');
      const found = adminState.supportCases.find((c) => c.id === caseId);
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'SUPPORT_CASE_NOT_FOUND' },
        });
      }
      return route.fulfill({ json: found });
    }

    if (pathname === '/api/v1/admin/reports' && request.method() === 'GET') {
      const status = searchParams.get('status');
      const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
      const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '20', 10) || 20);
      const filtered = adminState.reports.filter((r) => (!status ? true : r.status === status));
      const slice = filtered.slice(pageNum * sizeNum, (pageNum + 1) * sizeNum);
      return route.fulfill({
        json: {
          items: slice,
          page: pageNum,
          size: sizeNum,
          totalItems: filtered.length,
          totalPages: Math.ceil(filtered.length / sizeNum),
          hasNext: (pageNum + 1) * sizeNum < filtered.length,
        } satisfies PageResponse<ReportResponse>,
      });
    }

    const adminReportReviewMatch = /^\/api\/v1\/admin\/reports\/([^/]+)\/review$/.exec(pathname);
    if (adminReportReviewMatch && request.method() === 'POST') {
      const reportId = decodeURIComponent(adminReportReviewMatch[1] ?? '');
      const existing = adminState.reports.find((r) => r.id === reportId);
      if (!existing) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'REPORT_NOT_FOUND' },
        });
      }
      const body = request.postDataJSON() as ReviewReportRequest;
      const updated: ReportResponse = {
        ...existing,
        status: body.status,
        moderationNote:
          body.moderationNote !== undefined ? body.moderationNote : existing.moderationNote,
        reviewedAt: '2026-11-18T12:10:00Z',
      };
      adminState.reports = adminState.reports.map((r) => (r.id === reportId ? updated : r));
      return route.fulfill({ json: updated });
    }

    if (pathname === '/api/v1/admin/feedback' && request.method() === 'GET') {
      const pageNum = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
      const sizeNum = Math.max(1, Number.parseInt(searchParams.get('size') ?? '20', 10) || 20);
      const slice = adminState.feedback.slice(pageNum * sizeNum, (pageNum + 1) * sizeNum);
      return route.fulfill({
        json: {
          items: slice,
          page: pageNum,
          size: sizeNum,
          totalItems: adminState.feedback.length,
          totalPages: Math.ceil(adminState.feedback.length / sizeNum),
          hasNext: (pageNum + 1) * sizeNum < adminState.feedback.length,
        } satisfies PageResponse<AdminFeedbackResponse>,
      });
    }

    const adminFeedbackModMatch = /^\/api\/v1\/admin\/feedback\/([^/]+)\/moderation$/.exec(
      pathname,
    );
    if (adminFeedbackModMatch && request.method() === 'POST') {
      const feedbackId = decodeURIComponent(adminFeedbackModMatch[1] ?? '');
      const existing = adminState.feedback.find((f) => f.id === feedbackId);
      if (!existing) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'FEEDBACK_NOT_FOUND' },
        });
      }
      const body = request.postDataJSON() as ModerateFeedbackRequest;
      const updated: AdminFeedbackResponse = {
        ...existing,
        visible: body.visible,
        moderatedAt: '2026-11-18T12:20:00Z',
        moderatedBy: 'acc-admin-e2e-0001',
        moderationReason: body.reason !== undefined ? body.reason : existing.moderationReason,
      };
      adminState.feedback = adminState.feedback.map((f) => (f.id === feedbackId ? updated : f));
      return route.fulfill({ json: updated });
    }

    if (pathname === '/api/v1/admin/categories') {
      if (request.method() === 'GET') {
        return route.fulfill({ json: adminState.categories });
      }
      if (request.method() === 'POST') {
        const body = request.postDataJSON() as CreateCategoryRequest;
        const normalizedEn = body.nameEn.trim().toLowerCase();
        const siblings = body.parentId
          ? (adminState.categories.find((c) => c.id === body.parentId)?.subcategories ?? [])
          : adminState.categories;
        if (siblings.some((c) => c.name.en.trim().toLowerCase() === normalizedEn)) {
          return route.fulfill({
            status: 409,
            contentType: 'application/problem+json',
            json: {
              title: 'Conflict',
              status: 409,
              detail: 'A category with this English name already exists under the selected parent.',
              code: 'CATEGORY_DUPLICATE',
            },
          });
        }
        adminCategorySeq += 1;
        const now = '2026-11-18T12:30:00Z';
        const created: CategoryResponse = {
          id: `cat-e2e-${adminCategorySeq}`,
          name: { en: body.nameEn.trim(), am: body.nameAm.trim() },
          description: body.description ?? null,
          parentId: body.parentId ?? null,
          active: body.active,
          subcategories: [],
          createdAt: now,
          updatedAt: now,
        };
        if (created.parentId) {
          adminState.categories = adminState.categories.map((root) =>
            root.id === created.parentId
              ? { ...root, subcategories: [...root.subcategories, created] }
              : root,
          );
        } else {
          adminState.categories = [...adminState.categories, created];
        }
        return route.fulfill({ status: 201, json: created });
      }
    }

    const adminCategoryPatchMatch = /^\/api\/v1\/admin\/categories\/([^/]+)$/.exec(pathname);
    if (adminCategoryPatchMatch && request.method() === 'PATCH') {
      const categoryId = decodeURIComponent(adminCategoryPatchMatch[1] ?? '');
      const body = request.postDataJSON() as UpdateCategoryRequest;
      const now = '2026-11-18T12:35:00Z';
      let updatedCategory: CategoryResponse | null = null;

      adminState.categories = adminState.categories.map((root) => {
        if (root.id === categoryId) {
          updatedCategory = {
            ...root,
            active: typeof body.active === 'boolean' ? body.active : root.active,
            name: {
              en: typeof body.nameEn === 'string' ? body.nameEn : root.name.en,
              am: typeof body.nameAm === 'string' ? body.nameAm : root.name.am,
            },
            description:
              body.description !== undefined ? body.description : root.description,
            updatedAt: now,
          };
          return updatedCategory;
        }
        return {
          ...root,
          subcategories: root.subcategories.map((sub) => {
            if (sub.id === categoryId) {
              updatedCategory = {
                ...sub,
                active: typeof body.active === 'boolean' ? body.active : sub.active,
                name: {
                  en: typeof body.nameEn === 'string' ? body.nameEn : sub.name.en,
                  am: typeof body.nameAm === 'string' ? body.nameAm : sub.name.am,
                },
                description:
                  body.description !== undefined ? body.description : sub.description,
                updatedAt: now,
              };
              return updatedCategory;
            }
            return sub;
          }),
        };
      });

      if (!updatedCategory) {
        return route.fulfill({
          status: 404,
          contentType: 'application/problem+json',
          json: { title: 'Not Found', status: 404, code: 'CATEGORY_NOT_FOUND' },
        });
      }
      return route.fulfill({ json: updatedCategory });
    }

    /* Authentication Endpoints */
    if (pathname === '/api/v1/auth/register/customers' && request.method() === 'POST') {
      const body = request.postDataJSON() as { email: string };
      return route.fulfill({
        status: 201,
        json: {
          tokenType: 'Bearer',
          accessToken: 'e2e-cust-jwt',
          accessTokenExpiresAt: '2026-12-01T00:00:00Z',
          refreshToken: 'e2e-cust-ref',
          refreshTokenExpiresAt: '2026-12-30T00:00:00Z',
          user: makeAccount(body.email, ['CUSTOMER']),
        } satisfies AuthResponse,
      });
    }

    if (pathname === '/api/v1/auth/register/service-providers' && request.method() === 'POST') {
      const body = request.postDataJSON() as { email: string };
      return route.fulfill({
        status: 201,
        json: {
          tokenType: 'Bearer',
          accessToken: 'e2e-prov-jwt',
          accessTokenExpiresAt: '2026-12-01T00:00:00Z',
          refreshToken: 'e2e-prov-ref',
          refreshTokenExpiresAt: '2026-12-30T00:00:00Z',
          user: makeAccount(body.email, ['SERVICE_PROVIDER']),
        } satisfies AuthResponse,
      });
    }

    if (pathname === '/api/v1/auth/login' && request.method() === 'POST') {
      const body = request.postDataJSON() as { email: string };
      const roles: AccountResponse['roles'] = body.email.includes('admin')
        ? ['ADMIN']
        : body.email.includes('provider')
          ? ['SERVICE_PROVIDER']
          : ['CUSTOMER'];
      return route.fulfill({
        json: {
          tokenType: 'Bearer',
          accessToken: 'e2e-login-jwt',
          accessTokenExpiresAt: '2026-12-01T00:00:00Z',
          refreshToken: 'e2e-login-ref',
          refreshTokenExpiresAt: '2026-12-30T00:00:00Z',
          user: makeAccount(body.email, roles),
        } satisfies AuthResponse,
      });
    }

    if (pathname === '/api/v1/auth/logout' && request.method() === 'POST') {
      return route.fulfill({ status: 204 });
    }

    return route.fulfill({
      status: 404,
      contentType: 'application/problem+json',
      json: { title: 'Not mocked', status: 404, detail: `No mock for ${pathname}` },
    });
  });
}
