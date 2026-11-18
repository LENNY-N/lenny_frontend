/**
 * Marketplace discovery feature module contracts (bilingual EN/AM categories,
 * approved provider search/sort/filter, side-by-side 2-5 comparison, public reviews).
 */
export type {
  CategoryResponse,
  PageResponse,
  PublicProviderResponse,
  PublicProviderReviewResponse,
} from '@/api/types';

export { ProviderAvatar, type ProviderAvatarProps } from './components/ProviderAvatar';
export {
  createMarketplaceService,
  type MarketplaceService,
  type ProviderSearchParams,
  type ProviderSortOption,
} from './marketplaceService';
export { ProviderComparePage } from './ProviderComparePage';
export { ProviderDirectoryPage } from './ProviderDirectoryPage';
export { ProviderPublicProfilePage } from './ProviderPublicProfilePage';
export { PublicHomepagePage } from './PublicHomepagePage';
export * from './utils';
