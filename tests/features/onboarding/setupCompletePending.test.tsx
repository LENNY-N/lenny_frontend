import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  CustomerOnboardingStatusResponse,
  ProviderOnboardingStatusResponse,
  VerificationResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

function makeAuth(role: 'SERVICE_PROVIDER' | 'CUSTOMER'): AuthResponse {
  const user: AccountResponse = {
    id: role === 'SERVICE_PROVIDER' ? 'acc-prov-0001' : 'acc-cust-0001',
    email: role === 'SERVICE_PROVIDER' ? 'abebe@example.test' : 'sara@example.test',
    phone: '+251911234567',
    status: 'ACTIVE',
    roles: [role],
    contactVerification: { emailVerified: true, phoneVerified: true },
    marketplaceVerifications: [{ role, status: 'PENDING' }],
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
  };
  return {
    tokenType: 'Bearer',
    accessToken: `jwt-${role.toLowerCase()}`,
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: `ref-${role.toLowerCase()}`,
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user,
  };
}

function makeProviderOnboarding(
  overrides: Partial<ProviderOnboardingStatusResponse> = {},
): ProviderOnboardingStatusResponse {
  return {
    accountStatus: 'ACTIVE',
    role: 'SERVICE_PROVIDER',
    setupStatus: 'COMPLETE',
    setupComplete: true,
    verificationStatus: 'PENDING',
    verificationSubmittedAt: '2026-11-18T09:15:00Z',
    marketplaceEligible: false,
    contactVerification: { emailVerified: true, phoneVerified: true },
    requirements: {
      fullNameProvided: true,
      professionalProfileProvided: true,
      requiredContactVerified: true,
    },
    ...overrides,
  };
}

function makeCustomerOnboarding(
  overrides: Partial<CustomerOnboardingStatusResponse> = {},
): CustomerOnboardingStatusResponse {
  return {
    accountStatus: 'ACTIVE',
    role: 'CUSTOMER',
    setupStatus: 'COMPLETE',
    setupComplete: true,
    verificationStatus: 'PENDING',
    verificationSubmittedAt: '2026-11-18T09:15:00Z',
    marketplaceEligible: false,
    contactVerification: { emailVerified: true, phoneVerified: false },
    requirements: {
      fullNameProvided: true,
      preferredLanguageSelected: true,
      requiredContactVerified: true,
      serviceAreaSelected: true,
    },
    ...overrides,
  };
}

function makeVerification(overrides: Partial<VerificationResponse> = {}): VerificationResponse {
  return {
    id: 'ver-1',
    subjectType: 'PROVIDER',
    subjectUserId: 'acc-prov-0001',
    status: 'PENDING',
    submittedAt: '2026-11-18T09:15:00Z',
    reviewedAt: null,
    reviewerAdminId: null,
    decisionReason: null,
    decisions: [],
    submissions: [
      {
        id: 'sub-1',
        submittedAt: '2026-11-18T09:15:00Z',
        evidence: [
          {
            id: 'ev-1',
            identifier: 'identity-front',
            type: 'Identity evidence',
            contentType: 'image/jpeg',
            originalFilename: 'id-front.jpg',
            sizeBytes: 1200,
            downloadPath: '/api/v1/verifications/evidence/ev-1/content',
            uploadedAt: '2026-11-18T09:15:00Z',
          },
        ],
      },
    ],
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-18T09:15:00Z',
    ...overrides,
  };
}

describe('Setup Complete & Pending Verification — Onboarding Step 4 (/onboarding/complete)', () => {
  it('separates setupComplete from marketplaceEligible when PENDING, omits Escrow and Ready For Dispatch text, and links to /provider', async () => {
    server.use(
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json(
          makeProviderOnboarding({
            setupComplete: true,
            verificationStatus: 'PENDING',
            marketplaceEligible: false,
          }),
        ),
      ),
      http.get('/api/v1/providers/me/verification', () =>
        HttpResponse.json(makeVerification({ status: 'PENDING' })),
      ),
    );

    const { container } = renderAppAt('/onboarding/complete', {
      authResponse: makeAuth('SERVICE_PROVIDER'),
    });

    await screen.findByRole('heading', { name: /your profile setup is complete/i });

    expect(screen.getByText(/profile setup:\s*complete/i)).toBeInTheDocument();
    expect(screen.getByText(/marketplace eligibility:\s*pending review/i)).toBeInTheDocument();
    expect(
      screen.getByText(/does not make your profile publicly discoverable yet/i),
    ).toBeInTheDocument();

    const fullText = container.textContent ?? '';
    expect(fullText).not.toMatch(/\bescrow\b/i);
    expect(fullText).not.toMatch(/ready for dispatch/i);
    expect(fullText).not.toMatch(/\bapproved\b/i);
    expect(fullText).not.toMatch(/tvet/i);

    expect(screen.getByRole('link', { name: /go to dashboard/i })).toHaveAttribute(
      'href',
      '/provider',
    );
    expect(
      screen.getByRole('link', { name: /review verification submission/i }),
    ).toHaveAttribute('href', '/provider/onboarding/verification');
  });

  it('renders decisionReason and prominent Resubmit Verification CTA when verificationStatus === REJECTED', async () => {
    server.use(
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json(
          makeProviderOnboarding({
            setupComplete: true,
            verificationStatus: 'REJECTED',
            marketplaceEligible: false,
          }),
        ),
      ),
      http.get('/api/v1/providers/me/verification', () =>
        HttpResponse.json(
          makeVerification({
            status: 'REJECTED',
            decisionReason: 'Qualification document was unreadable; please submit a clearer copy.',
          }),
        ),
      ),
    );

    renderAppAt('/onboarding/complete', {
      authResponse: makeAuth('SERVICE_PROVIDER'),
    });

    expect(
      await screen.findByText(
        /qualification document was unreadable; please submit a clearer copy\./i,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/marketplace eligibility:\s*rejected/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /resubmit verification/i })).toHaveAttribute(
      'href',
      '/provider/onboarding/verification',
    );
  });

  it('supports CUSTOMER role via /customers/me/onboarding and /customers/me/verification and routes dashboard CTA to /customer', async () => {
    server.use(
      http.get('/api/v1/customers/me/onboarding', () =>
        HttpResponse.json(
          makeCustomerOnboarding({
            setupComplete: true,
            verificationStatus: 'APPROVED',
            marketplaceEligible: true,
          }),
        ),
      ),
      http.get('/api/v1/customers/me/verification', () =>
        HttpResponse.json(
          makeVerification({
            subjectType: 'CUSTOMER',
            subjectUserId: 'acc-cust-0001',
            status: 'APPROVED',
          }),
        ),
      ),
    );

    renderAppAt('/onboarding/complete', {
      authResponse: makeAuth('CUSTOMER'),
    });

    await screen.findByRole('heading', { name: /your profile setup is complete/i });
    expect(screen.getByText(/marketplace eligibility:\s*approved/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go to dashboard/i })).toHaveAttribute(
      'href',
      '/customer',
    );
  });
});
