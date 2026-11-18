import type { HttpClient } from '@/api/httpClient';
import type {
  AccountResponse,
  BlockResponse,
  ContactVerificationResponse,
  ConversationResponse,
  CreateBlockRequest,
  CreateReportRequest,
  CreateSupportCaseRequest,
  CustomerProfileRequest,
  CustomerProfileResponse,
  DistrictResponse,
  ExternalIdentityResponse,
  MessageResponse,
  NotificationResponse,
  PageResponse,
  PhoneOtpRequestedResponse,
  PreferencesResponse,
  ProfilePhotoResponse,
  ProviderProfileRequest,
  ProviderProfileResponse,
  ReportResponse,
  SendMessageRequest,
  SupportCaseResponse,
  UpdatePreferencesRequest,
  VerifyPhoneOtpRequest,
} from '@/api/types';

export interface CommunicationService {
  // Conversations & Messages
  listConversations(params?: { page?: number; size?: number }, signal?: AbortSignal): Promise<PageResponse<ConversationResponse>>;
  getConversation(conversationId: string, signal?: AbortSignal): Promise<ConversationResponse>;
  listMessages(
    conversationId: string,
    params?: { page?: number; size?: number },
    signal?: AbortSignal,
  ): Promise<PageResponse<MessageResponse>>;
  sendMessage(conversationId: string, payload: SendMessageRequest): Promise<MessageResponse>;
  markConversationRead(conversationId: string): Promise<Record<string, number>>;

  // Notifications & Preferences
  listNotifications(
    params?: { unreadOnly?: boolean; page?: number; size?: number },
    signal?: AbortSignal,
  ): Promise<PageResponse<NotificationResponse>>;
  markNotificationRead(notificationId: string): Promise<NotificationResponse>;
  markAllNotificationsRead(): Promise<Record<string, number>>;
  getPreferences(signal?: AbortSignal): Promise<PreferencesResponse>;
  updatePreferences(payload: UpdatePreferencesRequest): Promise<PreferencesResponse>;

  // Support Cases & Moderation Reports
  listSupportCases(
    params?: { page?: number; size?: number },
    signal?: AbortSignal,
  ): Promise<PageResponse<SupportCaseResponse>>;
  getSupportCase(caseId: string, signal?: AbortSignal): Promise<SupportCaseResponse>;
  createSupportCase(payload: CreateSupportCaseRequest): Promise<SupportCaseResponse>;
  listReports(
    params?: { page?: number; size?: number },
    signal?: AbortSignal,
  ): Promise<PageResponse<ReportResponse>>;
  createReport(payload: CreateReportRequest): Promise<ReportResponse>;

  // Blocking
  listBlocks(signal?: AbortSignal): Promise<BlockResponse[]>;
  createBlock(payload: CreateBlockRequest): Promise<BlockResponse>;
  removeBlock(blockedAccountId: string): Promise<void>;

  // Account Settings & Contact Verification
  getAccount(signal?: AbortSignal): Promise<AccountResponse>;
  getDistricts(signal?: AbortSignal): Promise<DistrictResponse[]>;
  getCustomerProfileOrNull(signal?: AbortSignal): Promise<CustomerProfileResponse | null>;
  saveCustomerProfile(payload: CustomerProfileRequest): Promise<CustomerProfileResponse>;
  getProviderProfileOrNull(signal?: AbortSignal): Promise<ProviderProfileResponse | null>;
  saveProviderProfile(payload: ProviderProfileRequest): Promise<ProviderProfileResponse>;
  uploadProfilePhoto(file: File): Promise<ProfilePhotoResponse>;
  deleteProfilePhoto(): Promise<void>;
  requestPhoneOtp(phone: string): Promise<PhoneOtpRequestedResponse>;
  verifyPhoneOtp(payload: VerifyPhoneOtpRequest): Promise<ContactVerificationResponse>;
  linkGoogleAccount(idToken: string): Promise<ExternalIdentityResponse>;
}

/**
 * Typed domain service for Conversations, Notifications, Preferences,
 * Support Cases, Moderation Reports, Blocking, and Account Settings.
 */
