import type { HttpClient } from '@/api/httpClient';
import type {
  CancelBookingRequest,
  ConversationResponse,
  CreateConversationRequest,
  CreateReportRequest,
  CreateSupportCaseRequest,
  CustomerBookingResponse,
  FeedbackResponse,
  ProviderBookingResponse,
  ReportResponse,
  RequestAttachmentResponse,
  SubmitFeedbackRequest,
  SupportCaseResponse,
} from '@/api/types';

export type BookingDetailRecord = (CustomerBookingResponse | ProviderBookingResponse) & {
  customerId?: string;
  customerPhone?: string | null;
  attachments?: RequestAttachmentResponse[];
};

export interface BookingsService {
  getCustomerBooking(bookingId: string, signal?: AbortSignal): Promise<BookingDetailRecord>;
  getProviderBooking(bookingId: string, signal?: AbortSignal): Promise<BookingDetailRecord>;
  startBooking(bookingId: string): Promise<BookingDetailRecord>;
  reportWorkComplete(bookingId: string): Promise<BookingDetailRecord>;
  confirmCompletion(bookingId: string): Promise<BookingDetailRecord>;
  cancelBooking(bookingId: string, payload: CancelBookingRequest): Promise<BookingDetailRecord>;
  submitProviderFeedback(bookingId: string, payload: SubmitFeedbackRequest): Promise<FeedbackResponse>;
  submitCustomerFeedback(bookingId: string, payload: SubmitFeedbackRequest): Promise<FeedbackResponse>;
  openBookingConversation(bookingId: string): Promise<ConversationResponse>;
  createDisputeCase(payload: CreateSupportCaseRequest): Promise<SupportCaseResponse>;
  createBookingReport(payload: CreateReportRequest): Promise<ReportResponse>;
}

/**
 * Typed domain service for Booking Detail, Lifecycle Transitions,
 * Reciprocal Feedback, Conversations, Booking Disputes, and Moderation Reports.
 */
export function createBookingsService(httpClient: HttpClient): BookingsService {
  return {
    getCustomerBooking(bookingId, signal) {
      return httpClient.get<BookingDetailRecord>(
        `/customers/me/bookings/${encodeURIComponent(bookingId)}`,
        { auth: 'bearer', signal },
      );
    },

    getProviderBooking(bookingId, signal) {
      return httpClient.get<BookingDetailRecord>(
        `/providers/me/bookings/${encodeURIComponent(bookingId)}`,
        { auth: 'bearer', signal },
      );
    },

    startBooking(bookingId) {
      return httpClient.post<BookingDetailRecord>(
        `/providers/me/bookings/${encodeURIComponent(bookingId)}/start`,
        undefined,
        { auth: 'bearer' },
      );
    },

    reportWorkComplete(bookingId) {
      return httpClient.post<BookingDetailRecord>(
        `/providers/me/bookings/${encodeURIComponent(bookingId)}/report-complete`,
        undefined,
        { auth: 'bearer' },
      );
    },

    confirmCompletion(bookingId) {
      return httpClient.post<BookingDetailRecord>(
        `/customers/me/bookings/${encodeURIComponent(bookingId)}/confirm-completion`,
        undefined,
        { auth: 'bearer' },
      );
    },

    cancelBooking(bookingId, payload) {
      return httpClient.post<BookingDetailRecord>(
        `/customers/me/bookings/${encodeURIComponent(bookingId)}/cancel`,
        payload,
        { auth: 'bearer' },
      );
    },

    submitProviderFeedback(bookingId, payload) {
      return httpClient.post<FeedbackResponse>(
        `/customers/me/bookings/${encodeURIComponent(bookingId)}/provider-feedback`,
        payload,
        { auth: 'bearer' },
      );
    },

    submitCustomerFeedback(bookingId, payload) {
      return httpClient.post<FeedbackResponse>(
        `/providers/me/bookings/${encodeURIComponent(bookingId)}/customer-feedback`,
        payload,
        { auth: 'bearer' },
      );
    },

    openBookingConversation(bookingId) {
      const body: CreateConversationRequest = { bookingId };
      return httpClient.post<ConversationResponse>('/me/conversations', body, {
        auth: 'bearer',
      });
    },

    createDisputeCase(payload) {
      return httpClient.post<SupportCaseResponse>('/me/support-cases', payload, {
        auth: 'bearer',
      });
    },

    createBookingReport(payload) {
      return httpClient.post<ReportResponse>('/me/reports', payload, {
        auth: 'bearer',
      });
    },
  };
}
