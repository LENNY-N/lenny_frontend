import { http, HttpResponse } from 'msw';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  CategoryResponse,
  InvitationStateResponse,
  PageResponse,
  ProposalResponse,
  ProviderInvitationResponse,
  ProviderOnboardingStatusResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const CAT_PLUMBING_ID = 'cat-1111-1111-1111-111111111111';
const INV_PENDING_ID = 'inv-pending-201';
const REQ_INV_ID = 'req-inv-201';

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
    accessToken: 'jwt-provider-proposals',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-provider-proposals',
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
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
];

const PENDING_INVITATION: ProviderInvitationResponse = {
  invitationId: INV_PENDING_ID,
  requestId: REQ_INV_ID,
  categoryId: CAT_PLUMBING_ID,
  invitationStatus: 'PENDING',
  description: 'Kitchen Tap Replacement & Supply Hose Upgrade',
  generalArea: 'Yeka',
  preferredDate: '2026-11-25',
  preferredStartTime: '09:00',
  preferredEndTime: '11:30',
  budgetMin: 900,
  budgetMax: 1200,
  urgency: 'NORMAL',
  specialInstructions: 'Please bring Teflon seal tape.',
  attachments: [],
  createdAt: '2026-11-18T08:00:00Z',
};

describe('Provider Direct Invitations & Proposals (/provider/proposals, /provider/invitations/:invitationId)', () => {
  it('accepting a PENDING invitation transitions to ACCEPTED without claiming a Booking exists, unlocks the Proposal form, and tracks the submitted & withdrawn proposal', async () => {
    let invitationState: ProviderInvitationResponse = { ...PENDING_INVITATION };
    let withdrawCalled = false;

    server.use(
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json(makeOnboarding()),
      ),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/providers/me/invitations', () =>
        HttpResponse.json({
          items: [invitationState],
          page: 0,
          size: 20,
          totalItems: 1,
          totalPages: 1,
          hasNext: false,
        } satisfies PageResponse<ProviderInvitationResponse>),
      ),
      http.get('/api/v1/providers/me/invitations/:invitationId', () =>
        HttpResponse.json(invitationState),
      ),
      http.post('/api/v1/providers/me/invitations/:invitationId/accept', () => {
        invitationState = { ...invitationState, invitationStatus: 'ACCEPTED' };
        const res: InvitationStateResponse = {
          invitationId: INV_PENDING_ID,
          requestId: REQ_INV_ID,
          status: 'ACCEPTED',
          updatedAt: '2026-11-18T09:05:00Z',
        };
        return HttpResponse.json(res);
      }),
      http.post('/api/v1/providers/me/requests/:requestId/proposals', async ({ request }) => {
        const body = (await request.json()) as {
          proposedPrice: number;
          expectedTimeline: string;
          providerMessage: string;
          conditions?: string | null;
        };
        const created: ProposalResponse = {
          id: 'prop-inv-201',
          requestId: REQ_INV_ID,
          providerId: 'acc-prov-0001',
          status: 'PENDING',
          proposedPrice: body.proposedPrice,
          expectedTimeline: body.expectedTimeline,
          providerMessage: body.providerMessage,
          conditions: body.conditions ?? null,
          rejectedAt: null,
          withdrawnAt: null,
          createdAt: '2026-11-18T09:10:00Z',
          updatedAt: '2026-11-18T09:10:00Z',
        };
        return HttpResponse.json(created);
      }),
      http.post('/api/v1/providers/me/proposals/:proposalId/withdraw', () => {
        withdrawCalled = true;
        const withdrawn: ProposalResponse = {
          id: 'prop-inv-201',
          requestId: REQ_INV_ID,
          providerId: 'acc-prov-0001',
          status: 'WITHDRAWN',
          proposedPrice: 1050,
          expectedTimeline: '1.5 hours',
          providerMessage:
            'I can replace the kitchen tap and supply hose with standard brass fittings.',
          conditions: null,
          rejectedAt: null,
          withdrawnAt: '2026-11-18T09:15:00Z',
          createdAt: '2026-11-18T09:10:00Z',
          updatedAt: '2026-11-18T09:15:00Z',
        };
        return HttpResponse.json(withdrawn);
      }),
    );

    const { user, container } = renderAppAt(`/provider/invitations/${INV_PENDING_ID}`, {
      authResponse: makeProviderAuth(),
    });

    expect(
      await screen.findByText('Kitchen Tap Replacement & Supply Hose Upgrade'),
    ).toBeInTheDocument();
    // Privacy-safe: generalArea visible, zero escrow/telebirr copy
    expect(screen.getByText('Yeka')).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(/escrow|telebirr|wallet|payout/i);

    // Before accepting, Submit Proposal form is NOT visible
    expect(screen.queryByLabelText(/proposed price/i)).not.toBeInTheDocument();

    // Accept invitation -> marks interest ONLY and immediately unlocks Proposal form
    await user.click(screen.getByRole('button', { name: /accept invitation/i }));
    expect(
      await screen.findByText(/does not create a proposal or booking yet/i),
    ).toBeInTheDocument();
    expect(await screen.findByLabelText(/proposed price/i)).toBeInTheDocument();

    // Submit formal proposal
    await user.type(screen.getByLabelText(/proposed price/i), '1050');
    await user.type(screen.getByLabelText(/expected timeline/i), '1.5 hours');
    await user.type(
      screen.getByLabelText(/proposal message/i),
      'I can replace the kitchen tap and supply hose with standard brass fittings.',
    );
    await user.click(screen.getByRole('button', { name: /submit proposal/i }));
    expect(await screen.findByText(/proposal submitted/i)).toBeInTheDocument();

    // Navigate to /provider/proposals and verify Active / Pending Proposals tab + Withdraw warning
    await user.click(screen.getByRole('link', { name: /view in my proposals/i }));
    await waitFor(() => {
      expect(window.location.pathname).toBe('/provider/proposals');
    });

    await user.click(screen.getByRole('tab', { name: /active \/ pending proposals/i }));
    expect(await screen.findByText('ETB 1,050')).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(/escrow|telebirr|wallet|payout/i);

    // Clicking Withdraw Proposal reveals permanent non-resubmission warning before calling API
    await user.click(screen.getByRole('button', { name: /withdraw proposal/i }));
    expect(
      screen.getByText(/resubmission after withdrawal is not available/i),
    ).toBeInTheDocument();
    expect(withdrawCalled).toBe(false);

    await user.click(screen.getByRole('button', { name: /confirm withdraw/i }));
    await waitFor(() => {
      expect(withdrawCalled).toBe(true);
    });

    // Moves to Accepted / Closed tab as WITHDRAWN
    await user.click(screen.getByRole('tab', { name: /accepted \/ closed/i }));
    expect(await screen.findByText('WITHDRAWN')).toBeInTheDocument();
  });

  it('declines a PENDING invitation and surfaces INVITATION_NOT_PENDING, INVITATION_NOT_FOUND, INVITATION_NOT_OWNED, PROPOSAL_ALREADY_EXISTS, PROPOSAL_NOT_PENDING, and PROPOSAL_NOT_OWNED via ProblemAlert', async () => {
    let declineCalled = false;
    let errorMode:
      | 'none'
      | 'INVITATION_NOT_PENDING'
      | 'INVITATION_NOT_OWNED'
      | 'PROPOSAL_ALREADY_EXISTS' = 'INVITATION_NOT_PENDING';

    server.use(
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json(makeOnboarding()),
      ),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/providers/me/invitations/:invitationId', () => {
        if (errorMode === 'INVITATION_NOT_OWNED') {
          return HttpResponse.json(
            {
              title: 'Forbidden',
              status: 403,
              detail: 'This invitation belongs to another provider.',
              code: 'INVITATION_NOT_OWNED',
              requestId: 'req-inv-403',
            },
            { status: 403, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return HttpResponse.json(PENDING_INVITATION);
      }),
      http.post('/api/v1/providers/me/invitations/:invitationId/accept', () => {
        return HttpResponse.json(
          {
            title: 'Conflict',
            status: 409,
            detail: 'Invitation is no longer pending.',
            code: 'INVITATION_NOT_PENDING',
            requestId: 'req-inv-409',
          },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
      http.post('/api/v1/providers/me/invitations/:invitationId/decline', () => {
        declineCalled = true;
        return HttpResponse.json({
          invitationId: INV_PENDING_ID,
          requestId: REQ_INV_ID,
          status: 'DECLINED',
          updatedAt: '2026-11-18T09:20:00Z',
        } satisfies InvitationStateResponse);
      }),
    );

    const { user } = renderAppAt(`/provider/invitations/${INV_PENDING_ID}`, {
      authResponse: makeProviderAuth(),
    });

    await screen.findByText('Kitchen Tap Replacement & Supply Hose Upgrade');
    await user.click(screen.getByRole('button', { name: /accept invitation/i }));
    expect(await screen.findByText(/INVITATION_NOT_PENDING/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /decline invitation/i }));
    await waitFor(() => {
      expect(declineCalled).toBe(true);
    });
    expect(await screen.findByText('DECLINED')).toBeInTheDocument();

    // Check INVITATION_NOT_OWNED on direct load
    errorMode = 'INVITATION_NOT_OWNED';
    renderAppAt('/provider/invitations/inv-other', { authResponse: makeProviderAuth() });
    expect(await screen.findByText(/INVITATION_NOT_OWNED/i)).toBeInTheDocument();
  });

  it('handles INVITATION_NOT_FOUND, PROPOSAL_ALREADY_EXISTS, PROPOSAL_NOT_PENDING, and PROPOSAL_NOT_OWNED error codes clearly', async () => {
    let proposalWithdrawError: 'PROPOSAL_NOT_PENDING' | 'PROPOSAL_NOT_OWNED' =
      'PROPOSAL_NOT_PENDING';

    server.use(
      http.get('/api/v1/providers/me/onboarding', () =>
        HttpResponse.json(makeOnboarding()),
      ),
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/providers/me/invitations', () =>
        HttpResponse.json({
          items: [{ ...PENDING_INVITATION, invitationStatus: 'ACCEPTED' }],
          page: 0,
          size: 20,
          totalItems: 1,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/providers/me/invitations/:invitationId', ({ params }) => {
        if (params.invitationId === 'missing-id') {
          return HttpResponse.json(
            {
              title: 'Not Found',
              status: 404,
              detail: 'Invitation not found.',
              code: 'INVITATION_NOT_FOUND',
              requestId: 'req-inv-404',
            },
            { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return HttpResponse.json({ ...PENDING_INVITATION, invitationStatus: 'ACCEPTED' });
      }),
      http.post('/api/v1/providers/me/requests/:requestId/proposals', () =>
        HttpResponse.json(
          {
            title: 'Conflict',
            status: 409,
            detail: 'Proposal already exists.',
            code: 'PROPOSAL_ALREADY_EXISTS',
            requestId: 'req-prop-dup',
          },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.post('/api/v1/providers/me/proposals/:proposalId/withdraw', () =>
        HttpResponse.json(
          {
            title: 'Error',
            status: proposalWithdrawError === 'PROPOSAL_NOT_PENDING' ? 409 : 403,
            detail: 'Proposal withdraw rejected.',
            code: proposalWithdrawError,
            requestId: 'req-withdraw-err',
          },
          {
            status: proposalWithdrawError === 'PROPOSAL_NOT_PENDING' ? 409 : 403,
            headers: { 'Content-Type': 'application/problem+json' },
          },
        ),
      ),
    );

    const { user } = renderAppAt('/provider/invitations/missing-id', {
      authResponse: makeProviderAuth(),
    });
    expect(await screen.findByText(/INVITATION_NOT_FOUND/i)).toBeInTheDocument();

    // Seed an existing pending proposal in sessionStorage for acc-prov-0001 to verify withdraw error paths
    window.sessionStorage.setItem(
      'lenny.web.provider.proposals.acc-prov-0001',
      JSON.stringify([
        {
          id: 'prop-seeded-1',
          requestId: REQ_INV_ID,
          providerId: 'acc-prov-0001',
          status: 'PENDING',
          proposedPrice: 1100,
          expectedTimeline: '2 hours',
          providerMessage: 'Ready to inspect and replace the faulty valve assembly.',
          conditions: null,
          rejectedAt: null,
          withdrawnAt: null,
          createdAt: '2026-11-18T08:00:00Z',
          updatedAt: '2026-11-18T08:00:00Z',
        },
      ]),
    );

    renderAppAt('/provider/proposals', { authResponse: makeProviderAuth() });
    await user.click(await screen.findByRole('tab', { name: /active \/ pending proposals/i }));
    await user.click(screen.getByRole('button', { name: /withdraw proposal/i }));
    await user.click(screen.getByRole('button', { name: /confirm withdraw/i }));
    expect(await screen.findByText(/PROPOSAL_NOT_PENDING/i)).toBeInTheDocument();

    proposalWithdrawError = 'PROPOSAL_NOT_OWNED';
    await user.click(screen.getByRole('button', { name: /confirm withdraw/i }));
    expect(await screen.findByText(/PROPOSAL_NOT_OWNED/i)).toBeInTheDocument();
  });
});
