import { http, HttpResponse } from 'msw';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  CategoryResponse,
  DistrictResponse,
  PhoneOtpRequestedResponse,
  ProviderCategoriesRequest,
  ProviderProfileRequest,
  ProviderProfileResponse,
  VerificationResponse,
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
    id: 'cat-plumbing',
    name: { en: 'Plumbing', am: 'የቧንቧ ስራ' },
    description: 'Pipes and leaks',
    parentId: null,
    active: true,
    subcategories: [
      {
        id: 'sub-leak',
        name: { en: 'Leak Repair', am: 'የፍሳሽ ጥገና' },
        description: null,
        parentId: 'cat-plumbing',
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
    id: 'cat-electrical',
    name: { en: 'Electrical', am: 'የኤሌክትሪክ ስራ' },
    description: 'Residential wiring',
    parentId: null,
    active: true,
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
];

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
    accessToken: 'jwt-provider-profile',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-provider-profile',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user,
  };
}

const SAMPLE_PROFILE: ProviderProfileResponse = {
  accountId: 'acc-prov-0001',
  email: 'abebe.provider@example.test',
  emailVerified: true,
  fullName: 'Abebe Alemayehu',
  phone: '+251911234567',
  phoneVerified: true,
  experienceYears: 5,
  pricingSummary: 'Pipe repair from ETB 500; Full inspection from ETB 800.',
  professionalDescription:
    'Master residential plumber serving Bole and Yeka with clean PPR installations and leak diagnostics.',
  portfolioSummary: '40+ residential bathroom and kitchen installations.',
  profilePhotoAvailable: false,
  profilePhotoUrl: null,
  serviceArea: 'Bole',
  setupComplete: true,
  skills: ['Pipe Repair', 'Leak Detection'],
  createdAt: '2026-11-01T08:00:00Z',
  updatedAt: '2026-11-18T08:00:00Z',
};

function makeVerification(status: 'PENDING' | 'APPROVED' | 'REJECTED' = 'APPROVED'): VerificationResponse {
  return {
    id: 'ver-prov-1',
    subjectType: 'PROVIDER',
    subjectUserId: 'acc-prov-0001',
    status,
    submittedAt: '2026-11-10T08:00:00Z',
    reviewedAt: status === 'PENDING' ? null : '2026-11-11T08:00:00Z',
    reviewerAdminId: null,
    decisionReason: null,
    decisions: [],
    submissions: [],
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-11T08:00:00Z',
  };
}

