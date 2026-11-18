import type { HttpClient } from '@/api/httpClient';
import type {
  BookingStatus,
  ConfirmBookingRequest,
  ConversationResponse,
  CreateConversationRequest,
  CustomerBookingResponse,
  CustomerProposalResponse,
  PageResponse,
  ProposalResponse,
} from '@/api/types';

export interface CustomerProposalsService {
  listRequestProposals(
    requestId: string,
    signal?: AbortSignal,
  ): Promise<CustomerProposalResponse[]>;
  getProposal(proposalId: string, signal?: AbortSignal): Promise<CustomerProposalResponse>;
  rejectProposal(proposalId: string): Promise<ProposalResponse>;
  acceptProposal(
    proposalId: string,
    scheduledStart: string,
    scheduledEnd: string,
  ): Promise<CustomerBookingResponse>;
  listBookings(
    params?: { status?: BookingStatus; page?: number; size?: number },
    signal?: AbortSignal,
  ): Promise<PageResponse<CustomerBookingResponse>>;
  openConversation(payload: CreateConversationRequest): Promise<ConversationResponse>;
}

/**
 * Domain service for Customer Proposal review, atomic Booking confirmation,
 * Customer Bookings history, and conversation initiation.
 */
export function createCustomerProposalsService(httpClient: HttpClient): CustomerProposalsService {
  return {
    listRequestProposals(requestId, signal) {
      return httpClient.get<CustomerProposalResponse[]>(
        `/customers/me/requests/${encodeURIComponent(requestId)}/proposals`,
        { auth: 'bearer', signal },
      );
    },

    getProposal(proposalId, signal) {
      return httpClient.get<CustomerProposalResponse>(
        `/customers/me/proposals/${encodeURIComponent(proposalId)}`,
        { auth: 'bearer', signal },
      );
    },

    rejectProposal(proposalId) {
      return httpClient.post<ProposalResponse>(
        `/customers/me/proposals/${encodeURIComponent(proposalId)}/reject`,
        undefined,
        { auth: 'bearer' },
      );
    },

    acceptProposal(proposalId, scheduledStart, scheduledEnd) {
      // Strictly send only scheduledStart and scheduledEnd; backend derives participant & status fields.
      const body: ConfirmBookingRequest = {
        scheduledStart,
        scheduledEnd,
      };
      return httpClient.post<CustomerBookingResponse>(
        `/customers/me/proposals/${encodeURIComponent(proposalId)}/accept`,
        body,
        { auth: 'bearer' },
      );
    },

    listBookings(params = {}, signal) {
      return httpClient.get<PageResponse<CustomerBookingResponse>>('/customers/me/bookings', {
        auth: 'bearer',
        query: {
          status: params.status,
          page: params.page ?? 0,
          size: params.size ?? 20,
        },
        signal,
      });
    },

    openConversation(payload) {
      return httpClient.post<ConversationResponse>('/me/conversations', payload, {
        auth: 'bearer',
      });
    },
  };
}
