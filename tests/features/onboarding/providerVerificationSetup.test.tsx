import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  ProviderOnboardingStatusResponse,
  VerificationResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

function makeProviderAuth(overrides: Partial<AccountResponse> = {}): AuthResponse {
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-provider-verif',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-provider-verif',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user: {
      id: 'acc-prov-0001',
      email: 'abebe@example.test',
      phone: '+251911234567',
      status: 'ACTIVE',
      roles: ['SERVICE_PROVIDER'],
      contactVerification: { emailVerified: true, phoneVerified: true },
      marketplaceVerifications: [{ role: 'SERVICE_PROVIDER', status: 'PENDING' }],
      createdAt: '2026-11-01T08:00:00Z',
      updatedAt: '2026-11-01T08:00:00Z',
      ...overrides,
    },
  };
}

function makeOnboarding(
  overrides: Partial<ProviderOnboardingStatusResponse> = {},
): ProviderOnboardingStatusResponse {
  return {
    accountStatus: 'ACTIVE',
    role: 'SERVICE_PROVIDER',
    setupStatus: 'IN_PROGRESS',
    setupComplete: false,
    verificationStatus: 'PENDING',
    verificationSubmittedAt: null,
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

function makeVerification(overrides: Partial<VerificationResponse> = {}): VerificationResponse {
  return {
    id: 'ver-prov-0001',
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
    ...overrides,
  };
}

describe('Provider Verification Setup — Onboarding Step 2 (/provider/onboarding/verification)', () => {
  it('builds FormData with exact positional alignment between metadata.evidence JSON blob and files without manual Content-Type header, enforces PENDING lock, and uses compliant copy', async () => {
    let capturedContentType = '';
    let capturedMeta: unknown = null;
    let capturedFileNames: string[] = [];
    let currentVerification = makeVerification();

    server.use(
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json(
          makeOnboarding({
            verificationStatus: currentVerification.status,
            verificationSubmittedAt: currentVerification.submittedAt,
          }),
        ),
      ),
      http.get('/api/v1/providers/me/verification', () => HttpResponse.json(currentVerification)),
      http.post('/api/v1/providers/me/verification/submissions', async ({ request }) => {
        capturedContentType = request.headers.get('Content-Type') ?? '';
        const fd = await request.formData();
        const metaEntry = fd.get('metadata');
        if (metaEntry instanceof Blob) {
          capturedMeta = JSON.parse(await metaEntry.text());
        } else if (typeof metaEntry === 'string') {
          capturedMeta = JSON.parse(metaEntry);
        }
        capturedFileNames = fd
          .getAll('files')
          .map((item) => (item instanceof File ? item.name : String(item)));

        currentVerification = makeVerification({
          status: 'PENDING',
          submittedAt: '2026-11-18T09:15:00Z',
          submissions: [
            {
              id: 'sub-prov-1',
              submittedAt: '2026-11-18T09:15:00Z',
              evidence: [
                {
                  id: 'ev-prov-1',
                  identifier: 'identity-front',
                  type: 'Identity evidence',
                  contentType: 'image/jpeg',
                  originalFilename: 'fayda-front.jpg',
                  sizeBytes: 1536,
                  downloadPath: '/api/v1/verifications/evidence/ev-prov-1/content',
                  uploadedAt: '2026-11-18T09:15:00Z',
                },
                {
                  id: 'ev-prov-2',
                  identifier: 'qualification-1',
                  type: 'Professional qualification',
                  contentType: 'application/pdf',
                  originalFilename: 'trade-cert.pdf',
                  sizeBytes: 4096,
                  downloadPath: '/api/v1/verifications/evidence/ev-prov-2/content',
                  uploadedAt: '2026-11-18T09:15:00Z',
                },
              ],
            },
          ],
        });
        return HttpResponse.json(currentVerification);
      }),
    );

    const { user, container } = renderAppAt('/provider/onboarding/verification', {
      authResponse: makeProviderAuth(),
    });

    await screen.findByRole('heading', { name: /verify your professional profile/i });

    // Strict Figma-to-Backend Reconciliation copy guard
    const text = container.textContent ?? '';
    expect(text).toMatch(/platform review of submitted/i);
    expect(text).not.toMatch(/tvet/i);
    expect(text).not.toMatch(/government\s+(matched|database|check|verified)/i);
    expect(text).not.toMatch(/official stamp/i);
    expect(text).not.toMatch(/criminal\s+(check|record|background)/i);
    expect(text).not.toMatch(/(safety|competence)\s+guarantee/i);
    expect(text).not.toMatch(/Hanna Tadesse/i);

    const fileInput = screen.getByLabelText(/select verification documents/i);
    const idFile = new File([new Uint8Array([255, 216, 255])], 'fayda-front.jpg', {
      type: 'image/jpeg',
    });
    const qualFile = new File([new Uint8Array([37, 80, 68, 70])], 'trade-cert.pdf', {
      type: 'application/pdf',
    });

    await user.upload(fileInput, [idFile, qualFile]);

    const identifierInputs = await screen.findAllByLabelText(/document identifier/i);
    const typeInputs = screen.getAllByLabelText(/document type/i);
    expect(identifierInputs).toHaveLength(2);

    await user.clear(identifierInputs[0]!);
    await user.type(identifierInputs[0]!, 'identity-front');
    await user.clear(typeInputs[0]!);
    await user.type(typeInputs[0]!, 'Identity evidence');

    await user.clear(identifierInputs[1]!);
    await user.type(identifierInputs[1]!, 'qualification-1');
    await user.clear(typeInputs[1]!);
    await user.type(typeInputs[1]!, 'Professional qualification');

    await user.click(screen.getByRole('button', { name: /submit verification evidence/i }));

    await waitFor(() => {
      expect(capturedContentType).toContain('multipart/form-data; boundary=');
      expect(capturedMeta).toEqual({
        evidence: [
          { identifier: 'identity-front', type: 'Identity evidence' },
          { identifier: 'qualification-1', type: 'Professional qualification' },
        ],
      });
      expect(capturedFileNames).toEqual(['fayda-front.jpg', 'trade-cert.pdf']);
    });

    // Pending Lock: submittedAt !== null while PENDING disables resubmission
    expect(await screen.findByText(/pending platform review/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /submit verification evidence/i }),
    ).toBeDisabled();
    expect(screen.getByLabelText(/select verification documents/i)).toBeDisabled();
  });

  it('allows resubmission when status === REJECTED (displaying decisionReason) and loads existing evidence preview with Bearer auth + no-store', async () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:http://localhost/ev-preview-1');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    let capturedAuth: string | null = null;
    let capturedCache: string | null = null;

    const rejectedVerification = makeVerification({
      status: 'REJECTED',
      submittedAt: '2026-11-17T09:00:00Z',
      reviewedAt: '2026-11-18T08:00:00Z',
      decisionReason: 'Document edges were cropped; please upload an uncropped scan.',
      submissions: [
        {
          id: 'sub-old-1',
          submittedAt: '2026-11-17T09:00:00Z',
          evidence: [
            {
              id: 'ev-old-1',
              identifier: 'identity-front',
              type: 'Identity evidence',
              contentType: 'image/png',
              originalFilename: 'id-cropped.png',
              sizeBytes: 2048,
              downloadPath: '/api/v1/verifications/evidence/ev-old-1/content',
              uploadedAt: '2026-11-17T09:00:00Z',
            },
          ],
        },
      ],
    });

    server.use(
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json(
          makeOnboarding({
            verificationStatus: 'REJECTED',
            verificationSubmittedAt: '2026-11-17T09:00:00Z',
          }),
        ),
      ),
      http.get('/api/v1/providers/me/verification', () => HttpResponse.json(rejectedVerification)),
      http.get('/api/v1/verifications/evidence/ev-old-1/content', ({ request }) => {
        capturedAuth = request.headers.get('Authorization');
        capturedCache = request.headers.get('Cache-Control');
        return new HttpResponse(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        });
      }),
    );

    const { user, unmount } = renderAppAt('/provider/onboarding/verification', {
      authResponse: makeProviderAuth(),
    });

    expect(
      await screen.findByText(/document edges were cropped; please upload an uncropped scan\./i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/select verification documents/i)).toBeEnabled();

    await user.click(screen.getByRole('button', { name: /preview|download/i }));

    await waitFor(() => {
      expect(capturedAuth).toBe('Bearer jwt-provider-verif');
      expect(capturedCache).toBe('no-store');
      expect(createObjectUrlSpy).toHaveBeenCalled();
    });

    const previewImg = await screen.findByAltText(/id-cropped\.png/i);
    expect(previewImg).toHaveAttribute('src', 'blob:http://localhost/ev-preview-1');

    // Skip / Continue to Availability navigates cleanly to Step 3
    expect(
      screen.getByRole('link', { name: /skip for now|continue to availability/i }),
    ).toHaveAttribute('href', '/provider/onboarding/availability');

    unmount();
    expect(revokeObjectUrlSpy).toHaveBeenCalled();
  });

  it('surfaces ProblemAlert for VERIFICATION_ALREADY_PENDING, UNSUPPORTED_UPLOAD_TYPE, and UPLOAD_TOO_LARGE', async () => {
    const cases = [
      {
        code: 'VERIFICATION_ALREADY_PENDING',
        status: 409,
        detail: 'Verification is already pending review.',
      },
      {
        code: 'UNSUPPORTED_UPLOAD_TYPE',
        status: 415,
        detail: 'Unsupported verification file format.',
      },
      {
        code: 'UPLOAD_TOO_LARGE',
        status: 413,
        detail: 'Uploaded document exceeds 10 MiB.',
      },
    ];

    for (const err of cases) {
      server.use(
        http.get('/api/v1/providers/me/onboarding', () => HttpResponse.json(makeOnboarding())),
        http.get('/api/v1/providers/me/verification', () => HttpResponse.json(makeVerification())),
        http.post('/api/v1/providers/me/verification/submissions', () =>
          HttpResponse.json(
            {
              title: 'Submission Error',
              status: err.status,
              detail: err.detail,
              code: err.code,
              requestId: `req-${err.code}`,
            },
            { status: err.status, headers: { 'Content-Type': 'application/problem+json' } },
          ),
        ),
      );

      const { user, unmount } = renderAppAt('/provider/onboarding/verification', {
        authResponse: makeProviderAuth(),
      });
      const input = await screen.findByLabelText(/select verification documents/i);
      const doc = new File([new Uint8Array([37, 80, 68, 70])], 'doc.pdf', {
        type: 'application/pdf',
      });
      fireEvent.change(input, { target: { files: [doc] } });
      await user.click(
        await screen.findByRole('button', { name: /submit verification evidence/i }),
      );

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(err.code);
      expect(alert).toHaveTextContent(`req-${err.code}`);
      unmount();
    }
  });
});
