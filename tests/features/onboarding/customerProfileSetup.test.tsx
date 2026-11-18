import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  ContactVerificationResponse,
  CustomerOnboardingStatusResponse,
  CustomerProfileRequest,
  CustomerProfileResponse,
  DistrictResponse,
  PhoneOtpRequestedResponse,
  VerificationResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const DISTRICTS: DistrictResponse[] = [
  { id: 'bole', name: 'Bole', city: 'Addis Ababa' },
  { id: 'yeka', name: 'Yeka', city: 'Addis Ababa' },
  { id: 'kirkos', name: 'Kirkos', city: 'Addis Ababa' },
  { id: 'arada', name: 'Arada', city: 'Addis Ababa' },
];

function makeCustomerAuth(overrides: Partial<AccountResponse> = {}): AuthResponse {
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-customer-setup',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-customer-setup',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user: {
      id: 'acc-cust-0001',
      email: 'sara@example.test',
      phone: null,
      status: 'ACTIVE',
      roles: ['CUSTOMER'],
      contactVerification: { emailVerified: true, phoneVerified: false },
      marketplaceVerifications: [{ role: 'CUSTOMER', status: 'PENDING' }],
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
    setupStatus: 'NOT_STARTED',
    setupComplete: false,
    verificationStatus: 'PENDING',
    verificationSubmittedAt: null,
    marketplaceEligible: false,
    contactVerification: { emailVerified: true, phoneVerified: false },
    requirements: {
      fullNameProvided: false,
      preferredLanguageSelected: false,
      requiredContactVerified: true,
      serviceAreaSelected: false,
    },
    ...overrides,
  };
}

function makeVerification(overrides: Partial<VerificationResponse> = {}): VerificationResponse {
  return {
    id: 'ver-cust-0001',
    subjectType: 'CUSTOMER',
    subjectUserId: 'acc-cust-0001',
    status: 'PENDING',
    submittedAt: null,
    reviewedAt: null,
    reviewerAdminId: null,
    decisionReason: null,
    decisions: [],
    submissions: [],
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
    ...overrides,
  };
}