describe('Provider Profile & Categories Management (/provider/profile)', () => {
  it('loads private profile and categories, omits all Telebirr/wallet/payout UI, shows Unrated / New and View Public Profile when APPROVED, and updates skills/categoryIds enforcing 20+ char description', async () => {
    let savedProfile: ProviderProfileRequest | null = null;
    let savedCategories: ProviderCategoriesRequest | null = null;

    server.use(
      http.get('/api/v1/providers/me/profile', () => HttpResponse.json(SAMPLE_PROFILE)),
      http.get('/api/v1/providers/me/categories', () => HttpResponse.json([CATEGORIES[0]!])),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/providers/me/verification', () =>
        HttpResponse.json(makeVerification('APPROVED')),
      ),
      http.put('/api/v1/providers/me/profile', async ({ request }) => {
        savedProfile = (await request.json()) as ProviderProfileRequest;
        return HttpResponse.json({
          ...SAMPLE_PROFILE,
          ...savedProfile,
          updatedAt: '2026-11-18T10:00:00Z',
        });
      }),
      http.put('/api/v1/providers/me/categories', async ({ request }) => {
        savedCategories = (await request.json()) as ProviderCategoriesRequest;
        return HttpResponse.json([CATEGORIES[0]!, CATEGORIES[1]!]);
      }),
    );

    const { user, container } = renderAppAt('/provider/profile', {
      authResponse: makeProviderAuth(),
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: /my professional profile/i }),
    ).toBeInTheDocument();

    // Zero payout/wallet/Telebirr payout UI exists in rendered DOM
    const fullText = container.textContent ?? '';
    expect(fullText).not.toMatch(/telebirr|wallet|payout|escrow|background check/i);

    // Honest unrated display and Availability & Verification Quick Card links
    expect(screen.getByText(/unrated \/ new/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view public profile/i })).toHaveAttribute(
      'href',
      '/providers/acc-prov-0001',
    );
    expect(screen.getByRole('link', { name: /manage availability/i })).toHaveAttribute(
      'href',
      '/provider/availability',
    );
    expect(screen.getByRole('link', { name: /manage verification/i })).toHaveAttribute(
      'href',
      '/provider/onboarding/verification',
    );

    // Switch to Tab 2 (Professional Profile), test <20 char validation, then save valid skills & bio
    await user.click(screen.getByRole('tab', { name: /professional profile/i }));
    const descInput = screen.getByLabelText(/professional description/i);
    await user.clear(descInput);
    await user.type(descInput, 'Too short bio');
    await user.click(screen.getByRole('button', { name: /save professional profile/i }));
    expect(
      screen.getByText(/professional description must be at least 20 characters/i),
    ).toBeInTheDocument();
    expect(savedProfile).toBeNull();

    await user.clear(descInput);
    await user.type(
      descInput,
      'Certified residential plumber handling PPR piping, water heaters, and leak diagnostics across Addis Ababa.',
    );
    await user.type(screen.getByLabelText(/add skill/i), 'PPR Welding');
    await user.click(screen.getByRole('button', { name: /^add skill$/i }));
    await user.click(screen.getByRole('button', { name: /save professional profile/i }));

    await waitFor(() => {
      expect(savedProfile?.skills).toContain('PPR Welding');
    });

    // Switch to Tab 3 (Service Categories) and toggle Electrical
    await user.click(screen.getByRole('tab', { name: /service categories/i }));
    await user.click(screen.getByRole('checkbox', { name: /electrical/i }));
    await user.click(screen.getByRole('button', { name: /save service categories/i }));

    await waitFor(() => {
      expect(savedCategories).toEqual({
        categoryIds: ['cat-plumbing', 'cat-electrical'],
      });
    });
  });

  it('warns clearly when email or phone changes that verification resets, supports inline Phone OTP, uploads/deletes profile photo, and surfaces ProblemAlert error codes', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-avatar-preview');
    let photoMode: 'success' | 'too_large' = 'too_large';

    server.use(
      http.get('/api/v1/providers/me/profile', () => HttpResponse.json(SAMPLE_PROFILE)),
      http.get('/api/v1/providers/me/categories', () => HttpResponse.json([CATEGORIES[0]!])),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/providers/me/verification', () =>
        HttpResponse.json(makeVerification('PENDING')),
      ),
      http.put('/api/v1/providers/me/profile', async ({ request }) => {
        const body = (await request.json()) as ProviderProfileRequest;
        return HttpResponse.json({
          ...SAMPLE_PROFILE,
          email: body.email ?? SAMPLE_PROFILE.email,
          emailVerified: false,
          phone: body.phone ?? SAMPLE_PROFILE.phone,
          phoneVerified: false,
        });
      }),
      http.post('/api/v1/me/contact-verification/phone/otp', () =>
        HttpResponse.json(
          {
            challengeId: 'chal-prof-1',
            expiresAt: new Date(Date.now() + 300_000).toISOString(),
            resendAvailableAt: new Date(Date.now() + 30_000).toISOString(),
          } satisfies PhoneOtpRequestedResponse,
          { status: 202 },
        ),
      ),
      http.post('/api/v1/me/contact-verification/phone/otp/verify', () =>
        HttpResponse.json({ emailVerified: false, phoneVerified: true }),
      ),
      http.put('/api/v1/me/profile-photo', () => {
        if (photoMode === 'too_large') {
          return HttpResponse.json(
            {
              title: 'Payload Too Large',
              status: 413,
              detail: 'Photo exceeds maximum allowed upload size.',
              code: 'PROFILE_PHOTO_TOO_LARGE',
              requestId: 'req-photo-413',
            },
            { status: 413, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return HttpResponse.json({
          profilePhotoUrl: '/api/v1/me/profile-photo?v=v2',
        });
      }),
      http.get('/api/v1/me/profile-photo', () =>
        new HttpResponse(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' },
        }),
      ),
      http.delete('/api/v1/me/profile-photo', () => new HttpResponse(null, { status: 204 })),
    );

    const { user } = renderAppAt('/provider/profile', {
      authResponse: makeProviderAuth(),
    });

    await screen.findByRole('heading', { level: 1, name: /my professional profile/i });

    // PENDING verification must NOT show View Public Profile link
    expect(screen.queryByRole('link', { name: /view public profile/i })).not.toBeInTheDocument();

    // Edit email & phone -> clear warnings appear
    const emailInput = screen.getByLabelText(/email address/i);
    await user.clear(emailInput);
    await user.type(emailInput, 'abebe.new@example.test');
    expect(screen.getByText(/changing your email clears email verification/i)).toBeInTheDocument();

    const phoneInput = screen.getByLabelText(/phone number/i);
    await user.clear(phoneInput);
    await user.type(phoneInput, '+251922334455');
    expect(screen.getByText(/changing your phone clears phone verification/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /save personal info/i }));
    await waitFor(() => {
      expect(screen.getByText(/personal info saved/i)).toBeInTheDocument();
    });

    // Inline Phone OTP
    await user.click(screen.getByRole('button', { name: /send verification code/i }));
    await user.type(await screen.findByLabelText(/6-digit code/i), '654321');
    await user.click(screen.getByRole('button', { name: /verify phone/i }));
    expect(await screen.findByText(/phone number verified/i)).toBeInTheDocument();

    // Switch to Profile Photo tab, trigger PROFILE_PHOTO_TOO_LARGE, then succeed and delete
    await user.click(screen.getByRole('tab', { name: /profile photo/i }));
    const fileInput = screen.getByLabelText(/upload profile photo/i);
    const smallFile = new File([new Uint8Array([137, 80, 78, 71])], 'avatar.png', {
      type: 'image/png',
    });

    await user.upload(fileInput, smallFile);
    expect(await screen.findByText(/PROFILE_PHOTO_TOO_LARGE/i)).toBeInTheDocument();

    photoMode = 'success';
    await user.upload(fileInput, smallFile);
    expect(await screen.findByAltText(/provider profile photo/i)).toHaveAttribute(
      'src',
      'blob:mock-avatar-preview',
    );

    await user.click(screen.getByRole('button', { name: /remove photo/i }));
    expect(await screen.findByText(/profile photo removed/i)).toBeInTheDocument();
  });
});
