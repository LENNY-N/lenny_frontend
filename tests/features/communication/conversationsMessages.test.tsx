import { http, HttpResponse } from 'msw';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  BlockResponse,
  ConversationResponse,
  MessageResponse,
  PageResponse,
  ReportResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const CUSTOMER_ID = '22222222-2222-2222-2222-222222222222';
const PROVIDER_ID = '11111111-1111-1111-1111-111111111111';
const CONV_ID = 'conv-1001';
const BOOKING_ID = 'book-1001';

function makeAuth(role: 'CUSTOMER' | 'SERVICE_PROVIDER' = 'CUSTOMER'): AuthResponse {
  const user: AccountResponse = {
    id: role === 'CUSTOMER' ? CUSTOMER_ID : PROVIDER_ID,
    email: role === 'CUSTOMER' ? 'sara@example.test' : 'abebe@example.test',
    phone: '+251911234567',
    status: 'ACTIVE',
    roles: [role],
    contactVerification: { emailVerified: true, phoneVerified: true },
    marketplaceVerifications: [{ role, status: 'APPROVED' }],
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
  };
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-msg-1',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-msg-1',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user,
  };
}

const SAMPLE_CONV: ConversationResponse = {
  id: CONV_ID,
  customerId: CUSTOMER_ID,
  providerId: PROVIDER_ID,
  bookingId: BOOKING_ID,
  requestId: 'req-1001',
  state: 'ACTIVE',
  createdAt: '2026-11-18T08:00:00+03:00',
  lastActivityAt: '2026-11-18T09:15:00+03:00',
};

