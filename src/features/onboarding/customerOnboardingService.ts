import type { HttpClient } from '@/api/httpClient';
import { isApiError } from '@/api/problemDetail';
import type {
  ContactVerificationResponse,
  CustomerOnboardingStatusResponse,
  CustomerProfileRequest,
  CustomerProfileResponse,
  DistrictResponse,
  PhoneOtpRequestedResponse,
  ProfilePhotoResponse,
  RequestPhoneOtpRequest,
  VerificationResponse,
  VerificationSubmissionRequest,
  VerifyPhoneOtpRequest,
} from '@/api/types';

export interface VerificationEvidenceUploadItem {
  file: File;
  identifier: string;
  type: string;
}

export interface CustomerOnboardingService {
  getOnboardingStatus(signal?: AbortSignal): Promise<CustomerOnboardingStatusResponse>;
  getDistricts(signal?: AbortSignal): Promise<DistrictResponse[]>;
  getProfile(signal?: AbortSignal): Promise<CustomerProfileResponse | null>;
  saveProfile(payload: CustomerProfileRequest): Promise<CustomerProfileResponse>;
  uploadProfilePhoto(file: File): Promise<ProfilePhotoResponse>;
  deleteProfilePhoto(): Promise<void>;
  requestPhoneOtp(phone: string): Promise<PhoneOtpRequestedResponse>;
  verifyPhoneOtp(payload: VerifyPhoneOtpRequest): Promise<ContactVerificationResponse>;
  getVerification(signal?: AbortSignal): Promise<VerificationResponse>;
  submitVerification(items: VerificationEvidenceUploadItem[]): Promise<VerificationResponse>;
}

/**
 * Domain service for Customer Profile Setup, Protected Photo upload, Phone OTP
 * verification, and Marketplace Verification evidence submissions.
 */
export function createCustomerOnboardingService(
  httpClient: HttpClient,
): CustomerOnboardingService {
  return {
    getOnboardingStatus(signal) {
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

    async getProfile(signal) {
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

    saveProfile(payload) {
      const normalizedPhone =
        payload.phone && payload.phone.trim().length > 0 ? payload.phone.trim() : null;
      const body: CustomerProfileRequest = {
        email: payload.email.trim(),
        fullName: payload.fullName.trim(),
        phone: normalizedPhone,
        preferredLanguage: payload.preferredLanguage,
        serviceAreaId: payload.serviceAreaId,
      };
      return httpClient.put<CustomerProfileResponse>('/customers/me/profile', body, {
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

    getVerification(signal) {
      return httpClient.get<VerificationResponse>('/customers/me/verification', {
        auth: 'bearer',
        signal,
      });
    },

    submitVerification(items) {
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
        '/customers/me/verification/submissions',
        formData,
        { auth: 'bearer' },
      );
    },
  };
}
