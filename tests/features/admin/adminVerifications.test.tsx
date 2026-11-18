import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  PageResponse,
  VerificationResponse,
  VerificationSummaryResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const ADMIN_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const VER_1 = '11111111-1111-1111-1111-111111111111';
const VER_2 = '22222222-2222-2222-2222-222222222222';
const VER_UNSUBMITTED = '33333333-3333-3333-3333-333333333333';
const VER_APPROVED = '44444444-4444-4444-4444-444444444444';

function makeAdminAuth(): AuthResponse {
  const user: AccountResponse = {
    id: ADMIN_ID,
    email: 'compliance@lenny.et',
    phone: '+251911234567',
    status: 'ACTIVE',
    roles: ['ADMIN'],
    contactVerification: { emailVerified: true, phoneVerified: true },
    marketplaceVerifications: [{ role: 'ADMIN', status: 'APPROVED' }],
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
  };
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-admin-verif',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-admin-verif',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user,
  };
}

function makeDetail(overrides: Partial<VerificationResponse> = {}): VerificationResponse {
  return {
    id: VER_1,
    subjectType: 'PROVIDER',
    subjectUserId: 'prov-9402',
    status: 'PENDING',
    submittedAt: '2026-11-18T08:10:00Z',
    reviewedAt: null,
    reviewerAdminId: null,
    decisionReason: null,
    decisions: [],
    submissions: [
      {
        id: 'sub-1',
        submittedAt: '2026-11-18T08:10:00Z',
        evidence: [
          {
            id: 'ev-img-1',
            identifier: 'identity-front',
            type: 'Identity evidence',
            contentType: 'image/png',
            originalFilename: 'id-front.png',
            sizeBytes: 24576,
            downloadPath: '/api/v1/verifications/evidence/ev-img-1/content',
            uploadedAt: '2026-11-18T08:10:00Z',
          },
          {
            id: 'ev-pdf-2',
            identifier: 'qualification-1',
            type: 'Professional qualification',
            contentType: 'application/pdf',
            originalFilename: 'trade-cert.pdf',
            sizeBytes: 51200,
            downloadPath: '/api/v1/verifications/evidence/ev-pdf-2/content',
            uploadedAt: '2026-11-18T08:10:00Z',
          },
        ],
      },
    ],
    createdAt: '2026-11-17T08:00:00Z',
    updatedAt: '2026-11-18T08:10:00Z',
    ...overrides,
  };
}

const SUMMARIES: VerificationSummaryResponse[] = [
  {
    id: VER_1,
    subjectType: 'PROVIDER',
    subjectUserId: 'prov-9402',
    status: 'PENDING',
    submittedAt: '2026-11-18T08:10:00Z',
    updatedAt: '2026-11-18T08:10:00Z',
  },
  {
    id: VER_2,
    subjectType: 'CUSTOMER',
    subjectUserId: 'cust-1108',
    status: 'PENDING',
    submittedAt: '2026-11-18T07:50:00Z',
    updatedAt: '2026-11-18T07:50:00Z',
  },
  {
    id: VER_UNSUBMITTED,
    subjectType: 'PROVIDER',
    subjectUserId: 'prov-unsub',
    status: 'PENDING',
    submittedAt: null,
    updatedAt: '2026-11-18T06:00:00Z',
  },
  {
    id: VER_APPROVED,
    subjectType: 'PROVIDER',
    subjectUserId: 'prov-5582',
    status: 'APPROVED',
    submittedAt: '2026-11-16T08:00:00Z',
    updatedAt: '2026-11-16T10:00:00Z',
  },
];