describe('Conversations & Messages (/messages, /messages/:conversationId)', () => {
  it('lists conversations via PageResponse.items, opens thread, marks unread received messages read, sends 1-4000 char message, and paginates earlier messages', async () => {
    let markReadCalled = false;
    let sentBody: string | null = null;
    const messagesPage0: MessageResponse[] = [
      {
        id: 'msg-3',
        conversationId: CONV_ID,
        senderAccountId: PROVIDER_ID,
        body: 'I have replacement PPR elbows ready.',
        sentAt: '2026-11-18T09:15:00+03:00',
        readAt: null,
      },
      {
        id: 'msg-2',
        conversationId: CONV_ID,
        senderAccountId: CUSTOMER_ID,
        body: 'Great, please arrive around 9 AM.',
        sentAt: '2026-11-18T09:10:00+03:00',
        readAt: '2026-11-18T09:11:00+03:00',
      },
    ];
    const messagesPage1: MessageResponse[] = [
      {
        id: 'msg-1',
        conversationId: CONV_ID,
        senderAccountId: CUSTOMER_ID,
        body: 'Initial inquiry about kitchen sink trap.',
        sentAt: '2026-11-18T08:05:00+03:00',
        readAt: '2026-11-18T08:10:00+03:00',
      },
    ];

    server.use(
      http.get('/api/v1/me/conversations', () =>
        HttpResponse.json<PageResponse<ConversationResponse>>({
          items: [SAMPLE_CONV],
          page: 0,
          size: 20,
          totalItems: 1,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.get(`/api/v1/me/conversations/${CONV_ID}`, () => HttpResponse.json(SAMPLE_CONV)),
      http.get(`/api/v1/me/conversations/${CONV_ID}/messages`, ({ request }) => {
        const url = new URL(request.url);
        const page = Number.parseInt(url.searchParams.get('page') ?? '0', 10);
        if (page === 0) {
          return HttpResponse.json<PageResponse<MessageResponse>>({
            items: messagesPage0,
            page: 0,
            size: 50,
            totalItems: 3,
            totalPages: 2,
            hasNext: true,
          });
        }
        return HttpResponse.json<PageResponse<MessageResponse>>({
          items: messagesPage1,
          page: 1,
          size: 50,
          totalItems: 3,
          totalPages: 2,
          hasNext: false,
        });
      }),
      http.post(`/api/v1/me/conversations/${CONV_ID}/read`, () => {
        markReadCalled = true;
        return HttpResponse.json({ markedReadCount: 1 });
      }),
      http.post(`/api/v1/me/conversations/${CONV_ID}/messages`, async ({ request }) => {
        const payload = (await request.json()) as { body: string };
        sentBody = payload.body;
        const created: MessageResponse = {
          id: 'msg-4',
          conversationId: CONV_ID,
          senderAccountId: CUSTOMER_ID,
          body: payload.body,
          sentAt: '2026-11-18T09:20:00+03:00',
          readAt: null,
        };
        messagesPage0.unshift(created);
        return HttpResponse.json(created, { status: 201 });
      }),
      http.get('/api/v1/me/blocks', () => HttpResponse.json<BlockResponse[]>([])),
    );

    const { user, container } = renderAppAt('/messages', {
      authResponse: makeAuth('CUSTOMER'),
    });

    // Conversations list renders Booking relationship link & opens thread
    const threadBtn = await screen.findByRole('link', { name: /booking #book-100/i });
    await user.click(threadBtn);

    await waitFor(() => {
      expect(window.location.pathname).toBe(`/messages/${CONV_ID}`);
      expect(markReadCalled).toBe(true);
    });

    expect(await screen.findByText('I have replacement PPR elbows ready.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view booking/i })).toHaveAttribute(
      'href',
      `/customer/bookings/${BOOKING_ID}`,
    );

    // Privacy invariant: never exposes phone numbers or exact street location
    expect(container.textContent ?? '').not.toMatch(/\+251911234567|cameroon st/i);

    // Load earlier messages via hasNext
    await user.click(screen.getByRole('button', { name: /load earlier messages/i }));
    expect(await screen.findByText('Initial inquiry about kitchen sink trap.')).toBeInTheDocument();

    // Send 1-4000 char message
    const composer = screen.getByLabelText(/message composer/i);
    await user.type(composer, 'Understood, gate will be open.');
    await user.click(screen.getByRole('button', { name: /send message/i }));

    await waitFor(() => {
      expect(sentBody).toBe('Understood, gate will be open.');
    });
    expect(await screen.findByText('Understood, gate will be open.')).toBeInTheDocument();
  });

  it('keeps full message history visible when blocked, disables composer with explicit non-cancellation booking notice, unblocks cleanly, and submits reports & handles ProblemDetail', async () => {
    let blocks: BlockResponse[] = [];
    let reportSubmitted: Record<string, unknown> | null = null;
    let triggerBlockError = false;

    server.use(
      http.get('/api/v1/me/conversations', () =>
        HttpResponse.json<PageResponse<ConversationResponse>>({
          items: [SAMPLE_CONV],
          page: 0,
          size: 20,
          totalItems: 1,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.get(`/api/v1/me/conversations/${CONV_ID}`, () => HttpResponse.json(SAMPLE_CONV)),
      http.get(`/api/v1/me/conversations/${CONV_ID}/messages`, () =>
        HttpResponse.json<PageResponse<MessageResponse>>({
          items: [
            {
              id: 'msg-hist-1',
              conversationId: CONV_ID,
              senderAccountId: PROVIDER_ID,
              body: 'Historical coordination note preserved.',
              sentAt: '2026-11-18T08:30:00+03:00',
              readAt: '2026-11-18T08:35:00+03:00',
            },
          ],
          page: 0,
          size: 50,
          totalItems: 1,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.post(`/api/v1/me/conversations/${CONV_ID}/read`, () =>
        HttpResponse.json({ markedReadCount: 0 }),
      ),
      http.get('/api/v1/me/blocks', () => HttpResponse.json(blocks)),
      http.post('/api/v1/me/blocks', async ({ request }) => {
        const body = (await request.json()) as { blockedAccountId: string; reasonCategory?: string };
        const created: BlockResponse = {
          blockedAccountId: body.blockedAccountId,
          reasonCategory: (body.reasonCategory as BlockResponse['reasonCategory']) ?? 'OTHER',
          createdAt: '2026-11-18T09:30:00+03:00',
        };
        blocks = [created];
        return HttpResponse.json(created, { status: 201 });
      }),
      http.delete(`/api/v1/me/blocks/${PROVIDER_ID}`, () => {
        blocks = [];
        return new HttpResponse(null, { status: 204 });
      }),
      http.post('/api/v1/me/reports', async ({ request }) => {
        reportSubmitted = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json<ReportResponse>(
          {
            id: 'rep-conv-1',
            reporterAccountId: CUSTOMER_ID,
            reportedAccountId: PROVIDER_ID,
            category: 'HARASSMENT',
            description: String(reportSubmitted.description),
            relatedEntityType: 'CONVERSATION',
            relatedEntityId: CONV_ID,
            status: 'OPEN',
            moderationNote: null,
            reviewedAt: null,
            createdAt: '2026-11-18T09:32:00+03:00',
          },
          { status: 201 },
        );
      }),
      http.post(`/api/v1/me/conversations/${CONV_ID}/messages`, () => {
        if (triggerBlockError) {
          return HttpResponse.json(
            {
              title: 'Conversation Blocked',
              status: 403,
              detail: 'Messaging is disabled because one participant has blocked the other.',
              code: 'CONVERSATION_BLOCKED',
              requestId: 'req-conv-blocked',
            },
            { status: 403, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return HttpResponse.json(
          {
            id: 'msg-unblocked',
            conversationId: CONV_ID,
            senderAccountId: CUSTOMER_ID,
            body: 'Back after unblock',
            sentAt: '2026-11-18T09:35:00+03:00',
            readAt: null,
          },
          { status: 201 },
        );
      }),
    );

    const { user } = renderAppAt(`/messages/${CONV_ID}`, {
      authResponse: makeAuth('CUSTOMER'),
    });

    expect(await screen.findByText('Historical coordination note preserved.')).toBeInTheDocument();

    // Block counterpart
    await user.click(screen.getByRole('button', { name: /block user/i }));
    await user.click(screen.getByRole('button', { name: /confirm block/i }));

    // History remains intact AND composer disables with explicit non-cancellation notice
    expect(await screen.findByText(/blocking does not cancel existing bookings/i)).toBeInTheDocument();
    expect(screen.getByText('Historical coordination note preserved.')).toBeInTheDocument();
    expect(screen.getByLabelText(/message composer/i)).toBeDisabled();

    // Report Conversation
    await user.click(screen.getByRole('button', { name: /report conversation/i }));
    await user.selectOptions(screen.getByLabelText(/report category/i), 'HARASSMENT');
    await user.type(screen.getByLabelText(/report details/i), 'Repeated spam messages.');
    await user.click(screen.getByRole('button', { name: /submit report/i }));
    await waitFor(() => {
      expect(reportSubmitted).toEqual({
        reportedAccountId: PROVIDER_ID,
        category: 'HARASSMENT',
        description: 'Repeated spam messages.',
        relatedEntityType: 'CONVERSATION',
        relatedEntityId: CONV_ID,
      });
    });

    // Unblock re-enables composer
    await user.click(screen.getByRole('button', { name: /unblock user/i }));
    await waitFor(() => {
      expect(screen.getByLabelText(/message composer/i)).toBeEnabled();
    });

    // Server-side CONVERSATION_BLOCKED error surfaced cleanly via ProblemAlert
    triggerBlockError = true;
    await user.type(screen.getByLabelText(/message composer/i), 'Testing server block.');
    await user.click(screen.getByRole('button', { name: /send message/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('CONVERSATION_BLOCKED');
    expect(alert).toHaveTextContent('req-conv-blocked');
  });

  it('renders EmptyState when participant has zero conversations', async () => {
    server.use(
      http.get('/api/v1/me/conversations', () =>
        HttpResponse.json<PageResponse<ConversationResponse>>({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/me/blocks', () => HttpResponse.json([])),
    );

    renderAppAt('/messages', { authResponse: makeAuth('SERVICE_PROVIDER') });
    expect(await screen.findByText(/no conversations yet/i)).toBeInTheDocument();
    expect(
      screen.getByText(/conversations open from requests, proposals, or bookings/i),
    ).toBeInTheDocument();
  });
});
