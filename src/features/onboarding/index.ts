/**
 * Onboarding feature module contracts, Customer Onboarding pages, and Slice 4 Provider Onboarding pages.
 */
export {
  CustomerOnboardingPage,
  type CustomerOnboardingPageProps,
  type CustomerOnboardingStep,
} from './CustomerOnboardingPage';
export {
  createCustomerOnboardingService,
  type CustomerOnboardingService,
  type VerificationEvidenceUploadItem,
} from './customerOnboardingService';
export {
  createProviderOnboardingService,
  type ProviderOnboardingService,
} from './providerOnboardingService';
export { ProviderProfileSetupPage } from './ProviderProfileSetupPage';
export { ProviderVerificationSetupPage } from './ProviderVerificationSetupPage';
export { ProviderAvailabilitySetupPage } from './ProviderAvailabilitySetupPage';
export { SetupCompletePendingPage } from './SetupCompletePendingPage';
export type {
  CustomerOnboardingStatusResponse,
  CustomerProfileRequest,
  CustomerProfileResponse,
  DistrictResponse,
  PhoneOtpRequestedResponse,
  ProviderAvailabilityRequest,
  ProviderAvailabilityResponse,
  ProviderOnboardingStatusResponse,
  ProviderProfileRequest,
  ProviderProfileResponse,
  VerificationResponse,
  VerificationSubmissionRequest,
} from '@/api/types';
