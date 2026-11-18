import type { HttpClient } from '@/api/httpClient';
import { isApiError } from '@/api/problemDetail';
import type {
  CategoryResponse,
  ContactVerificationResponse,
  CustomerOnboardingStatusResponse,
  DistrictResponse,
  PhoneOtpRequestedResponse,
  ProfilePhotoResponse,
  ProviderAvailabilityRequest,
  ProviderAvailabilityResponse,
  ProviderCategoriesRequest,
  ProviderOnboardingStatusResponse,
  ProviderProfileRequest,
  ProviderProfileResponse,
  RequestPhoneOtpRequest,
  VerificationResponse,
  VerificationSubmissionRequest,
  VerifyPhoneOtpRequest,
} from '@/api/types';
import type { VerificationEvidenceUploadItem } from './customerOnboardingService';

export interface ProviderOnboardingService {
  getProviderOnboardingStatus(signal?: AbortSignal): Promise<ProviderOnboardingStatusResponse>;
  getCustomerOnboardingStatus(signal?: AbortSignal): Promise<CustomerOnboardingStatusResponse>;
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
  getProviderVerification(signal?: AbortSignal): Promise<VerificationResponse>;
  getCustomerVerification(signal?: AbortSignal): Promise<VerificationResponse>;
  submitProviderVerification(items: VerificationEvidenceUploadItem[]): Promise<VerificationResponse>;
  getAvailability(signal?: AbortSignal): Promise<ProviderAvailabilityResponse>;
  saveAvailability(payload: ProviderAvailabilityRequest): Promise<ProviderAvailabilityResponse>;
}

/**
 * Domain service for Slice 4 Provider Onboarding & Setup (Steps 1–4) and
 * shared Step 4 Completion / Verification status retrieval.
 */
export function createProviderOnboardingService(
  httpClient: HttpClient,
): ProviderOnboardingService {
  return {
    getProviderOnboardingStatus(signal) {
      return httpClient.get<ProviderOnboardingStatusResponse>('/providers/me/onboarding', {
        auth: 'bearer',
        signal,
      });
    },

    getCustomerOnboardingStatus(signal) {
      return httpClient.get<CustomerOnboardingStatusResponse>('/customers/me/onboarding', {
        auth: 'bearer',
        signal,
      });
    },

    getDistricts(signal) {
      return httpClient.get<DistrictResponse[]>('/districts', {
        auth: 'none',
        signal,
      });
    },

    getCategories(signal) {
      return httpClient.get<CategoryResponse[]>('/categories', {
        auth: 'none',
        signal,
      });
    },

    async getProfile(signal) {
      try {
        return await httpClient.get<ProviderProfileResponse>('/providers/me/profile', {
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

    saveProfile(payload) {
      const uniqueSkills = Array.from(
        new Set(payload.skills.map((s) => s.trim()).filter((s) => s.length > 0)),
      ).slice(0, 30);

      const normalizedPhone =
        payload.phone && payload.phone.trim().length > 0 ? payload.phone.trim() : null;
      const normalizedEmail =
        payload.email && payload.email.trim().length > 0 ? payload.email.trim() : null;
      const normalizedFullName =
        payload.fullName && payload.fullName.trim().length > 0 ? payload.fullName.trim() : null;
      const normalizedPortfolio =
        payload.portfolioSummary && payload.portfolioSummary.trim().length > 0
          ? payload.portfolioSummary.trim()
          : null;

      const body: ProviderProfileRequest = {
        email: normalizedEmail,
        phone: normalizedPhone,
        fullName: normalizedFullName,
        experienceYears: payload.experienceYears,
        pricingSummary: payload.pricingSummary.trim(),
        professionalDescription: payload.professionalDescription.trim(),
        portfolioSummary: normalizedPortfolio,
        serviceArea: payload.serviceArea.trim(),
        skills: uniqueSkills,
      };

      return httpClient.put<ProviderProfileResponse>('/providers/me/profile', body, {
        auth: 'bearer',
      });
    },

    async getCategoriesSelection(signal) {
      try {
        return await httpClient.get<CategoryResponse[]>('/providers/me/categories', {
          auth: 'bearer',
          signal,
        });
      } catch (error) {
        if (isApiError(error) && error.status === 404) {
          return [];
        }
        throw error;
      }
    },

    saveCategoriesSelection(categoryIds) {
      const uniqueIds = Array.from(new Set(categoryIds)).slice(0, 20);
      const body: ProviderCategoriesRequest = { categoryIds: uniqueIds };
      return httpClient.put<CategoryResponse[]>('/providers/me/categories', body, {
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
      return httpClient.delete<void>('/me/profile-photo', {
        auth: 'bearer',
      });
    },

    requestPhoneOtp(phone) {
      const payload: RequestPhoneOtpRequest = { phone: phone.trim() };
      return httpClient.post<PhoneOtpRequestedResponse>(
        '/me/contact-verification/phone/otp',
        payload,
        { auth: 'bearer' },
      );
    },

    verifyPhoneOtp(payload) {
      const body: VerifyPhoneOtpRequest = {
        challengeId: payload.challengeId,
        code: payload.code.trim(),
      };
      return httpClient.post<ContactVerificationResponse>(
        '/me/contact-verification/phone/otp/verify',
        body,
        { auth: 'bearer' },
      );
    },

    getProviderVerification(signal) {
      return httpClient.get<VerificationResponse>('/providers/me/verification', {
        auth: 'bearer',
        signal,
      });
    },

    getCustomerVerification(signal) {
      return httpClient.get<VerificationResponse>('/customers/me/verification', {
        auth: 'bearer',
        signal,
      });
    },

    submitProviderVerification(items) {
      const metadata: VerificationSubmissionRequest = {
        evidence: items.map((item) => ({
          identifier: item.identifier.trim(),
          type: item.type.trim(),
        })),
      };
      const formData = new FormData();
      formData.append(
        'metadata',
        new Blob([JSON.stringify(metadata)], { type: 'application/json' }),
      );
      for (const item of items) {
        formData.append('files', item.file);
      }
      return httpClient.post<VerificationResponse>(
        '/providers/me/verification/submissions',
        formData,
        { auth: 'bearer' },
      );
    },

    getAvailability(signal) {
      return httpClient.get<ProviderAvailabilityResponse>('/providers/me/availability', {
        auth: 'bearer',
        signal,
      });
    },

    saveAvailability(payload) {
      return httpClient.put<ProviderAvailabilityResponse>('/providers/me/availability', payload, {
        auth: 'bearer',
      });
    },
  };
}
