import type { HttpClient } from '@/api/httpClient';
import type {
  BookingStatus,
  CategoryResponse,
  ContactVerificationResponse,
  ConversationResponse,
  CreateConversationRequest,
  DistrictResponse,
  InvitationStateResponse,
  PageResponse,
  PhoneOtpRequestedResponse,
  ProfilePhotoResponse,
  ProposalResponse,
  ProviderAvailabilityRequest,
  ProviderAvailabilityResponse,
  ProviderBookingResponse,
  ProviderInvitationResponse,
  ProviderJobResponse,
  ProviderOnboardingStatusResponse,
  ProviderProfileRequest,
  ProviderProfileResponse,
  SubmitProposalRequest,
  VerificationResponse,
  VerifyPhoneOtpRequest,
} from '@/api/types';
import { createProviderOnboardingService } from '@/features/onboarding/providerOnboardingService';

export interface ProviderWorkspaceService {
  getOnboarding(signal?: AbortSignal): Promise<ProviderOnboardingStatusResponse>;
  getDistricts(signal?: AbortSignal): Promise<DistrictResponse[]>;
  getCategories(signal?: AbortSignal): Promise<CategoryResponse[]>;
  getProfile(signal?: AbortSignal): Promise<ProviderProfileResponse | null>;
  saveProfile(payload: ProviderProfileRequest): Promise<ProviderProfileResponse>;
  getCategoriesSelection(signal?: AbortSignal): Promise<CategoryResponse[]>;
  saveCategoriesSelection(categoryIds: string[]): Promise<CategoryResponse[]>;
  uploadProfilePhoto(file: File): Promise<ProfilePhotoResponse>;
  deleteProfilePhoto(): Promise<void>;
  requestPhoneOtp(phone: string): Promise<PhoneOtpRequestedResponse>;
  verifyPhoneOtp(payload: VerifyPhoneOtpRequest): Promise<ContactVerificationResponse>;
  getVerification(signal?: AbortSignal): Promise<VerificationResponse>;
  getAvailability(signal?: AbortSignal): Promise<ProviderAvailabilityResponse>;
  saveAvailability(payload: ProviderAvailabilityRequest): Promise<ProviderAvailabilityResponse>;
  listBookings(
    options?: { page?: number; size?: number; status?: BookingStatus },
    signal?: AbortSignal,
  ): Promise<PageResponse<ProviderBookingResponse>>;
  listInvitations(
    options?: { page?: number; size?: number },
    signal?: AbortSignal,
  ): Promise<PageResponse<ProviderInvitationResponse>>;
  getInvitation(invitationId: string, signal?: AbortSignal): Promise<ProviderInvitationResponse>;
  acceptInvitation(invitationId: string): Promise<InvitationStateResponse>;
  declineInvitation(invitationId: string): Promise<InvitationStateResponse>;
  listOpenJobs(
    options?: { page?: number; size?: number },
    signal?: AbortSignal,
  ): Promise<PageResponse<ProviderJobResponse>>;
  getOpenJob(requestId: string, signal?: AbortSignal): Promise<ProviderJobResponse>;
  submitProposal(requestId: string, payload: SubmitProposalRequest): Promise<ProposalResponse>;
  withdrawProposal(proposalId: string): Promise<ProposalResponse>;
  openConversation(payload: CreateConversationRequest): Promise<ConversationResponse>;
}

/**
 * Domain service for Slice 5 Service Provider Web workspace screens, reusing shared
 * onboarding/profile/availability methods and strictly matching `docs/backend/openapi.json`.
 */
export function createProviderWorkspaceService(httpClient: HttpClient): ProviderWorkspaceService {
  const onboardingService = createProviderOnboardingService(httpClient);

  return {
    getOnboarding: (signal) => onboardingService.getProviderOnboardingStatus(signal),
    getDistricts: (signal) => onboardingService.getDistricts(signal),
    getCategories: (signal) => onboardingService.getCategories(signal),
    getProfile: (signal) => onboardingService.getProfile(signal),
    saveProfile: (payload) => onboardingService.saveProfile(payload),
    getCategoriesSelection: (signal) => onboardingService.getCategoriesSelection(signal),
    saveCategoriesSelection: (categoryIds) => onboardingService.saveCategoriesSelection(categoryIds),
    uploadProfilePhoto: (file) => onboardingService.uploadProfilePhoto(file),
    deleteProfilePhoto: () => onboardingService.deleteProfilePhoto(),
    requestPhoneOtp: (phone) => onboardingService.requestPhoneOtp(phone),
    verifyPhoneOtp: (payload) => onboardingService.verifyPhoneOtp(payload),
    getVerification: (signal) => onboardingService.getProviderVerification(signal),
    getAvailability: (signal) => onboardingService.getAvailability(signal),
    saveAvailability: (payload) => onboardingService.saveAvailability(payload),

    listBookings(options = {}, signal) {
      return httpClient.get<PageResponse<ProviderBookingResponse>>('/providers/me/bookings', {
        auth: 'bearer',
        query: {
          page: options.page ?? 0,
          size: options.size ?? 20,
          status: options.status,
        },
        signal,
      });
    },

    listInvitations(options = {}, signal) {
      return httpClient.get<PageResponse<ProviderInvitationResponse>>(
        '/providers/me/invitations',
        {
          auth: 'bearer',
          query: {
            page: options.page ?? 0,
            size: options.size ?? 20,
          },
          signal,
        },
      );
    },

    getInvitation(invitationId, signal) {
      return httpClient.get<ProviderInvitationResponse>(
        `/providers/me/invitations/${encodeURIComponent(invitationId)}`,
        {
          auth: 'bearer',
          signal,
        },
      );
    },

    acceptInvitation(invitationId) {
      return httpClient.post<InvitationStateResponse>(
        `/providers/me/invitations/${encodeURIComponent(invitationId)}/accept`,
        undefined,
        { auth: 'bearer' },
      );
    },

    declineInvitation(invitationId) {
      return httpClient.post<InvitationStateResponse>(
        `/providers/me/invitations/${encodeURIComponent(invitationId)}/decline`,
        undefined,
        { auth: 'bearer' },
      );
    },

    listOpenJobs(options = {}, signal) {
      return httpClient.get<PageResponse<ProviderJobResponse>>('/providers/me/jobs', {
        auth: 'bearer',
        query: {
          page: options.page ?? 0,
          size: options.size ?? 20,
        },
        signal,
      });
    },

    getOpenJob(requestId, signal) {
      return httpClient.get<ProviderJobResponse>(
        `/providers/me/jobs/${encodeURIComponent(requestId)}`,
        {
          auth: 'bearer',
          signal,
        },
      );
    },

    submitProposal(requestId, payload) {
      const body: SubmitProposalRequest = {
        proposedPrice: payload.proposedPrice,
        expectedTimeline: payload.expectedTimeline.trim(),
        providerMessage: payload.providerMessage.trim(),
        conditions:
          payload.conditions && payload.conditions.trim().length > 0
            ? payload.conditions.trim()
            : null,
      };
      return httpClient.post<ProposalResponse>(
        `/providers/me/requests/${encodeURIComponent(requestId)}/proposals`,
        body,
        { auth: 'bearer' },
      );
    },

    withdrawProposal(proposalId) {
      return httpClient.post<ProposalResponse>(
        `/providers/me/proposals/${encodeURIComponent(proposalId)}/withdraw`,
        undefined,
        { auth: 'bearer' },
      );
    },

    openConversation(payload) {
      return httpClient.post<ConversationResponse>('/me/conversations', payload, {
        auth: 'bearer',
      });
    },
  };
}
