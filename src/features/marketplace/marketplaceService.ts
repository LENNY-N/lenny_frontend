import type { HttpClient, QueryParamValue } from '@/api/httpClient';
import type {
  CategoryResponse,
  DistrictResponse,
  HealthResponse,
  PageResponse,
  PublicProviderResponse,
  PublicProviderReviewResponse,
} from '@/api/types';

export type ProviderSortOption =
  | 'updatedAt,desc'
  | 'updatedAt,asc'
  | 'experience,desc'
  | 'experience,asc'
  | 'rating,desc'
  | 'rating,asc';

export interface ProviderSearchParams {
  categoryId?: string;
  serviceArea?: string;
  available?: boolean;
  minExperience?: number;
  requestedDate?: string;
  startTime?: string;
  endTime?: string;
  pricingText?: string;
  minRating?: number;
  sort?: string;
  page?: number;
  size?: number;
}

export interface MarketplaceService {
  getHealth(signal?: AbortSignal): Promise<HealthResponse>;
  getCategories(signal?: AbortSignal): Promise<CategoryResponse[]>;
  getCategory(categoryId: string, signal?: AbortSignal): Promise<CategoryResponse>;
  getDistricts(signal?: AbortSignal): Promise<DistrictResponse[]>;
  searchProviders(
    params?: ProviderSearchParams,
    signal?: AbortSignal,
  ): Promise<PageResponse<PublicProviderResponse>>;
  compareProviders(ids: string[], signal?: AbortSignal): Promise<PublicProviderResponse[]>;
  getPublicProvider(providerId: string, signal?: AbortSignal): Promise<PublicProviderResponse>;
  getProviderReviews(
    providerId: string,
    page?: number,
    size?: number,
    signal?: AbortSignal,
  ): Promise<PageResponse<PublicProviderReviewResponse>>;
}

/**
 * Public marketplace discovery service targeting `/api/v1` public endpoints
 * (`auth: 'none'`). Never sends Bearer headers for public discovery or photo endpoints.
 */
export function createMarketplaceService(httpClient: HttpClient): MarketplaceService {
  return {
    getHealth(signal) {
      return httpClient.get<HealthResponse>('/health', { auth: 'none', signal });
    },

    getCategories(signal) {
      return httpClient.get<CategoryResponse[]>('/categories', { auth: 'none', signal });
    },

    getCategory(categoryId, signal) {
      return httpClient.get<CategoryResponse>(`/categories/${encodeURIComponent(categoryId)}`, {
        auth: 'none',
        signal,
      });
    },

    getDistricts(signal) {
      return httpClient.get<DistrictResponse[]>('/districts', { auth: 'none', signal });
    },

    searchProviders(params = {}, signal) {
      const query: Record<string, QueryParamValue> = {
        categoryId: params.categoryId,
        serviceArea: params.serviceArea,
        available: params.available === true ? true : undefined,
        minExperience: params.minExperience,
        requestedDate: params.requestedDate,
        startTime: params.startTime,
        endTime: params.endTime,
        pricingText: params.pricingText,
        minRating: params.minRating,
        sort: params.sort,
        page: params.page ?? 0,
        size: params.size ?? 20,
      };
      return httpClient.get<PageResponse<PublicProviderResponse>>('/providers', {
        auth: 'none',
        query,
        signal,
      });
    },

    compareProviders(ids, signal) {
      return httpClient.get<PublicProviderResponse[]>('/providers/compare', {
        auth: 'none',
        query: { ids },
        signal,
      });
    },

    getPublicProvider(providerId, signal) {
      return httpClient.get<PublicProviderResponse>(
        `/providers/${encodeURIComponent(providerId)}`,
        { auth: 'none', signal },
      );
    },

    getProviderReviews(providerId, page = 0, size = 20, signal) {
      return httpClient.get<PageResponse<PublicProviderReviewResponse>>(
        `/providers/${encodeURIComponent(providerId)}/reviews`,
        {
          auth: 'none',
          query: { page, size },
          signal,
        },
      );
    },
  };
}