describe('Customer Profile & Verification Setup (/customer/onboarding/profile, /customer/onboarding/verification)', () => {
  it('treats 404 profile as first-time creation, populates districts strictly from GET /api/v1/districts, keeps email read-only, and saves profile', async () => {
    let savedPayload: CustomerProfileRequest | null = null;
    let onboardingCalls = 0;

    server.use(
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/customers/me/onboarding', () => {
        onboardingCalls += 1;
        if (onboardingCalls > 1) {
          return HttpResponse.json(
            makeOnboarding({
              setupStatus: 'COMPLETE',
              setupComplete: true,
              requirements: {
                fullNameProvided: true,
                preferredLanguageSelected: true,
                requiredContactVerified: true,
                serviceAreaSelected: true,
              },
            }),
          );
        }
        return HttpResponse.json(makeOnboarding());
      }),
      http.get('/api/v1/customers/me/profile', () =>
        HttpResponse.json(
          {
            title: 'Not Found',
            status: 404,
            detail: 'Profile has not been created yet.',
            code: 'PROFILE_NOT_FOUND',
          },
          { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.put('/api/v1/customers/me/profile', async ({ request }) => {
        savedPayload = (await request.json()) as CustomerProfileRequest;
        return HttpResponse.json<CustomerProfileResponse>({
          accountId: 'acc-cust-0001',
          email: savedPayload.email,
          emailVerified: true,
          fullName: savedPayload.fullName,
          phone: savedPayload.phone,
          phoneVerified: false,
          preferredLanguage: savedPayload.preferredLanguage,
          profilePhotoUrl: null,
          serviceAreaId: savedPayload.serviceAreaId,
          serviceAreaName: 'Bole',
          setupComplete: true,
          createdAt: '2026-11-18T08:00:00Z',
          updatedAt: '2026-11-18T08:00:00Z',
        });
      }),
    );

    const { user } = renderAppAt('/customer/onboarding/profile', {
      authResponse: makeCustomerAuth(),
    });

    const emailInput = await screen.findByLabelText(/email address/i);
    expect(emailInput).toHaveAttribute('readonly');
    expect(emailInput).toHaveValue('sara@example.test');
    expect(screen.getByText(/email verified/i)).toBeInTheDocument();
    // 404 on first-time profile must NOT show an error alert
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    const districtSelect = screen.getByLabelText(/addis ababa district/i);
    expect(within(districtSelect).getByRole('option', { name: /bole/i })).toBeInTheDocument();
    expect(within(districtSelect).getByRole('option', { name: /yeka/i })).toBeInTheDocument();
    expect(within(districtSelect).getByRole('option', { name: /kirkos/i })).toBeInTheDocument();
    expect(within(districtSelect).getByRole('option', { name: /arada/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/full name/i), 'Sara Tadesse');
    await user.selectOptions(screen.getByLabelText(/preferred language/i), 'EN');
    await user.selectOptions(districtSelect, 'bole');
    await user.click(screen.getByRole('button', { name: /save profile/i }));

    await waitFor(() => {
      expect(savedPayload).toEqual({
        email: 'sara@example.test',
        fullName: 'Sara Tadesse',
        phone: null,
        preferredLanguage: 'EN',
        serviceAreaId: 'bole',
      });
    });

    expect(await screen.findByText(/profile saved/i)).toBeInTheDocument();
  });

  it('retains existing legacy serviceAreaId during unrelated profile edits', async () => {
    let savedPayload: CustomerProfileRequest | null = null;

    server.use(
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/customers/me/onboarding', () =>
        HttpResponse.json(makeOnboarding({ setupStatus: 'COMPLETE', setupComplete: true })),
      ),
      http.get('/api/v1/customers/me/profile', () =>
        HttpResponse.json<CustomerProfileResponse>({
          accountId: 'acc-cust-0001',
          email: 'sara@example.test',
          emailVerified: true,
          fullName: 'Sara T.',
          phone: '+251911234567',
          phoneVerified: true,
          preferredLanguage: 'EN',
          profilePhotoUrl: null,
          serviceAreaId: 'legacy-kirkos-east',
          serviceAreaName: 'Legacy Kirkos East',
          setupComplete: true,
          createdAt: '2026-10-01T08:00:00Z',
          updatedAt: '2026-10-01T08:00:00Z',
        }),
      ),
      http.put('/api/v1/customers/me/profile', async ({ request }) => {
        savedPayload = (await request.json()) as CustomerProfileRequest;
        return HttpResponse.json<CustomerProfileResponse>({
          accountId: 'acc-cust-0001',
          email: savedPayload.email,
          emailVerified: true,
          fullName: savedPayload.fullName,
          phone: savedPayload.phone,
          phoneVerified: true,
          preferredLanguage: savedPayload.preferredLanguage,
          profilePhotoUrl: null,
          serviceAreaId: savedPayload.serviceAreaId,
          serviceAreaName: 'Legacy Kirkos East',
          setupComplete: true,
          createdAt: '2026-10-01T08:00:00Z',
          updatedAt: '2026-11-18T08:00:00Z',
        });
      }),
    );

    const { user } = renderAppAt('/customer/onboarding/profile', {
      authResponse: makeCustomerAuth({ phone: '+251911234567' }),
    });

    const fullNameInput = await screen.findByLabelText(/full name/i);
    expect(fullNameInput).toHaveValue('Sara T.');
    const districtSelect = screen.getByLabelText(/addis ababa district/i);
    expect(districtSelect).toHaveValue('legacy-kirkos-east');

    await user.clear(fullNameInput);
    await user.type(fullNameInput, 'Sara Tadesse');
    await user.click(screen.getByRole('button', { name: /save profile/i }));

    await waitFor(() => {
      expect(savedPayload?.serviceAreaId).toBe('legacy-kirkos-east');
      expect(savedPayload?.fullName).toBe('Sara Tadesse');
    });
  });

  it('enforces OTP resend cooldown timer from resendAvailableAt after 202 response, verifies 6-digit code, and handles 429 rate-limit error', async () => {
    let otpAttempt = 0;
    let verifiedPayload: unknown = null;
    let phoneVerified = false;

    server.use(
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/customers/me/onboarding', () =>
        HttpResponse.json(
          makeOnboarding({
            setupStatus: 'COMPLETE',
            setupComplete: true,
            contactVerification: { emailVerified: true, phoneVerified },
          }),
        ),
      ),
      http.get('/api/v1/customers/me/profile', () =>
        HttpResponse.json<CustomerProfileResponse>({
          accountId: 'acc-cust-0001',
          email: 'sara@example.test',
          emailVerified: true,
          fullName: 'Sara Tadesse',
          phone: '+251911234567',
          phoneVerified,
          preferredLanguage: 'EN',
          profilePhotoUrl: null,
          serviceAreaId: 'bole',
          serviceAreaName: 'Bole',
          setupComplete: true,
          createdAt: '2026-11-01T08:00:00Z',
          updatedAt: '2026-11-01T08:00:00Z',
        }),
      ),
      http.post('/api/v1/me/contact-verification/phone/otp', () => {
        otpAttempt += 1;
        if (otpAttempt === 1) {
          return HttpResponse.json<PhoneOtpRequestedResponse>(
            {
              challengeId: 'chal-1111-1111-1111-111111111111',
              expiresAt: new Date(Date.now() + 300_000).toISOString(),
              resendAvailableAt: new Date(Date.now() + 800).toISOString(),
            },
            { status: 202 },
          );
        }
        return HttpResponse.json(
          {
            title: 'Too Many Requests',
            status: 429,
            detail: 'Please wait before requesting another verification code.',
            code: 'identity.otp_rate_limited',
            requestId: 'req-otp-429',
          },
          { status: 429, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
      http.post('/api/v1/me/contact-verification/phone/otp/verify', async ({ request }) => {
        verifiedPayload = await request.json();
        phoneVerified = true;
        return HttpResponse.json<ContactVerificationResponse>({
          emailVerified: true,
          phoneVerified: true,
        });
      }),
    );

    const { user } = renderAppAt('/customer/onboarding/profile', {
      authResponse: makeCustomerAuth({ phone: '+251911234567' }),
    });

    await screen.findByDisplayValue('+251911234567');
    const sendButton = screen.getByRole('button', { name: /send code/i });
    await user.click(sendButton);

    // Resend button is locked while cooldown timer is active
    const cooldownButton = await screen.findByRole('button', { name: /resend code in/i });
    expect(cooldownButton).toBeDisabled();

    // After resendAvailableAt elapses, button unlocks cleanly
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /resend code$/i })).toBeEnabled();
    });

    // Clicking again triggers 429 ProblemAlert
    await user.click(screen.getByRole('button', { name: /resend code$/i }));
    const rateAlert = await screen.findByRole('alert');
    expect(rateAlert).toHaveTextContent('identity.otp_rate_limited');
    expect(rateAlert).toHaveTextContent('req-otp-429');

    // Enter 6-digit OTP and verify
    await user.type(screen.getByLabelText(/6-digit verification code/i), '123456');
    await user.click(screen.getByRole('button', { name: /verify code/i }));

    await waitFor(() => {
      expect(verifiedPayload).toEqual({
        challengeId: 'chal-1111-1111-1111-111111111111',
        code: '123456',
      });
    });

    expect(await screen.findByText(/phone verified/i)).toBeInTheDocument();
  });

  it('uploads profile photo via FormData part "file" without manual boundary, displays Blob Object URL, and deletes photo', async () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:http://localhost/cust-avatar-1');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    let uploadContentType = '';
    let hasFilePart = false;
    let photoDownloadAuth: string | null = null;
    let photoDownloadCache: string | null = null;
    let deleted = false;
    let currentPhotoUrl: string | null = null;

    server.use(
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/customers/me/onboarding', () =>
        HttpResponse.json(makeOnboarding({ setupStatus: 'COMPLETE', setupComplete: true })),
      ),
      http.get('/api/v1/customers/me/profile', () =>
        HttpResponse.json<CustomerProfileResponse>({
          accountId: 'acc-cust-0001',
          email: 'sara@example.test',
          emailVerified: true,
          fullName: 'Sara Tadesse',
          phone: null,
          phoneVerified: false,
          preferredLanguage: 'EN',
          profilePhotoUrl: currentPhotoUrl,
          serviceAreaId: 'bole',
          serviceAreaName: 'Bole',
          setupComplete: true,
          createdAt: '2026-11-01T08:00:00Z',
          updatedAt: '2026-11-01T08:00:00Z',
        }),
      ),
      http.put('/api/v1/me/profile-photo', async ({ request }) => {
        uploadContentType = request.headers.get('Content-Type') ?? '';
        const fd = await request.formData();
        hasFilePart = fd.get('file') instanceof File;
        currentPhotoUrl = '/api/v1/me/profile-photo?v=ver-photo-1';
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
    );

    const { user, unmount } = renderAppAt('/customer/onboarding/profile', {
      authResponse: makeCustomerAuth(),
    });

    await screen.findByDisplayValue('Sara Tadesse');

    const fileInput = screen.getByLabelText(/upload profile photo/i);
    const pngFile = new File([new Uint8Array([137, 80, 78, 71])], 'sara.png', {
      type: 'image/png',
    });
    await user.upload(fileInput, pngFile);

    await waitFor(() => {
      expect(hasFilePart).toBe(true);
      expect(uploadContentType).toContain('multipart/form-data; boundary=');
      expect(photoDownloadAuth).toBe('Bearer jwt-customer-setup');
      expect(photoDownloadCache).toBe('no-store');
      expect(createObjectUrlSpy).toHaveBeenCalled();
    });

    const avatarImg = await screen.findByAltText(/profile photo/i);
    expect(avatarImg).toHaveAttribute('src', 'blob:http://localhost/cust-avatar-1');

    await user.click(screen.getByRole('button', { name: /remove photo/i }));
    await waitFor(() => {
      expect(deleted).toBe(true);
    });

    unmount();
    expect(revokeObjectUrlSpy).toHaveBeenCalled();
  });

  it('submits verification evidence with positional matching between metadata.evidence and files, enforces PENDING lock, shows REJECTED reason, and uses compliant copy', async () => {
    let capturedEvidenceMeta: unknown = null;
    let capturedFileNames: string[] = [];
    let currentVerification = makeVerification();

    server.use(
      http.get('/api/v1/customers/me/onboarding', () =>
        HttpResponse.json(
          makeOnboarding({
            setupStatus: 'COMPLETE',
            setupComplete: true,
            verificationStatus: currentVerification.status,
            verificationSubmittedAt: currentVerification.submittedAt,
          }),
        ),
      ),
      http.get('/api/v1/customers/me/verification', () => HttpResponse.json(currentVerification)),
      http.post('/api/v1/customers/me/verification/submissions', async ({ request }) => {
        const fd = await request.formData();
        const metaEntry = fd.get('metadata');
        if (metaEntry instanceof Blob) {
          capturedEvidenceMeta = JSON.parse(await metaEntry.text());
        } else if (typeof metaEntry === 'string') {
          capturedEvidenceMeta = JSON.parse(metaEntry);
        }
        capturedFileNames = fd
          .getAll('files')
          .map((f) => (f instanceof File ? f.name : String(f)));

        currentVerification = makeVerification({
          status: 'PENDING',
          submittedAt: '2026-11-18T09:00:00Z',
          submissions: [
            {
              id: 'sub-1',
              submittedAt: '2026-11-18T09:00:00Z',
              evidence: [
                {
                  id: 'ev-1',
                  identifier: 'kebele-id-front',
                  type: 'Identity evidence',
                  contentType: 'image/jpeg',
                  originalFilename: 'id-front.jpg',
                  sizeBytes: 1024,
                  downloadPath: '/api/v1/verifications/evidence/ev-1/content',
                  uploadedAt: '2026-11-18T09:00:00Z',
                },
                {
                  id: 'ev-2',
                  identifier: 'residence-proof',
                  type: 'Address confirmation',
                  contentType: 'application/pdf',
                  originalFilename: 'utility.pdf',
                  sizeBytes: 2048,
                  downloadPath: '/api/v1/verifications/evidence/ev-2/content',
                  uploadedAt: '2026-11-18T09:00:00Z',
                },
              ],
            },
          ],
        });
        return HttpResponse.json(currentVerification);
      }),
    );

    const { user, container, unmount } = renderAppAt('/customer/onboarding/verification', {
      authResponse: makeCustomerAuth(),
    });

    await screen.findByRole('heading', { name: /identity verification/i });

    // Compliant verification copy check
    const copy = container.textContent ?? '';
    expect(copy).toMatch(/platform review of submitted/i);
    expect(copy).not.toMatch(/government\s+(check|database|verified)/i);
    expect(copy).not.toMatch(/criminal\s+(check|record|background)/i);
    expect(copy).not.toMatch(/(safety|competence)\s+guarantee/i);

    const fileInput = screen.getByLabelText(/select verification documents/i);
    const idFile = new File([new Uint8Array([255, 216, 255])], 'id-front.jpg', {
      type: 'image/jpeg',
    });
    const utilFile = new File([new Uint8Array([37, 80, 68, 70])], 'utility.pdf', {
      type: 'application/pdf',
    });

    await user.upload(fileInput, [idFile, utilFile]);

    const identifierInputs = await screen.findAllByLabelText(/document identifier/i);
    const typeInputs = screen.getAllByLabelText(/document type/i);
    expect(identifierInputs).toHaveLength(2);

    await user.clear(identifierInputs[0]!);
    await user.type(identifierInputs[0]!, 'kebele-id-front');
    await user.clear(typeInputs[0]!);
    await user.type(typeInputs[0]!, 'Identity evidence');

    await user.clear(identifierInputs[1]!);
    await user.type(identifierInputs[1]!, 'residence-proof');
    await user.clear(typeInputs[1]!);
    await user.type(typeInputs[1]!, 'Address confirmation');

    await user.click(screen.getByRole('button', { name: /submit verification documents/i }));

    await waitFor(() => {
      expect(capturedEvidenceMeta).toEqual({
        evidence: [
          { identifier: 'kebele-id-front', type: 'Identity evidence' },
          { identifier: 'residence-proof', type: 'Address confirmation' },
        ],
      });
      expect(capturedFileNames).toEqual(['id-front.jpg', 'utility.pdf']);
    });

    // Pending Lock: submittedAt !== null while PENDING disables resubmission
    expect(await screen.findByText(/pending platform review/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /submit verification documents/i })).toBeDisabled();
    unmount();

    // REJECTED state shows decisionReason and unlocks resubmission
    currentVerification = makeVerification({
      status: 'REJECTED',
      submittedAt: '2026-11-17T08:00:00Z',
      reviewedAt: '2026-11-18T07:00:00Z',
      decisionReason: 'Uploaded document photo was blurry around the registration number.',
    });

    renderAppAt('/customer/onboarding/verification', {
      authResponse: makeCustomerAuth(),
    });

    expect(
      await screen.findByText(/uploaded document photo was blurry around the registration number\./i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/select verification documents/i)).toBeEnabled();
  });

  it('surfaces ProblemAlert for all documented ProblemDetail.code error paths', async () => {
    const profileErrors = [
      { code: 'PROFILE_INVALID', status: 400, detail: 'Full name contains invalid characters.' },
    ];
    for (const err of profileErrors) {
      server.use(
        http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
        http.get('/api/v1/customers/me/onboarding', () => HttpResponse.json(makeOnboarding())),
        http.get('/api/v1/customers/me/profile', () =>
          HttpResponse.json({ title: 'Not Found', status: 404 }, { status: 404 }),
        ),
        http.put('/api/v1/customers/me/profile', () =>
          HttpResponse.json(
            {
              title: 'Profile Validation Failed',
              status: err.status,
              detail: err.detail,
              code: err.code,
              requestId: `req-${err.code}`,
            },
            { status: err.status, headers: { 'Content-Type': 'application/problem+json' } },
          ),
        ),
      );

      const { user, unmount } = renderAppAt('/customer/onboarding/profile', {
        authResponse: makeCustomerAuth(),
      });
      await user.type(await screen.findByLabelText(/full name/i), 'Sara Tadesse');
      await user.selectOptions(screen.getByLabelText(/addis ababa district/i), 'bole');
      await user.click(screen.getByRole('button', { name: /save profile/i }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(err.code);
      expect(alert).toHaveTextContent(`req-${err.code}`);
      unmount();
    }

    const photoErrors = [
      { code: 'PROFILE_PHOTO_INVALID', status: 400, detail: 'Image could not be decoded.' },
      { code: 'PROFILE_PHOTO_TOO_LARGE', status: 413, detail: 'Photo exceeds 10 MiB limit.' },
      {
        code: 'PROFILE_PHOTO_UNSUPPORTED_TYPE',
        status: 415,
        detail: 'Only JPEG and PNG photos are supported.',
      },
    ];
    for (const err of photoErrors) {
      server.use(
        http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
        http.get('/api/v1/customers/me/onboarding', () => HttpResponse.json(makeOnboarding())),
        http.get('/api/v1/customers/me/profile', () =>
          HttpResponse.json<CustomerProfileResponse>({
            accountId: 'acc-cust-0001',
            email: 'sara@example.test',
            emailVerified: true,
            fullName: 'Sara Tadesse',
            phone: null,
            phoneVerified: false,
            preferredLanguage: 'EN',
            profilePhotoUrl: null,
            serviceAreaId: 'bole',
            serviceAreaName: 'Bole',
            setupComplete: true,
            createdAt: '2026-11-01T08:00:00Z',
            updatedAt: '2026-11-01T08:00:00Z',
          }),
        ),
        http.put('/api/v1/me/profile-photo', () =>
          HttpResponse.json(
            {
              title: 'Photo Upload Error',
              status: err.status,
              detail: err.detail,
              code: err.code,
              requestId: `req-${err.code}`,
            },
            { status: err.status, headers: { 'Content-Type': 'application/problem+json' } },
          ),
        ),
      );

      const { unmount } = renderAppAt('/customer/onboarding/profile', {
        authResponse: makeCustomerAuth(),
      });
      await screen.findByDisplayValue('Sara Tadesse');
      const input = screen.getByLabelText(/upload profile photo/i);
      const validSizedPng = new File([new Uint8Array([137, 80, 78, 71])], 'photo.png', {
        type: 'image/png',
      });
      // Use fireEvent.change so even non-accepted MIME types can test server 415 mapping cleanly
      fireEvent.change(input, { target: { files: [validSizedPng] } });

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(err.code);
      expect(alert).toHaveTextContent(`req-${err.code}`);
      unmount();
    }

    const verificationErrors = [
      {
        code: 'VERIFICATION_ALREADY_PENDING',
        status: 409,
        detail: 'A verification submission is already pending review.',
      },
      {
        code: 'UNSUPPORTED_UPLOAD_TYPE',
        status: 415,
        detail: 'Unsupported verification file media type.',
      },
      {
        code: 'UPLOAD_TOO_LARGE',
        status: 413,
        detail: 'Verification document exceeds maximum size.',
      },
    ];
    for (const err of verificationErrors) {
      server.use(
        http.get('/api/v1/customers/me/onboarding', () =>
          HttpResponse.json(makeOnboarding({ setupStatus: 'COMPLETE', setupComplete: true })),
        ),
        http.get('/api/v1/customers/me/verification', () => HttpResponse.json(makeVerification())),
        http.post('/api/v1/customers/me/verification/submissions', () =>
          HttpResponse.json(
            {
              title: 'Verification Upload Failed',
              status: err.status,
              detail: err.detail,
              code: err.code,
              requestId: `req-${err.code}`,
            },
            { status: err.status, headers: { 'Content-Type': 'application/problem+json' } },
          ),
        ),
      );

      const { user, unmount } = renderAppAt('/customer/onboarding/verification', {
        authResponse: makeCustomerAuth(),
      });
      const input = await screen.findByLabelText(/select verification documents/i);
      const doc = new File([new Uint8Array([37, 80, 68, 70])], 'id.pdf', {
        type: 'application/pdf',
      });
      fireEvent.change(input, { target: { files: [doc] } });
      await user.click(await screen.findByRole('button', { name: /submit verification documents/i }));

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(err.code);
      expect(alert).toHaveTextContent(`req-${err.code}`);
      unmount();
    }
  });
});