export function createCommunicationService(httpClient: HttpClient): CommunicationService {
  return {
    listConversations(params = {}, signal) {
      return httpClient.get<PageResponse<ConversationResponse>>('/me/conversations', {
        auth: 'bearer',
        query: { page: params.page ?? 0, size: params.size ?? 20 },
        signal,
      });
    },

    getConversation(conversationId, signal) {
      return httpClient.get<ConversationResponse>(
        `/me/conversations/${encodeURIComponent(conversationId)}`,
        { auth: 'bearer', signal },
      );
    },

    listMessages(conversationId, params = {}, signal) {
      return httpClient.get<PageResponse<MessageResponse>>(
        `/me/conversations/${encodeURIComponent(conversationId)}/messages`,
        {
          auth: 'bearer',
          query: { page: params.page ?? 0, size: params.size ?? 50 },
          signal,
        },
      );
    },

    sendMessage(conversationId, payload) {
      return httpClient.post<MessageResponse>(
        `/me/conversations/${encodeURIComponent(conversationId)}/messages`,
        payload,
        { auth: 'bearer' },
      );
    },

    markConversationRead(conversationId) {
      return httpClient.post<Record<string, number>>(
        `/me/conversations/${encodeURIComponent(conversationId)}/read`,
        undefined,
        { auth: 'bearer' },
      );
    },

    listNotifications(params = {}, signal) {
      return httpClient.get<PageResponse<NotificationResponse>>('/me/notifications', {
        auth: 'bearer',
        query: {
          unreadOnly: params.unreadOnly ?? false,
          page: params.page ?? 0,
          size: params.size ?? 20,
        },
        signal,
      });
    },

    markNotificationRead(notificationId) {
      return httpClient.post<NotificationResponse>(
        `/me/notifications/${encodeURIComponent(notificationId)}/read`,
        undefined,
        { auth: 'bearer' },
      );
    },

    markAllNotificationsRead() {
      return httpClient.post<Record<string, number>>('/me/notifications/read-all', undefined, {
        auth: 'bearer',
      });
    },

    getPreferences(signal) {
      return httpClient.get<PreferencesResponse>('/me/preferences', {
        auth: 'bearer',
        signal,
      });
    },

    updatePreferences(payload) {
      return httpClient.put<PreferencesResponse>('/me/preferences', payload, {
        auth: 'bearer',
      });
    },

    listSupportCases(params = {}, signal) {
      return httpClient.get<PageResponse<SupportCaseResponse>>('/me/support-cases', {
        auth: 'bearer',
        query: { page: params.page ?? 0, size: params.size ?? 20 },
        signal,
      });
    },

    getSupportCase(caseId, signal) {
      return httpClient.get<SupportCaseResponse>(
        `/me/support-cases/${encodeURIComponent(caseId)}`,
        { auth: 'bearer', signal },
      );
    },

    createSupportCase(payload) {
      return httpClient.post<SupportCaseResponse>('/me/support-cases', payload, {
        auth: 'bearer',
      });
    },

    listReports(params = {}, signal) {
      return httpClient.get<PageResponse<ReportResponse>>('/me/reports', {
        auth: 'bearer',
        query: { page: params.page ?? 0, size: params.size ?? 20 },
        signal,
      });
    },

    createReport(payload) {
      return httpClient.post<ReportResponse>('/me/reports', payload, {
        auth: 'bearer',
      });
    },

    listBlocks(signal) {
      return httpClient.get<BlockResponse[]>('/me/blocks', {
        auth: 'bearer',
        signal,
      });
    },

    createBlock(payload) {
      return httpClient.post<BlockResponse>('/me/blocks', payload, {
        auth: 'bearer',
      });
    },

    removeBlock(blockedAccountId) {
      return httpClient.delete<void>(`/me/blocks/${encodeURIComponent(blockedAccountId)}`, {
        auth: 'bearer',
      });
    },

    getAccount(signal) {
      return httpClient.get<AccountResponse>('/me', { auth: 'bearer', signal });
    },

    getDistricts(signal) {
      return httpClient.get<DistrictResponse[]>('/districts', { auth: 'none', signal });
    },

    async getCustomerProfileOrNull(signal) {
      try {
        return await httpClient.get<CustomerProfileResponse>('/customers/me/profile', {
          auth: 'bearer',
          signal,
        });
      } catch (err) {
        if (typeof err === 'object' && err !== null && 'status' in err && err.status === 404) {
          return null;
        }
        throw err;
      }
    },

    saveCustomerProfile(payload) {
      return httpClient.put<CustomerProfileResponse>('/customers/me/profile', payload, {
        auth: 'bearer',
      });
    },

    async getProviderProfileOrNull(signal) {
      try {
        return await httpClient.get<ProviderProfileResponse>('/providers/me/profile', {
          auth: 'bearer',
          signal,
        });
      } catch (err) {
        if (typeof err === 'object' && err !== null && 'status' in err && err.status === 404) {
          return null;
        }
        throw err;
      }
    },

    saveProviderProfile(payload) {
      return httpClient.put<ProviderProfileResponse>('/providers/me/profile', payload, {
        auth: 'bearer',
      });
    },

    uploadProfilePhoto(file) {
      const formData = new FormData();
      formData.append('file', file);
      return httpClient.put<ProfilePhotoResponse>('/me/profile-photo', formData, {
        auth: 'bearer',
      });
    },

    deleteProfilePhoto() {
      return httpClient.delete<void>('/me/profile-photo', { auth: 'bearer' });
    },

    requestPhoneOtp(phone) {
      return httpClient.post<PhoneOtpRequestedResponse>(
        '/me/contact-verification/phone/otp',
        { phone },
        { auth: 'bearer' },
      );
    },

    verifyPhoneOtp(payload) {
      return httpClient.post<ContactVerificationResponse>(
        '/me/contact-verification/phone/otp/verify',
        payload,
        { auth: 'bearer' },
      );
    },

    linkGoogleAccount(idToken) {
      return httpClient.post<ExternalIdentityResponse>(
        '/me/auth-identities/google',
        { idToken },
        { auth: 'bearer' },
      );
    },
  };
}
