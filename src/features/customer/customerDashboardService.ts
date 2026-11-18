import type { HttpClient } from '@/api/httpClient';
import { isApiError } from '@/api/problemDetail';
import type {
  CategoryResponse,
  CustomerBookingResponse,
  CustomerOnboardingStatusResponse,
  CustomerProfileResponse,
  CustomerServiceRequestResponse,
  NotificationResponse,
  PageResponse,
} from '@/api/types';

export interface CustomerDashboardService {
  getOnboarding(signal?: AbortSignal): Promise<CustomerOnboardingStatusResponse>;
  getProfileOrNull(signal?: AbortSignal): Promise<CustomerProfileResponse | null>;
  getRecentRequests(signal?: AbortSignal): Promise<PageResponse<CustomerServiceRequestResponse>>;
  getRecentBookings(signal?: AbortSignal): Promise<PageResponse<CustomerBookingResponse>>;
  getCategories(signal?: AbortSignal): Promise<CategoryResponse[]>;
  getRecentNotifications(signal?: AbortSignal): Promise<PageResponse<NotificationResponse>>;
}

/**
 * Domain service powering Customer Home Dashboard (`/customer`).
 * Treats `404` on `/customers/me/profile` cleanly as an uncreated profile
 * and relies exclusively on `/customers/me/onboarding` for readiness state.
 */
export function createCustomerDashboardService(httpClient: HttpClient): CustomerDashboardService {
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

    getRecentRequests(signal) {
      return httpClient.get<PageResponse<CustomerServiceRequestResponse>>(
        '/customers/me/requests',
        {
          auth: 'bearer',
          query: { page: 0, size: 6 },
          signal,
        },
      );
    },

    getRecentBookings(signal) {
      return httpClient.get<PageResponse<CustomerBookingResponse>>('/customers/me/bookings', {
        auth: 'bearer',
        query: { page: 0, size: 6 },
        signal,
      });
    },

    getCategories(signal) {
      return httpClient.get<CategoryResponse[]>('/categories', {
        auth: 'none',
        signal,
      });
    },

    getRecentNotifications(signal) {
      return httpClient.get<PageResponse<NotificationResponse>>('/me/notifications', {
        auth: 'bearer',
        query: { page: 0, size: 5 },
        signal,
      });
    },
  };
}
