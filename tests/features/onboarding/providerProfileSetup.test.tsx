import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  CategoryResponse,
  ContactVerificationResponse,
  DistrictResponse,
  PhoneOtpRequestedResponse,
  ProviderCategoriesRequest,
  ProviderOnboardingStatusResponse,
  ProviderProfileRequest,
  ProviderProfileResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const DISTRICTS: DistrictResponse[] = [
  { id: 'bole', name: 'Bole', city: 'Addis Ababa' },
  { id: 'yeka', name: 'Yeka', city: 'Addis Ababa' },
  { id: 'kirkos', name: 'Kirkos', city: 'Addis Ababa' },
];

const CATEGORIES: CategoryResponse[] = [
  {
    id: 'cat-plumb',
    name: { en: 'Plumbing', am: 'የቧንቧ ስራ' },
    description: 'Residential pipe and fixture repairs',
    parentId: null,
    active: true,
    subcategories: [
      {
        id: 'sub-leak',
        name: { en: 'Leak Repair', am: 'የፍሳሽ ጥገና' },
        description: null,
        parentId: 'cat-plumb',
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
    id: 'cat-elec',
    name: { en: 'Electrical', am: 'የኤሌክትሪክ ስራ' },
    description: 'Home wiring and panel service',
    parentId: null,
    active: true,
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
];

function makeProviderAuth(overrides: Partial<AccountResponse> = {}): AuthResponse {
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-provider-setup',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-provider-setup',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user: {
      id: 'acc-prov-0001',
      email: 'abebe@example.test',
      phone: null,
      status: 'ACTIVE',
      roles: ['SERVICE_PROVIDER'],
      contactVerification: { emailVerified: true, phoneVerified: false },
      marketplaceVerifications: [{ role: 'SERVICE_PROVIDER', status: 'PENDING' }],
      createdAt: '2026-11-01T08:00:00Z',
      updatedAt: '2026-11-01T08:00:00Z',
      ...overrides,
    },
  };
}

function makeProviderOnboarding(
  overrides: Partial<ProviderOnboardingStatusResponse> = {},
): ProviderOnboardingStatusResponse {
  return {
    accountStatus: 'ACTIVE',
    role: 'SERVICE_PROVIDER',
    setupStatus: 'NOT_STARTED',
    setupComplete: false,
    verificationStatus: 'PENDING',
    verificationSubmittedAt: null,
    marketplaceEligible: false,
    contactVerification: { emailVerified: true, phoneVerified: false },
    requirements: {
      fullNameProvided: false,
      professionalProfileProvided: false,
      requiredContactVerified: true,
    },
    ...overrides,
  };
}

function makeProviderProfile(
  overrides: Partial<ProviderProfileResponse> = {},
): ProviderProfileResponse {
  return {
    accountId: 'acc-prov-0001',
    email: 'abebe@example.test',
    emailVerified: true,
    fullName: 'Abebe Alemayehu',
    phone: '+251911234567',
    phoneVerified: false,
    experienceYears: 5,
    pricingSummary: 'Pipe leak repair from ETB 500',
    professionalDescription:
      'Experienced residential plumber handling PPR piping, drain repairs, and sanitary fixtures across Bole.',
    portfolioSummary: 'Completed 30+ kitchen and bathroom installations in Bole.',
    profilePhotoAvailable: false,
    profilePhotoUrl: null,
    serviceArea: 'Bole',
    setupComplete: true,
    skills: ['Leak Repair'],
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
    ...overrides,
  };
}

describe('Provider Profile Setup — Onboarding Step 1 (/provider/onboarding/profile)', () => {
  it('handles 404 on initial profile GET cleanly, saves ProviderProfileRequest + ProviderCategoriesRequest, refreshes onboarding requirements, and advances to Step 2', async () => {
    let savedProfilePayload: ProviderProfileRequest | null = null;
    let savedCategoriesPayload: ProviderCategoriesRequest | null = null;
    let onboardingCalls = 0;

    server.use(
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/providers/me/onboarding', () => {
        onboardingCalls += 1;
        if (onboardingCalls > 1) {
          return HttpResponse.json(
            makeProviderOnboarding({
              setupStatus: 'COMPLETE',
              setupComplete: true,
              requirements: {
                fullNameProvided: true,
                professionalProfileProvided: true,
                requiredContactVerified: true,
              },
            }),
          );
        }
        return HttpResponse.json(makeProviderOnboarding());
      }),
      http.get('/api/v1/providers/me/profile', () =>
        HttpResponse.json(
          {
            title: 'Not Found',
            status: 404,
            detail: 'Provider profile has not been created yet.',
            code: 'PROFILE_NOT_FOUND',
          },
          { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.get('/api/v1/providers/me/categories', () => HttpResponse.json([])),
      http.put('/api/v1/providers/me/profile', async ({ request }) => {
        savedProfilePayload = (await request.json()) as ProviderProfileRequest;
        return HttpResponse.json(
          makeProviderProfile({
            fullName: savedProfilePayload.fullName ?? null,
            email: savedProfilePayload.email ?? 'abebe@example.test',
            phone: savedProfilePayload.phone ?? null,
            experienceYears: savedProfilePayload.experienceYears,
            pricingSummary: savedProfilePayload.pricingSummary,
            professionalDescription: savedProfilePayload.professionalDescription,
            portfolioSummary: savedProfilePayload.portfolioSummary ?? null,
            serviceArea: savedProfilePayload.serviceArea,
            skills: savedProfilePayload.skills,
          }),
        );
      }),
      http.put('/api/v1/providers/me/categories', async ({ request }) => {
        savedCategoriesPayload = (await request.json()) as ProviderCategoriesRequest;
        return HttpResponse.json([CATEGORIES[0]]);
      }),
      http.get('/api/v1/providers/me/verification', () =>
        HttpResponse.json({
          id: 'ver-prov-1',
          subjectType: 'PROVIDER',
          subjectUserId: 'acc-prov-0001',
          status: 'PENDING',
          submittedAt: null,
          reviewedAt: null,
          reviewerAdminId: null,
          decisionReason: null,
          decisions: [],
          submissions: [],
          createdAt: '2026-11-01T08:00:00Z',
          updatedAt: '2026-11-01T08:00:00Z',
        }),
      ),
    );

    const { user, container } = renderAppAt('/provider/onboarding/profile', {
      authResponse: makeProviderAuth(),
    });

    await screen.findByRole('heading', { name: /set up your professional profile/i });
    // 404 on first-time profile GET must NOT trigger an error alert
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // Non-binding ETB pricing disclaimer must be visible
    expect(container.textContent).toMatch(/non-binding|baseline|proposal/i);

    await user.type(screen.getByLabelText(/full name/i), 'Abebe Alemayehu');
    await user.type(screen.getByLabelText(/phone number/i), '+251911234567');
    await user.selectOptions(screen.getByLabelText(/primary service area/i), 'Bole');

    // Select category checkbox/toggle
    await user.click(screen.getByRole('checkbox', { name: /plumbing/i }));

    const expInput = screen.getByLabelText(/years of experience/i);
    await user.clear(expInput);
    await user.type(expInput, '6');

    await user.type(screen.getByLabelText(/add skill/i), 'PPR Piping');
    await user.click(screen.getByRole('button', { name: /^add skill$/i }));

    await user.type(
      screen.getByLabelText(/professional description/i),
      'Experienced residential plumber handling PPR piping, drain repairs, and sanitary fixtures in Bole.',
    );
    await user.type(
      screen.getByLabelText(/pricing summary/i),
      'Pipe leak repair from ETB 500; Sanitary fixture installation from ETB 800.',
    );

    await user.click(screen.getByRole('button', { name: /save & continue to verification/i }));

    await waitFor(() => {
      expect(savedProfilePayload).toEqual({
        email: 'abebe@example.test',
        fullName: 'Abebe Alemayehu',
        phone: '+251911234567',
        experienceYears: 6,
        pricingSummary:
          'Pipe leak repair from ETB 500; Sanitary fixture installation from ETB 800.',
        professionalDescription:
          'Experienced residential plumber handling PPR piping, drain repairs, and sanitary fixtures in Bole.',
        portfolioSummary: null,
        serviceArea: 'Bole',
        skills: ['PPR Piping'],
      });
      expect(savedCategoriesPayload).toEqual({
        categoryIds: ['cat-plumb'],
      });
      expect(onboardingCalls).toBeGreaterThanOrEqual(2);
      expect(window.location.pathname).toBe('/provider/onboarding/verification');
    });
  });

  it('enforces minimum 20 chars on professionalDescription, 0-80 on experienceYears, and >=1 category selection before calling API', async () => {
    let putCalled = 0;

    server.use(
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/providers/me/onboarding', () => HttpResponse.json(makeProviderOnboarding())),
      http.get('/api/v1/providers/me/profile', () =>
        HttpResponse.json({ title: 'Not Found', status: 404 }, { status: 404 }),
      ),
      http.get('/api/v1/providers/me/categories', () => HttpResponse.json([])),
      http.put('/api/v1/providers/me/profile', () => {
        putCalled += 1;
        return HttpResponse.json(makeProviderProfile());
      }),
    );

    const { user } = renderAppAt('/provider/onboarding/profile', {
      authResponse: makeProviderAuth(),
    });

    await screen.findByRole('heading', { name: /set up your professional profile/i });

    await user.type(screen.getByLabelText(/full name/i), 'Abebe Alemayehu');
    await user.selectOptions(screen.getByLabelText(/primary service area/i), 'Bole');

    const expInput = screen.getByLabelText(/years of experience/i);
    await user.clear(expInput);
    await user.type(expInput, '85');

    await user.type(screen.getByLabelText(/professional description/i), 'Too short desc');
    await user.type(screen.getByLabelText(/pricing summary/i), 'ETB 500');

    await user.click(screen.getByRole('button', { name: /save profile/i }));

    expect(await screen.findByText(/at least 20 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/between 0 and 80/i)).toBeInTheDocument();
    expect(screen.getByText(/select at least one service category/i)).toBeInTheDocument();
    expect(putCalled).toBe(0);
  });

  it('uploads profile photo via FormData part "file" with Blob preview, removes photo, and supports inline Phone OTP verification', async () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:http://localhost/prov-avatar-1');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    let currentPhotoUrl: string | null = null;
    let photoUploadContentType = '';
    let hasFilePart = false;
    let photoDownloadAuth: string | null = null;
    let photoDownloadCache: string | null = null;
    let deleted = false;
    let phoneVerified = false;
    let verifiedPayload: unknown = null;

    server.use(
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json(
          makeProviderOnboarding({
            setupStatus: 'COMPLETE',
            setupComplete: true,
            contactVerification: { emailVerified: true, phoneVerified },
          }),
        ),
      ),
      http.get('/api/v1/providers/me/profile', () =>
        HttpResponse.json(
          makeProviderProfile({
            profilePhotoUrl: currentPhotoUrl,
            profilePhotoAvailable: Boolean(currentPhotoUrl),
            phoneVerified,
          }),
        ),
      ),
      http.get('/api/v1/providers/me/categories', () => HttpResponse.json([CATEGORIES[0]])),
      http.put('/api/v1/me/profile-photo', async ({ request }) => {
        photoUploadContentType = request.headers.get('Content-Type') ?? '';
        const fd = await request.formData();
        hasFilePart = fd.get('file') instanceof File;
        currentPhotoUrl = '/api/v1/me/profile-photo?v=prov-v1';
        return HttpResponse.json({ profilePhotoUrl: currentPhotoUrl });
      }),
      http.get('/api/v1/me/profile-photo', ({ request }) => {
        photoDownloadAuth = request.headers.get('Authorization');
        photoDownloadCache = request.headers.get('Cache-Control');
        return new HttpResponse(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        });
      }),
      http.delete('/api/v1/me/profile-photo', () => {
        deleted = true;
        currentPhotoUrl = null;
        return new HttpResponse(null, { status: 204 });
      }),
      http.post('/api/v1/me/contact-verification/phone/otp', () =>
        HttpResponse.json<PhoneOtpRequestedResponse>(
          {
            challengeId: 'chal-prov-1111',
            expiresAt: new Date(Date.now() + 300_000).toISOString(),
            resendAvailableAt: new Date(Date.now() + 250).toISOString(),
          },
          { status: 202 },
        ),
      ),
      http.post('/api/v1/me/contact-verification/phone/otp/verify', async ({ request }) => {
        verifiedPayload = await request.json();
        phoneVerified = true;
        return HttpResponse.json<ContactVerificationResponse>({
          emailVerified: true,
          phoneVerified: true,
        });
      }),
    );

    const { user, unmount } = renderAppAt('/provider/onboarding/profile', {
      authResponse: makeProviderAuth({ phone: '+251911234567' }),
    });

    await screen.findByDisplayValue('Abebe Alemayehu');

    // Upload & delete photo
    const photoInput = screen.getByLabelText(/upload profile photo/i);
    const pngFile = new File([new Uint8Array([137, 80, 78, 71])], 'abebe.png', {
      type: 'image/png',
    });
    await user.upload(photoInput, pngFile);

    await waitFor(() => {
      expect(hasFilePart).toBe(true);
      expect(photoUploadContentType).toContain('multipart/form-data; boundary=');
      expect(photoDownloadAuth).toBe('Bearer jwt-provider-setup');
      expect(photoDownloadCache).toBe('no-store');
      expect(createObjectUrlSpy).toHaveBeenCalled();
    });

    const avatarImg = await screen.findByAltText(/provider profile photo/i);
    expect(avatarImg).toHaveAttribute('src', 'blob:http://localhost/prov-avatar-1');

    await user.click(screen.getByRole('button', { name: /remove photo/i }));
    await waitFor(() => expect(deleted).toBe(true));

    // Phone OTP flow
    await user.click(screen.getByRole('button', { name: /send code/i }));
    expect(await screen.findByRole('button', { name: /resend code in/i })).toBeDisabled();

    await user.type(screen.getByLabelText(/6-digit verification code/i), '654321');
    await user.click(screen.getByRole('button', { name: /verify code/i }));

    await waitFor(() => {
      expect(verifiedPayload).toEqual({
        challengeId: 'chal-prov-1111',
        code: '654321',
      });
    });
    expect(await screen.findByText(/phone verified/i)).toBeInTheDocument();

    unmount();
    expect(revokeObjectUrlSpy).toHaveBeenCalled();
  });

  it('surfaces ProblemAlert with code and requestId for PROFILE_INVALID, CATEGORY_INACTIVE, PROFILE_PHOTO_TOO_LARGE, and identity.otp_rate_limited', async () => {
    const errors = [
      {
        endpoint: 'profile',
        code: 'PROFILE_INVALID',
        status: 400,
        detail: 'Pricing summary is invalid.',
      },
      {
        endpoint: 'categories',
        code: 'CATEGORY_INACTIVE',
        status: 409,
        detail: 'Selected category is no longer active.',
      },
    ];

    for (const err of errors) {
      server.use(
        http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
        http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
        http.get('/api/v1/providers/me/onboarding', () =>
          HttpResponse.json(makeProviderOnboarding()),
        ),
        http.get('/api/v1/providers/me/profile', () =>
          HttpResponse.json(makeProviderProfile()),
        ),
        http.get('/api/v1/providers/me/categories', () => HttpResponse.json([CATEGORIES[0]])),
        http.put('/api/v1/providers/me/profile', () =>
          err.endpoint === 'profile'
            ? HttpResponse.json(
                {
                  title: 'Invalid Profile',
                  status: err.status,
                  detail: err.detail,
                  code: err.code,
                  requestId: `req-${err.code}`,
                },
                { status: err.status, headers: { 'Content-Type': 'application/problem+json' } },
              )
            : HttpResponse.json(makeProviderProfile()),
        ),
        http.put('/api/v1/providers/me/categories', () =>
          err.endpoint === 'categories'
            ? HttpResponse.json(
                {
                  title: 'Category Conflict',
                  status: err.status,
                  detail: err.detail,
                  code: err.code,
                  requestId: `req-${err.code}`,
                },
                { status: err.status, headers: { 'Content-Type': 'application/problem+json' } },
              )
            : HttpResponse.json([CATEGORIES[0]]),
        ),
      );

      const { user, unmount } = renderAppAt('/provider/onboarding/profile', {
        authResponse: makeProviderAuth(),
      });
      await screen.findByDisplayValue('Abebe Alemayehu');
      await user.click(screen.getByRole('button', { name: /save profile/i }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(err.code);
      expect(alert).toHaveTextContent(`req-${err.code}`);
      unmount();
    }

    // Photo 413 + OTP 429
    server.use(
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/providers/me/onboarding', () => HttpResponse.json(makeProviderOnboarding())),
      http.get('/api/v1/providers/me/profile', () => HttpResponse.json(makeProviderProfile())),
      http.get('/api/v1/providers/me/categories', () => HttpResponse.json([CATEGORIES[0]])),
      http.put('/api/v1/me/profile-photo', () =>
        HttpResponse.json(
          {
            title: 'Payload Too Large',
            status: 413,
            detail: 'Photo exceeds 10 MiB limit.',
            code: 'PROFILE_PHOTO_TOO_LARGE',
            requestId: 'req-photo-413',
          },
          { status: 413, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.post('/api/v1/me/contact-verification/phone/otp', () =>
        HttpResponse.json(
          {
            title: 'Too Many Requests',
            status: 429,
            detail: 'Wait before requesting another code.',
            code: 'identity.otp_rate_limited',
            requestId: 'req-otp-429',
          },
          { status: 429, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    const { user } = renderAppAt('/provider/onboarding/profile', {
      authResponse: makeProviderAuth({ phone: '+251911234567' }),
    });
    await screen.findByDisplayValue('Abebe Alemayehu');

    const photoInput = screen.getByLabelText(/upload profile photo/i);
    fireEvent.change(photoInput, {
      target: {
        files: [new File([new Uint8Array([137, 80, 78, 71])], 'photo.png', { type: 'image/png' })],
      },
    });
    expect(await screen.findByText(/PROFILE_PHOTO_TOO_LARGE/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /send code/i }));
    expect(await screen.findByText(/identity\.otp_rate_limited/)).toBeInTheDocument();
  });
});
