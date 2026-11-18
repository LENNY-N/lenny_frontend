import type { HttpClient } from '@/api/httpClient';
import { isApiError } from '@/api/problemDetail';
import type {
  CategoryResponse,
  CategorySuggestionRequest,
  CategorySuggestionResponse,
  CreateServiceRequestRequest,
  CustomerOnboardingStatusResponse,
  CustomerProfileResponse,
  CustomerServiceRequestResponse,
  DistrictResponse,
  PageResponse,
  PostingFeePaymentResponse,
  PostingFeeStatusResponse,
  PublicProviderResponse,
  RequestAttachmentResponse,
  UpdateServiceRequestRequest,
} from '@/api/types';

export interface CustomerRequestsService {
  getOnboarding(signal?: AbortSignal): Promise<CustomerOnboardingStatusResponse>;
  getProfileOrNull(signal?: AbortSignal): Promise<CustomerProfileResponse | null>;
  getPublicProvider(providerId: string, signal?: AbortSignal): Promise<PublicProviderResponse>;
  getCategories(signal?: AbortSignal): Promise<CategoryResponse[]>;
  getDistricts(signal?: AbortSignal): Promise<DistrictResponse[]>;
  suggestCategory(description: string, signal?: AbortSignal): Promise<CategorySuggestionResponse>;
  createRequest(payload: CreateServiceRequestRequest): Promise<CustomerServiceRequestResponse>;
  updateRequest(
    requestId: string,
    payload: UpdateServiceRequestRequest,
  ): Promise<CustomerServiceRequestResponse>;
  getRequest(requestId: string, signal?: AbortSignal): Promise<CustomerServiceRequestResponse>;
  listRequests(
    page?: number,
    size?: number,
    signal?: AbortSignal,
  ): Promise<PageResponse<CustomerServiceRequestResponse>>;
  cancelRequest(requestId: string): Promise<CustomerServiceRequestResponse>;
  uploadAttachment(requestId: string, file: File): Promise<RequestAttachmentResponse>;
  requestPublication(requestId: string): Promise<CustomerServiceRequestResponse>;
  getPostingFeeStatus(
    requestId: string,
    signal?: AbortSignal,
  ): Promise<PostingFeeStatusResponse>;
  initiatePostingFeePayment(requestId: string): Promise<PostingFeePaymentResponse>;
}

/**
 * Domain service for Customer Service Requests, Advisory AI Category Suggestion,
 * Protected Request Attachments, and Posting Fee initiation/status polling.
 */
export function createCustomerRequestsService(httpClient: HttpClient): CustomerRequestsService {
  return {
    getOnboarding(signal) {
      return httpClient.get<CustomerOnboardingStatusResponse>('/customers/me/onboarding', {
        auth: 'bearer',
        signal,
      });
    },

    async getProfileOrNull(signal) {
      try {
        return await httpClient.get<CustomerProfileResponse>('/customers/me/profile', {
          auth: 'bearer',
          signal,
        });
      } catch (error) {
        if (isApiError(error) && error.status === 404) {
          return null;
        }
        throw error;
      }
    },

    getPublicProvider(providerId, signal) {
      return httpClient.get<PublicProviderResponse>(
        `/providers/${encodeURIComponent(providerId)}`,
        {
          auth: 'none',
          signal,
        },
      );
    },

    getCategories(signal) {
      return httpClient.get<CategoryResponse[]>('/categories', {
        auth: 'none',
        signal,
      });
    },

    getDistricts(signal) {
      return httpClient.get<DistrictResponse[]>('/districts', {
        auth: 'none',
        signal,
      });
    },

    suggestCategory(description, signal) {
      const payload: CategorySuggestionRequest = { description };
      return httpClient.post<CategorySuggestionResponse>(
        '/customers/me/category-suggestions',
        payload,
        { auth: 'bearer', signal },
      );
    },

    createRequest(payload) {
      // Strictly omit providerId on JOB_POSTING and never forward non-OpenAPI keys.
      const cleanBody: CreateServiceRequestRequest = {
        type: payload.type,
        categoryId: payload.categoryId,
        description: payload.description,
        generalArea: payload.generalArea,
        exactLocation: payload.exactLocation,
        preferredDate: payload.preferredDate,
        preferredStartTime: payload.preferredStartTime ?? null,
        preferredEndTime: payload.preferredEndTime ?? null,
        budgetMin: payload.budgetMin ?? null,
        budgetMax: payload.budgetMax ?? null,
        urgency: payload.urgency ?? 'NORMAL',
        specialInstructions: payload.specialInstructions ?? null,
      };
      if (payload.type === 'DIRECT_INVITATION' && payload.providerId) {
        cleanBody.providerId = payload.providerId;
      }

      return httpClient.post<CustomerServiceRequestResponse>('/customers/me/requests', cleanBody, {
        auth: 'bearer',
      });
    },

    updateRequest(requestId, payload) {
      // UpdateServiceRequestRequest intentionally omits type, categoryId, and providerId.
      const cleanPatch: UpdateServiceRequestRequest = {
        description: payload.description ?? null,
        generalArea: payload.generalArea ?? null,
        exactLocation: payload.exactLocation ?? null,
        preferredDate: payload.preferredDate ?? null,
        preferredStartTime: payload.preferredStartTime ?? null,
        preferredEndTime: payload.preferredEndTime ?? null,
        budgetMin: payload.budgetMin ?? null,
        budgetMax: payload.budgetMax ?? null,
        urgency: payload.urgency ?? null,
        specialInstructions: payload.specialInstructions ?? null,
      };

      return httpClient.patch<CustomerServiceRequestResponse>(
        `/customers/me/requests/${encodeURIComponent(requestId)}`,
        cleanPatch,
        { auth: 'bearer' },
      );
    },

    getRequest(requestId, signal) {
      return httpClient.get<CustomerServiceRequestResponse>(
        `/customers/me/requests/${encodeURIComponent(requestId)}`,
        { auth: 'bearer', signal },
      );
    },

    listRequests(page = 0, size = 20, signal) {
      return httpClient.get<PageResponse<CustomerServiceRequestResponse>>(
        '/customers/me/requests',
        {
          auth: 'bearer',
          query: { page, size },
          signal,
        },
      );
    },

    cancelRequest(requestId) {
      return httpClient.post<CustomerServiceRequestResponse>(
        `/customers/me/requests/${encodeURIComponent(requestId)}/cancel`,
        undefined,
        { auth: 'bearer' },
      );
    },

    uploadAttachment(requestId, file) {
      const formData = new FormData();
      formData.append('file', file);
      return httpClient.post<RequestAttachmentResponse>(
        `/customers/me/requests/${encodeURIComponent(requestId)}/attachments`,
        formData,
        { auth: 'bearer' },
      );
    },

    requestPublication(requestId) {
      return httpClient.post<CustomerServiceRequestResponse>(
        `/customers/me/requests/${encodeURIComponent(requestId)}/request-publication`,
        undefined,
        { auth: 'bearer' },
      );
    },

    getPostingFeeStatus(requestId, signal) {
      return httpClient.get<PostingFeeStatusResponse>(
        `/customers/me/requests/${encodeURIComponent(requestId)}/posting-fee`,
        { auth: 'bearer', signal },
      );
    },

    initiatePostingFeePayment(requestId) {
      return httpClient.post<PostingFeePaymentResponse>(
        `/customers/me/requests/${encodeURIComponent(requestId)}/posting-fee/payments`,
        undefined,
        { auth: 'bearer' },
      );
    },
  };
}
