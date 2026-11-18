import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type {
  CategoryResponse,
  DistrictResponse,
  PageResponse,
  PublicProviderResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  Button,
  EmptyState,
  getButtonClassName,
  Input,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { ProviderAvatar } from './components/ProviderAvatar';
import { createMarketplaceService, type ProviderSearchParams } from './marketplaceService';
import {
  formatPricingSummaryDisplay,
  getLocalizedCategoryName,
  getProviderShortCode,
  getProviderTradeHeadline,
  isUnratedProvider,
} from './utils';
import styles from './ProviderDirectory.module.css';

interface DraftFilters {
  categoryId: string;
  serviceArea: string;
  available: boolean;
  minExperience: string;
  minRating: string;
  requestedDate: string;
  startTime: string;
  endTime: string;
  pricingText: string;
  sort: string;
}

function readFiltersFromSearchParams(params: URLSearchParams): DraftFilters {
  return {
    categoryId: params.get('categoryId') ?? '',
    serviceArea: params.get('serviceArea') ?? '',
    available: params.get('available') === 'true',
    minExperience: params.get('minExperience') ?? '',
    minRating: params.get('minRating') ?? '',
    requestedDate: params.get('requestedDate') ?? '',
    startTime: params.get('startTime') ?? '',
    endTime: params.get('endTime') ?? '',
    pricingText: params.get('pricingText') ?? '',
    sort: params.get('sort') ?? 'updatedAt,desc',
  };
}

function buildSearchParams(filters: DraftFilters, page: number): URLSearchParams {
  const next = new URLSearchParams();
  if (filters.categoryId) next.set('categoryId', filters.categoryId);
  if (filters.serviceArea) next.set('serviceArea', filters.serviceArea);
  if (filters.available) next.set('available', 'true');
  if (filters.minExperience !== '') next.set('minExperience', filters.minExperience);
  if (filters.minRating !== '') next.set('minRating', filters.minRating);
  if (filters.requestedDate) next.set('requestedDate', filters.requestedDate);
  if (filters.startTime) next.set('startTime', filters.startTime);
  if (filters.endTime) next.set('endTime', filters.endTime);
  if (filters.pricingText.trim()) next.set('pricingText', filters.pricingText.trim());
  if (filters.sort && filters.sort !== 'updatedAt,desc') next.set('sort', filters.sort);
  if (page > 0) next.set('page', String(page));
  return next;
}

function findCategoryLabel(
  categories: CategoryResponse[],
  categoryId: string,
  language: 'EN' | 'AM',
): string | null {
  for (const cat of categories) {
    if (cat.id === categoryId) return getLocalizedCategoryName(cat, language);
    for (const sub of cat.subcategories) {
      if (sub.id === categoryId) return getLocalizedCategoryName(sub, language);
    }
  }
  return null;
}

/**
 * Approved Provider Directory, Search & Compare Tray (`/providers`) matching Figma `2130:831`.
 */
export function ProviderDirectoryPage() {
  const { language } = useLanguage();
  const { httpClient } = useAuthSession();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const marketplace = useMemo(() => createMarketplaceService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const currentPage = Math.max(0, Number.parseInt(searchParams.get('page') ?? '0', 10) || 0);
  const committedFilters = useMemo(
    () => readFiltersFromSearchParams(searchParams),
    [searchParams],
  );

  const [draft, setDraft] = useState<DraftFilters>(committedFilters);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [districts, setDistricts] = useState<DistrictResponse[]>([]);
  const [results, setResults] = useState<PageResponse<PublicProviderResponse> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState<unknown>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    setDraft(readFiltersFromSearchParams(searchParams));
  }, [searchParams]);

  // Load categories & Addis Ababa districts once
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      marketplace.getCategories(controller.signal).catch(() => []),
      marketplace.getDistricts(controller.signal).catch(() => []),
    ]).then(([cats, dists]) => {
      if (!controller.signal.aborted) {
        setCategories(cats.filter((c) => c.active));
        setDistricts(dists);
      }
    });
    return () => controller.abort();
  }, [marketplace]);

  const fetchProviders = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setApiError(null);
      try {
        const query: ProviderSearchParams = {
          categoryId: committedFilters.categoryId || undefined,
          serviceArea: committedFilters.serviceArea || undefined,
          available: committedFilters.available ? true : undefined,
          minExperience:
            committedFilters.minExperience !== ''
              ? Number(committedFilters.minExperience)
              : undefined,
          minRating:
            committedFilters.minRating !== '' ? Number(committedFilters.minRating) : undefined,
          requestedDate: committedFilters.requestedDate || undefined,
          startTime: committedFilters.startTime || undefined,
          endTime: committedFilters.endTime || undefined,
          pricingText: committedFilters.pricingText.trim() || undefined,
          sort: committedFilters.sort || 'updatedAt,desc',
          page: currentPage,
          size: 20,
        };
        const pageData = await marketplace.searchProviders(query, signal);
        if (!signal?.aborted) {
          setResults(pageData);
          setIsLoading(false);
        }
      } catch (err) {
        if (signal?.aborted) return;
        setApiError(err);
        setIsLoading(false);
      }
    },
    [committedFilters, currentPage, marketplace],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchProviders(controller.signal);
    return () => controller.abort();
  }, [fetchProviders]);

  const validateAndCommit = (nextFilters: DraftFilters, page = 0) => {
    setValidationError(null);

    if (nextFilters.minExperience !== '') {
      const exp = Number(nextFilters.minExperience);
      if (!Number.isFinite(exp) || exp < 0 || exp > 80) {
        setValidationError('Minimum experience must be between 0 and 80 years.');
        return;
      }
    }

    const hasStart = nextFilters.startTime.trim().length > 0;
    const hasEnd = nextFilters.endTime.trim().length > 0;
    if (hasStart !== hasEnd) {
      setValidationError('Provide both Start Time and End Time to filter by a time window.');
      return;
    }
    if (hasStart && hasEnd) {
      if (!nextFilters.requestedDate) {
        setValidationError('Select a Preferred Service Date when filtering by a time window.');
        return;
      }
      if (nextFilters.startTime >= nextFilters.endTime) {
        setValidationError('Start Time must be earlier than End Time.');
        return;
      }
    }

    setSearchParams(buildSearchParams(nextFilters, page));
    setMobileFiltersOpen(false);
  };

  const handleApplySubmit = (event?: FormEvent) => {
    event?.preventDefault();
    validateAndCommit(draft, 0);
  };

  const handleClearFilters = () => {
    const empty: DraftFilters = {
      categoryId: '',
      serviceArea: '',
      available: false,
      minExperience: '',
      minRating: '',
      requestedDate: '',
      startTime: '',
      endTime: '',
      pricingText: '',
      sort: 'updatedAt,desc',
    };
    setDraft(empty);
    setValidationError(null);
    setSearchParams(new URLSearchParams());
  };

  const toggleCompareProvider = (providerId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(providerId)) {
        return prev.filter((id) => id !== providerId);
      }
      if (prev.length >= 5) {
        return prev;
      }
      return [...prev, providerId];
    });
  };

  const handleOpenCompare = () => {
    if (selectedIds.length < 2 || selectedIds.length > 5) return;
    const params = new URLSearchParams();
    for (const id of selectedIds) {
      params.append('ids', id);
    }
    navigate(`/providers/compare?${params.toString()}`);
  };

  const activeCategoryName = committedFilters.categoryId
    ? findCategoryLabel(categories, committedFilters.categoryId, language)
    : null;

  const hasActiveFilters = Boolean(
    committedFilters.categoryId ||
      committedFilters.serviceArea ||
      committedFilters.available ||
      committedFilters.minExperience !== '' ||
      committedFilters.minRating !== '' ||
      committedFilters.requestedDate ||
      committedFilters.pricingText.trim(),
  );

  const selectedParentId = useMemo(() => {
    if (!draft.categoryId) return '';
    for (const cat of categories) {
      if (cat.id === draft.categoryId) return cat.id;
      if (cat.subcategories.some((sub) => sub.id === draft.categoryId)) return cat.id;
    }
    return '';
  }, [categories, draft.categoryId]);

  const providers = results?.items ?? [];

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        {/* Page Header & Trust Pills (Figma 2130:834) */}
        <div className={styles.pageHeader}>
          <div>
            <nav className={styles.breadcrumb} aria-label="Breadcrumb">
              <Link to="/" className={styles.breadcrumbLink}>
                {isAm ? 'መነሻ' : 'Marketplace'}
              </Link>
              <span aria-hidden="true">›</span>
              <span className={styles.breadcrumbCurrent}>
                {isAm ? 'አገልግሎት ሰጪዎች' : 'Service Providers'}
              </span>
            </nav>
            <h1 className={styles.pageTitle}>
              {isAm ? 'ባለሙያዎችን ያግኙ' : 'Find Service Providers'}
            </h1>
            <p className={styles.pageSubtitle}>
              {isAm
                ? 'በአዲስ አበባ በመድረኩ የተገመገሙ ባለሙያዎችን ያስሱ እና ይጋብዙ።'
                : 'Browse platform-approved trade professionals across Addis Ababa and send a direct invitation.'}
            </p>
          </div>

          <div className={styles.kpiPills}>
            <span className={styles.kpiPill}>
              {isAm ? 'የተገመገሙ ሰነዶች' : 'Platform Reviewed Profiles'}
            </span>
            <span className={styles.kpiPill}>
              {isAm ? '11 የአዲስ አበባ ክፍለ ከተሞች' : '11 Addis Ababa Sub-Cities'}
            </span>
          </div>
        </div>

        {/* Prominent Top Search Bar Surface (Figma 2130:858) */}
        <form onSubmit={handleApplySubmit} className={styles.searchSurface}>
          <div className={styles.searchGrid}>
            <div className={styles.searchActionCell}>
              <Button type="submit" variant="primary" size="md" fullWidth>
                {isAm ? 'ዳይሬክተሪ ፈልግ' : 'Search Directory'}
              </Button>
            </div>

            <div className={styles.searchInputCell}>
              <label htmlFor="directory-pricing-keywords" className="lenny-sr-only">
                Pricing &amp; Summary Keywords
              </label>
              <input
                id="directory-pricing-keywords"
                type="search"
                className={styles.searchControl}
                placeholder={
                  isAm
                    ? 'የዋጋ ወይም የአገልግሎት ቃላትን ይፈልጉ...'
                    : 'Search pricing/summary keywords (e.g. callout, inspection)'
                }
                value={draft.pricingText}
                onChange={(e) => setDraft((prev) => ({ ...prev, pricingText: e.target.value }))}
              />
            </div>

            <div className={styles.searchDistrictCell}>
              <label htmlFor="directory-district-select" className="lenny-sr-only">
                Addis Ababa Sub-City (Service Area)
              </label>
              <select
                id="directory-district-select"
                className={styles.searchControl}
                value={draft.serviceArea}
                onChange={(e) => {
                  const next = { ...draft, serviceArea: e.target.value };
                  setDraft(next);
                }}
              >
                <option value="">
                  {isAm ? 'አዲስ አበባ (ሁሉም ክፍለ ከተሞች)' : 'Addis Ababa (All Sub-cities)'}
                </option>
                {districts.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </form>

        {/* Active Filters Strip (Figma 2130:878) */}
        {hasActiveFilters ? (
          <div className={styles.activeStrip} aria-label="Active filters">
            <span className={styles.activeLabel}>{isAm ? 'የተመረጡ:' : 'APPLIED:'}</span>
            {activeCategoryName ? (
              <button
                type="button"
                className={styles.activeChip}
                onClick={() => {
                  const next = { ...committedFilters, categoryId: '' };
                  setDraft(next);
                  validateAndCommit(next, 0);
                }}
              >
                <span>{activeCategoryName}</span>
                <span aria-hidden="true">×</span>
              </button>
            ) : null}
            {committedFilters.serviceArea ? (
              <button
                type="button"
                className={styles.activeChip}
                onClick={() => {
                  const next = { ...committedFilters, serviceArea: '' };
                  setDraft(next);
                  validateAndCommit(next, 0);
                }}
              >
                <span>{committedFilters.serviceArea}</span>
                <span aria-hidden="true">×</span>
              </button>
            ) : null}
            {committedFilters.available ? (
              <button
                type="button"
                className={`${styles.activeChip} ${styles.activeChipSuccess}`.trim()}
                onClick={() => {
                  const next = { ...committedFilters, available: false };
                  setDraft(next);
                  validateAndCommit(next, 0);
                }}
              >
                <span>{isAm ? 'አሁን ዝግጁ' : 'Available Only'}</span>
                <span aria-hidden="true">×</span>
              </button>
            ) : null}
            {committedFilters.minRating ? (
              <button
                type="button"
                className={styles.activeChip}
                onClick={() => {
                  const next = { ...committedFilters, minRating: '' };
                  setDraft(next);
                  validateAndCommit(next, 0);
                }}
              >
                <span>★ {committedFilters.minRating}+</span>
                <span aria-hidden="true">×</span>
              </button>
            ) : null}
            <button type="button" className={styles.clearInlineBtn} onClick={handleClearFilters}>
              {isAm ? 'ንቁ ማጣሪያዎችን አጽዳ' : 'Reset active'}
            </button>
          </div>
        ) : null}

        {/* Mobile/Tablet Filter Drawer Toggle */}
        <div className={styles.mobileFilterToggleRow}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-expanded={mobileFiltersOpen}
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
          >
            {mobileFiltersOpen
              ? isAm
                ? 'ማጣሪያዎችን ደብቅ'
                : 'Hide Filters'
              : isAm
                ? 'ማጣሪያዎችን አሳይ'
                : 'Refine Filters'}
          </Button>
        </div>

        {/* Main Workspace: Left Sidebar (4 cols) + Right Grid (8 cols) */}
        <div className={styles.workspaceGrid}>
          <aside
            className={`${styles.sidebar} ${mobileFiltersOpen ? styles.sidebarOpen : ''}`.trim()}
            aria-label="Provider directory filters"
          >
            <div className={styles.filterCard}>
              <div className={styles.filterHeader}>
                <h2 className={styles.filterTitle}>{isAm ? 'ፍለጋን አጥራ' : 'Refine Search'}</h2>
                <button
                  type="button"
                  className={styles.resetLink}
                  onClick={handleClearFilters}
                >
                  {isAm ? 'ዳግም አስጀምር' : 'Reset'}
                </button>
              </div>

              {validationError ? (
                <div className={styles.validationBanner} role="alert">
                  {validationError}
                </div>
              ) : null}

              {/* Category & Subcategory Tree */}
              <div className={styles.filterSection}>
                <h3 className={styles.filterSubheading}>{isAm ? 'ዘርፍ' : 'Category'}</h3>
                <div className={styles.categoryList}>
                  <button
                    type="button"
                    className={`${styles.categoryBtn} ${
                      draft.categoryId === '' ? styles.categoryBtnActive : ''
                    }`.trim()}
                    onClick={() => setDraft((prev) => ({ ...prev, categoryId: '' }))}
                  >
                    {isAm ? 'ሁሉም ዘርፎች' : 'All Categories'}
                  </button>

                  {categories.map((cat) => {
                    const label = getLocalizedCategoryName(cat, language);
                    const isParentSelected = selectedParentId === cat.id;
                    return (
                      <div key={cat.id} className={styles.categoryGroup}>
                        <button
                          type="button"
                          className={`${styles.categoryBtn} ${
                            isParentSelected ? styles.categoryBtnActive : ''
                          }`.trim()}
                          onClick={() => setDraft((prev) => ({ ...prev, categoryId: cat.id }))}
                        >
                          {label}
                        </button>
                        {isParentSelected && cat.subcategories.length > 0 ? (
                          <div className={styles.subCategoryChips}>
                            {cat.subcategories.map((sub) => {
                              const subLabel = getLocalizedCategoryName(sub, language);
                              const isSubActive = draft.categoryId === sub.id;
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  className={`${styles.subChip} ${
                                    isSubActive ? styles.subChipActive : ''
                                  }`.trim()}
                                  onClick={() =>
                                    setDraft((prev) => ({ ...prev, categoryId: sub.id }))
                                  }
                                >
                                  {subLabel}
                                </button>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>

              <hr className={styles.hr} />

              {/* Availability Switch */}
              <div className={styles.filterSection}>
                <label className={styles.switchRow}>
                  <input
                    type="checkbox"
                    checked={draft.available}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, available: e.target.checked }))
                    }
                  />
                  <span>
                    <strong className={styles.switchTitle}>
                      {isAm ? 'አሁን ዝግጁ የሆኑ ብቻ' : 'Available Only'}
                    </strong>
                    <span className={styles.switchHint}>
                      {isAm
                        ? 'ሳምንታዊ መርሃግብር አመላካች (የተረጋገጠ ቦታ አይደለም)'
                        : 'Weekly schedule hint, not a guaranteed booking slot.'}
                    </span>
                  </span>
                </label>
              </div>

              <hr className={styles.hr} />

              {/* Minimum Experience (0-80) */}
              <div className={styles.filterSection}>
                <Input
                  type="number"
                  min={0}
                  max={80}
                  label={isAm ? 'ዝቅተኛ ልምድ (ዓመታት)' : 'Minimum Experience (Years)'}
                  placeholder="0 – 80"
                  value={draft.minExperience}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, minExperience: e.target.value }))
                  }
                />
              </div>

              <hr className={styles.hr} />

              {/* Minimum Rating (1-5) */}
              <div className={styles.filterSection}>
                <h3 className={styles.filterSubheading}>
                  {isAm ? 'ዝቅተኛ ደረጃ' : 'Minimum Rating'}
                </h3>
                <div className={styles.ratingPills}>
                  {[
                    { label: isAm ? 'ሁሉም' : 'Any', value: '' },
                    { label: '★ 4.0+', value: '4' },
                    { label: '★ 3.0+', value: '3' },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      className={`${styles.ratingPill} ${
                        draft.minRating === opt.value ? styles.ratingPillActive : ''
                      }`.trim()}
                      onClick={() => setDraft((prev) => ({ ...prev, minRating: opt.value }))}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <hr className={styles.hr} />

              {/* Preferred Date & Paired Time Window */}
              <div className={styles.filterSection}>
                <Input
                  type="date"
                  label={isAm ? 'ተመራጭ ቀን' : 'Preferred Service Date'}
                  value={draft.requestedDate}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, requestedDate: e.target.value }))
                  }
                />
                <div className={styles.timeRow}>
                  <Input
                    type="time"
                    label={isAm ? 'መጀመሪያ ሰዓት' : 'Start Time'}
                    value={draft.startTime}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, startTime: e.target.value }))
                    }
                  />
                  <Input
                    type="time"
                    label={isAm ? 'መጨረሻ ሰዓት' : 'End Time'}
                    value={draft.endTime}
                    onChange={(e) => setDraft((prev) => ({ ...prev, endTime: e.target.value }))}
                  />
                </div>
              </div>

              <div className={styles.filterActions}>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  fullWidth
                  onClick={() => handleApplySubmit()}
                >
                  {isAm ? 'ማጣሪያዎችን ተግብር' : 'Apply Filters'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  fullWidth
                  onClick={handleClearFilters}
                >
                  {isAm ? 'ሁሉንም አጽዳ' : 'Clear All'}
                </Button>
              </div>
            </div>

            {/* Privacy & Trust Explainer Card */}
            <div className={styles.trustExplainerCard}>
              <h3 className={styles.trustExplainerTitle}>
                {isAm ? 'የደህንነት እና ግላዊነት መመሪያ' : 'Platform Verification & Privacy'}
              </h3>
              <p className={styles.trustExplainerText}>
                {isAm
                  ? 'ማረጋገጫ የቀረቡ መረጃዎችን ግምገማ ብቻ ያሳያል። ትክክለኛ አድራሻ እና ስልክ ቁጥር የሚጋሩት ቀጠሮ ሲረጋገጥ ብቻ ነው።'
                  : 'Verification reflects platform review of submitted information only. Customer exact address and phone remain concealed until a booking is confirmed.'}
              </p>
            </div>
          </aside>

          {/* Right Results Grid */}
          <section className={styles.resultsArea} aria-label="Provider search results">
            <div className={styles.resultsBar}>
              <div className={styles.resultsSummary}>
                <h2 className={styles.resultsTitle}>
                  {isAm ? 'የተገኙ ባለሙያዎች' : 'Available Providers'}
                </h2>
                {results ? (
                  <span className={styles.resultsCountBadge}>
                    {results.totalItems}{' '}
                    {results.totalItems === 1 ? 'matching provider' : 'matching providers'}
                  </span>
                ) : null}
              </div>

              <div className={styles.sortBox}>
                <label htmlFor="directory-sort-select" className={styles.sortLabel}>
                  {isAm ? 'ቅደም ተከተል:' : 'Sort By:'}
                </label>
                <select
                  id="directory-sort-select"
                  className={styles.sortSelect}
                  value={draft.sort}
                  onChange={(e) => {
                    const nextSort = e.target.value;
                    const nextFilters = { ...draft, sort: nextSort };
                    setDraft(nextFilters);
                    validateAndCommit(nextFilters, 0);
                  }}
                >
                  <option value="updatedAt,desc">Recently Updated</option>
                  <option value="rating,desc">Highest Rated</option>
                  <option value="experience,desc">Most Experienced</option>
                  <option value="experience,asc">Least Experienced</option>
                  <option value="rating,asc">Lowest Rated</option>
                  <option value="updatedAt,asc">Oldest Updated</option>
                </select>
              </div>
            </div>

            {isLoading ? (
              <div
                className={styles.providerGrid}
                role="status"
                aria-label="Loading matching providers"
              >
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className={styles.skeletonCard}>
                    <div className={styles.skeletonTop}>
                      <Skeleton width="48px" height="48px" radius="full" />
                      <div className={styles.skeletonLines}>
                        <Skeleton width="65%" height="18px" radius="sm" />
                        <Skeleton width="45%" height="14px" radius="sm" />
                      </div>
                    </div>
                    <Skeleton width="100%" height="28px" radius="sm" />
                    <Skeleton width="80%" height="20px" radius="sm" />
                    <Skeleton width="100%" height="36px" radius="md" />
                  </div>
                ))}
              </div>
            ) : apiError ? (
              <ProblemAlert
                error={apiError}
                fallbackTitle="Failed to load provider directory"
                action={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      void fetchProviders();
                    }}
                  >
                    Retry
                  </Button>
                }
              />
            ) : providers.length === 0 ? (
              <EmptyState
                title={
                  isAm ? 'ምንም ተዛማጅ ባለሙያዎች አልተገኙም' : 'No matching approved providers found'
                }
                description={
                  isAm
                    ? 'የመረጧቸውን ማጣሪያዎች ያስተካክሉ ወይም ሁሉንም ባለሙያዎች ለማየት ማጣሪያዎችን ያጽዱ።'
                    : 'Try broadening your district, category, or experience filters to discover approved providers.'
                }
                action={
                  <Button variant="primary" size="sm" onClick={handleClearFilters}>
                    Clear Filters
                  </Button>
                }
              />
            ) : (
              <>
                <div className={styles.providerGrid}>
                  {providers.map((provider) => {
                    const headline = getProviderTradeHeadline(provider, language);
                    const shortCode = getProviderShortCode(provider.providerId);
                    const unrated = isUnratedProvider(provider);
                    const isSelected = selectedIds.includes(provider.providerId);
                    const compareDisabled = !isSelected && selectedIds.length >= 5;

                    return (
                      <article key={provider.providerId} className={styles.providerCard}>
                        <div className={styles.cardTopRow}>
                          <div className={styles.cardIdentity}>
                            <ProviderAvatar
                              provider={provider}
                              language={language}
                              size="md"
                              alt={`${headline} ${shortCode}`}
                            />
                            <div className={styles.cardTitleGroup}>
                              <h3 className={styles.cardTitle}>{headline}</h3>
                              <p className={styles.cardSubId}>{shortCode}</p>
                            </div>
                          </div>
                          {provider.verificationApproved ? (
                            <Badge tone="success">Platform Verified</Badge>
                          ) : null}
                        </div>

                        <div className={styles.cardMetaRow}>
                          <span>{provider.serviceArea}</span>
                          <span aria-hidden="true">•</span>
                          <span className="lenny-tabular-nums">
                            {provider.experienceYears} yrs experience
                          </span>
                        </div>

                        <div className={styles.ratingBanner}>
                          {unrated ? (
                            <Badge tone="neutral">Unrated / New</Badge>
                          ) : (
                            <span className={styles.ratingScore}>
                              <span className={styles.starGlyph} aria-hidden="true">
                                ★
                              </span>
                              <strong className="lenny-tabular-nums">
                                {provider.averageRating!.toFixed(1)}
                              </strong>
                              <span className={styles.ratingCount}>
                                ({provider.ratingCount}{' '}
                                {provider.ratingCount === 1 ? 'review' : 'reviews'})
                              </span>
                            </span>
                          )}

                          <span
                            className={`${styles.availabilityHint} ${
                              provider.available ? styles.hintAvailable : styles.hintUnavailable
                            }`.trim()}
                          >
                            <span className={styles.hintDot} aria-hidden="true" />
                            <span>
                              {provider.available ? 'Available (schedule hint)' : 'Schedule limited'}
                            </span>
                          </span>
                        </div>

                        {provider.skills.length > 0 ? (
                          <div className={styles.skillChips}>
                            {provider.skills.slice(0, 3).map((skill) => (
                              <span key={skill} className={styles.skillChip}>
                                {skill}
                              </span>
                            ))}
                            {provider.skills.length > 3 ? (
                              <span className={styles.skillChip}>
                                +{provider.skills.length - 3} more
                              </span>
                            ) : null}
                          </div>
                        ) : null}

                        <div className={styles.cardPricingBlock}>
                          <div className={styles.pricingHeader}>
                            <span className={styles.pricingLabel}>Indicative Rate:</span>
                            <span className={`${styles.pricingValue} lenny-tabular-nums`}>
                              {formatPricingSummaryDisplay(provider.pricingSummary)}
                            </span>
                          </div>
                          <p className={styles.pricingDisclaimer}>
                            Estimates set by professionals, not final binding quotes.
                          </p>
                        </div>

                        <div className={styles.cardFooter}>
                          <label className={styles.compareCheckboxLabel}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={compareDisabled}
                              aria-label={`Compare ${headline} ${shortCode}`}
                              onChange={() => toggleCompareProvider(provider.providerId)}
                            />
                            <span>Compare</span>
                          </label>

                          <div className={styles.cardButtons}>
                            <Link
                              to={`/providers/${provider.providerId}`}
                              className={getButtonClassName({
                                size: 'sm',
                                variant: 'secondary',
                                className: styles.secondaryActionLink,
                              })}
                            >
                              View Profile
                            </Link>
                            <Link
                              to={`/customer/requests/invite/${provider.providerId}`}
                              className={getButtonClassName({ size: 'sm', variant: 'primary' })}
                            >
                              Invite Provider
                            </Link>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Pagination driven by PageResponse (page, totalPages, hasNext) */}
                {results && (results.totalPages > 1 || currentPage > 0 || results.hasNext) ? (
                  <nav className={styles.pagination} aria-label="Provider pagination">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={currentPage <= 0}
                      onClick={() => validateAndCommit(committedFilters, Math.max(0, currentPage - 1))}
                    >
                      Previous
                    </Button>
                    <span className={`${styles.pageCounter} lenny-tabular-nums`}>
                      Page {results.page + 1} of {Math.max(1, results.totalPages)}
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!results.hasNext}
                      onClick={() => validateAndCommit(committedFilters, currentPage + 1)}
                    >
                      Next
                    </Button>
                  </nav>
                ) : null}
              </>
            )}

            {/* Privacy & Direct Invite Policy Banner (Figma 2130:1477) */}
            <div className={styles.policyBanner}>
              <h3 className={styles.policyTitle}>
                Customer Privacy &amp; Direct Invitation Protocol
              </h3>
              <p className={styles.policyText}>
                Direct invitations require provider proposals before booking confirmation. Exact
                customer address and phone remain concealed until a booking is confirmed.
              </p>
            </div>
          </section>
        </div>
      </div>

      {/* Sticky Comparison Tray (2–5 Providers) */}
      {selectedIds.length > 0 ? (
        <div className={styles.compareTray} role="region" aria-label="Comparison selection tray">
          <div className={`lenny-container ${styles.compareTrayInner}`}>
            <div className={styles.compareTrayMeta}>
              <strong className="lenny-tabular-nums">
                {selectedIds.length} {selectedIds.length === 1 ? 'provider' : 'providers'} selected
              </strong>
              <span className={styles.compareTrayHint}>
                {selectedIds.length < 2
                  ? 'Select at least 2 providers to compare (up to 5).'
                  : selectedIds.length >= 5
                    ? 'Maximum 5 providers selected for comparison.'
                    : 'Side-by-side neutral comparison ready (2–5 allowed).'}
              </span>
            </div>

            <div className={styles.compareTrayActions}>
              <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
                Clear
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={selectedIds.length < 2 || selectedIds.length > 5}
                onClick={handleOpenCompare}
              >
                Compare Selected ({selectedIds.length})
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