describe('Admin Verification Review Queue (/admin/verifications)', () => {
  it('sends exact subjectType=PROVIDER / subjectType=CUSTOMER query params and strips prohibited verification/biometric copy', async () => {
    const capturedQueries: string[] = [];

    server.use(
      http.get('/api/v1/admin/verifications', ({ request }) => {
        const url = new URL(request.url);
        capturedQueries.push(url.search);
        const subjectType = url.searchParams.get('subjectType');
        const status = url.searchParams.get('status');

        const filtered = SUMMARIES.filter((row) => {
          if (subjectType && row.subjectType !== subjectType) return false;
          if (status && row.status !== status) return false;
          return true;
        });

        return HttpResponse.json<PageResponse<VerificationSummaryResponse>>({
          items: filtered,
          page: 0,
          size: 20,
          totalItems: filtered.length,
          totalPages: filtered.length > 0 ? 1 : 0,
          hasNext: false,
        });
      }),
      http.get('/api/v1/admin/verifications/:id', ({ params }) => {
        const id = String(params.id);
        const summary = SUMMARIES.find((s) => s.id === id) ?? SUMMARIES[0]!;
        return HttpResponse.json(
          makeDetail({
            id: summary.id,
            subjectType: summary.subjectType,
            subjectUserId: summary.subjectUserId,
            status: summary.status,
            submittedAt: summary.submittedAt,
          }),
        );
      }),
    );

    const { user, container } = renderAppAt('/admin/verifications', {
      authResponse: makeAdminAuth(),
    });

    expect(await screen.findByText('prov-9402')).toBeInTheDocument();
    expect(capturedQueries[0]).toContain('status=PENDING');

    // Strict Figma-to-Backend Reconciliation copy guard
    const text = container.textContent ?? '';
    expect(text).toMatch(/platform administrative review of submitted/i);
    expect(text).not.toMatch(
      /national id database|biometric facial alignment|automated registry match|96% verified|tvet|government matched|accredited body|kebele stamp|criminal|background check|safety guarantee|competence guarantee/i,
    );

    await user.click(screen.getByRole('button', { name: /^providers$/i }));
    await waitFor(() => {
      expect(capturedQueries.some((q) => q.includes('subjectType=PROVIDER'))).toBe(true);
    });
    expect(screen.queryByText('cust-1108')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^customers$/i }));
    await waitFor(() => {
      expect(capturedQueries.some((q) => q.includes('subjectType=CUSTOMER'))).toBe(true);
    });
    expect(await screen.findByText('cust-1108')).toBeInTheDocument();
  });

  it('previews protected evidence via Bearer + no-store, revokes Object URLs on selection change and unmount, enforces PENDING + submittedAt gate, validates reason, and appends decision history', async () => {
    let urlSeq = 0;
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => `blob:http://localhost/verif-ev-${++urlSeq}`);
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const capturedAuthHeaders: Array<string | null> = [];
    const capturedCacheHeaders: Array<string | null> = [];
    let submittedDecisionBody: Record<string, unknown> | null = null;

    const detailsById: Record<string, VerificationResponse> = {
      [VER_1]: makeDetail(),
      [VER_2]: makeDetail({
        id: VER_2,
        subjectType: 'CUSTOMER',
        subjectUserId: 'cust-1108',
        submissions: [
          {
            id: 'sub-2',
            submittedAt: '2026-11-18T07:50:00Z',
            evidence: [
              {
                id: 'ev-cust-2',
                identifier: 'identity-front',
                type: 'Identity evidence',
                contentType: 'image/png',
                originalFilename: 'cust-id.png',
                sizeBytes: 12000,
                downloadPath: '/api/v1/verifications/evidence/ev-cust-2/content',
                uploadedAt: '2026-11-18T07:50:00Z',
              },
            ],
          },
        ],
      }),
      [VER_UNSUBMITTED]: makeDetail({
        id: VER_UNSUBMITTED,
        subjectUserId: 'prov-unsub',
        status: 'PENDING',
        submittedAt: null,
        submissions: [],
      }),
    };

    server.use(
      http.get('/api/v1/admin/verifications', () =>
        HttpResponse.json<PageResponse<VerificationSummaryResponse>>({
          items: SUMMARIES.slice(0, 3),
          page: 0,
          size: 20,
          totalItems: 3,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/admin/verifications/:id', ({ params }) => {
        const id = String(params.id);
        return HttpResponse.json(detailsById[id] ?? makeDetail());
      }),
      http.get('/api/v1/verifications/evidence/:evId/content', ({ params, request }) => {
        capturedAuthHeaders.push(request.headers.get('Authorization'));
        capturedCacheHeaders.push(request.headers.get('Cache-Control'));
        const isPdf = params.evId === 'ev-pdf-2';
        return new HttpResponse(new Uint8Array([1, 2, 3, 4]), {
          status: 200,
          headers: { 'Content-Type': isPdf ? 'application/pdf' : 'image/png' },
        });
      }),
      http.post('/api/v1/admin/verifications/:id/decision', async ({ params, request }) => {
        const id = String(params.id);
        submittedDecisionBody = (await request.json()) as Record<string, unknown>;
        const updated: VerificationResponse = {
          ...detailsById[id]!,
          status: submittedDecisionBody.decision as VerificationResponse['status'],
          reviewedAt: '2026-11-18T11:00:00Z',
          reviewerAdminId: ADMIN_ID,
          decisionReason: String(submittedDecisionBody.reason),
          decisions: [
            ...detailsById[id]!.decisions,
            {
              decidedAt: '2026-11-18T11:00:00Z',
              reason: String(submittedDecisionBody.reason),
              resultingStatus: String(submittedDecisionBody.decision),
              reviewerAdminId: ADMIN_ID,
            },
          ],
          updatedAt: '2026-11-18T11:00:00Z',
        };
        detailsById[id] = updated;
        return HttpResponse.json(updated);
      }),
    );

    const { user, unmount } = renderAppAt(`/admin/verifications/${VER_UNSUBMITTED}`, {
      authResponse: makeAdminAuth(),
    });

    // Unsubmitted PENDING item must NOT allow decision submission
    const inspector = screen.getByRole('complementary', { name: /verification detail inspector/i });
    expect(await within(inspector).findByText(/prov-unsub/i)).toBeInTheDocument();
    expect(within(inspector).getByRole('button', { name: /confirm decision/i })).toBeDisabled();

    // Select submitted PENDING verification VER_1
    await user.click(screen.getByRole('button', { name: /review prov-9402/i }));
    await waitFor(() => {
      expect(window.location.pathname).toBe(`/admin/verifications/${VER_1}`);
    });
    expect(await screen.findByText('id-front.png')).toBeInTheDocument();
    expect(screen.getByText('trade-cert.pdf')).toBeInTheDocument();

    // Preview image and PDF evidence via Bearer + no-store
    const previewButtons = screen.getAllByRole('button', { name: /preview evidence/i });
    await user.click(previewButtons[0]!);
    const imgPreview = await screen.findByAltText('id-front.png');
    expect(imgPreview).toHaveAttribute('src', 'blob:http://localhost/verif-ev-1');

    await user.click(previewButtons[1]!);
    expect(await screen.findByRole('link', { name: /download trade-cert\.pdf/i })).toHaveAttribute(
      'href',
      'blob:http://localhost/verif-ev-2',
    );

    expect(createObjectUrlSpy).toHaveBeenCalledTimes(2);
    expect(capturedAuthHeaders).toEqual(['Bearer jwt-admin-verif', 'Bearer jwt-admin-verif']);
    expect(capturedCacheHeaders).toEqual(['no-store', 'no-store']);

    // Enforce reason >= 3 chars before submitting decision
    const reasonField = screen.getByLabelText(/decision reason/i);
    await user.type(reasonField, 'ok');
    await user.click(screen.getByRole('button', { name: /confirm decision/i }));
    expect(await screen.findByText(/at least 3 characters/i)).toBeInTheDocument();
    expect(submittedDecisionBody).toBeNull();

    // Submit APPROVED decision with valid reason
    await user.clear(reasonField);
    await user.type(reasonField, 'Submitted identity and qualification files are legible.');
    await user.click(screen.getByRole('button', { name: /^approve$/i }));
    await user.click(screen.getByRole('button', { name: /confirm decision/i }));

    await waitFor(() => {
      expect(submittedDecisionBody).toEqual({
        decision: 'APPROVED',
        reason: 'Submitted identity and qualification files are legible.',
      });
    });

    // Decision history appends and further decisions lock out
    expect(
      await screen.findByText('Submitted identity and qualification files are legible.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /confirm decision/i })).toBeDisabled();

    // Switch to VER_2 -> previous Blob URLs must be revoked
    await user.click(screen.getByRole('button', { name: /review cust-1108/i }));
    await waitFor(() => {
      expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:http://localhost/verif-ev-1');
      expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:http://localhost/verif-ev-2');
    });

    // Load preview on VER_2 then unmount -> revokes remaining Blob URL
    await user.click(await screen.findByRole('button', { name: /preview evidence/i }));
    await screen.findByAltText('cust-id.png');
    unmount();
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:http://localhost/verif-ev-3');
  });

  it('surfaces ProblemAlert for VERIFICATION_NOT_FOUND, INVALID_VERIFICATION_TRANSITION, and FORBIDDEN_VERIFICATION_ACCESS', async () => {
    // 1. VERIFICATION_NOT_FOUND (404)
    server.use(
      http.get('/api/v1/admin/verifications', () =>
        HttpResponse.json<PageResponse<VerificationSummaryResponse>>({
          items: [SUMMARIES[0]!],
          page: 0,
          size: 20,
          totalItems: 1,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/admin/verifications/missing-ver', () =>
        HttpResponse.json(
          {
            title: 'Not Found',
            status: 404,
            detail: 'Verification record not found.',
            code: 'VERIFICATION_NOT_FOUND',
            requestId: 'req-ver-404',
          },
          { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    const notFoundView = renderAppAt('/admin/verifications/missing-ver', {
      authResponse: makeAdminAuth(),
    });
    const alert404 = await notFoundView.findByRole('alert');
    expect(alert404).toHaveTextContent('VERIFICATION_NOT_FOUND');
    expect(alert404).toHaveTextContent('req-ver-404');
    notFoundView.unmount();

    // 2. FORBIDDEN_VERIFICATION_ACCESS (403 on evidence) & INVALID_VERIFICATION_TRANSITION (409 on decision)
    server.use(
      http.get('/api/v1/admin/verifications', () =>
        HttpResponse.json<PageResponse<VerificationSummaryResponse>>({
          items: [SUMMARIES[0]!],
          page: 0,
          size: 20,
          totalItems: 1,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.get(`/api/v1/admin/verifications/${VER_1}`, () => HttpResponse.json(makeDetail())),
      http.get('/api/v1/verifications/evidence/ev-img-1/content', () =>
        HttpResponse.json(
          {
            title: 'Forbidden',
            status: 403,
            detail: 'Cross-user evidence access is forbidden.',
            code: 'FORBIDDEN_VERIFICATION_ACCESS',
            requestId: 'req-ev-403',
          },
          { status: 403, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.post(`/api/v1/admin/verifications/${VER_1}/decision`, () =>
        HttpResponse.json(
          {
            title: 'Conflict',
            status: 409,
            detail: 'Verification cannot transition from its current state.',
            code: 'INVALID_VERIFICATION_TRANSITION',
            requestId: 'req-ver-409',
          },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    const { user } = renderAppAt(`/admin/verifications/${VER_1}`, {
      authResponse: makeAdminAuth(),
    });

    const previewButtons = await screen.findAllByRole('button', { name: /preview evidence/i });
    await user.click(previewButtons[0]!);
    await waitFor(() => {
      const alerts = screen.getAllByRole('alert');
      expect(alerts.some((a) => a.textContent?.includes('FORBIDDEN_VERIFICATION_ACCESS'))).toBe(
        true,
      );
      expect(alerts.some((a) => a.textContent?.includes('req-ev-403'))).toBe(true);
    });

    await user.type(screen.getByLabelText(/decision reason/i), 'Rejecting due to blur.');
    await user.click(screen.getByRole('button', { name: /^reject$/i }));
    await user.click(screen.getByRole('button', { name: /confirm decision/i }));

    await waitFor(() => {
      const alerts = screen.getAllByRole('alert');
      expect(
        alerts.some((a) => a.textContent?.includes('INVALID_VERIFICATION_TRANSITION')),
      ).toBe(true);
      expect(alerts.some((a) => a.textContent?.includes('req-ver-409'))).toBe(true);
    });
  });
});
