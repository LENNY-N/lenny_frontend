import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  CategoryResponse,
  PageResponse,
  ProviderJobResponse,
  ProviderOnboardingStatusResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProblemAlert,
  Skeleton,
  getButtonClassName,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { MarketplaceEligibilityLock } from './components/ProviderReadinessBanner';
import {
  formatProviderBudget,
  formatProviderDateTime,
  formatScheduleWindow,
  getProviderStatusTone,
  resolveCategoryPath,
} from './providerFormatters';
import { createProviderWorkspaceService } from './providerWorkspaceService';
import styles from './ProviderWorkspace.module.css';

/**
 * Provider Open Job Feed (`/provider/jobs`) matching Figma Page 11 (`2130:4111`)
 * and `docs/screens/provider/provider-jobs-feed-detail.md`.
 */
export function ProviderJobsFeedPage() {
  const { language } = useLanguage();
  const { httpClient } = useAuthSession();
  const service = useMemo(() => createProviderWorkspaceService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const [onboarding, setOnboarding] = useState<ProviderOnboardingStatusResponse | null>(null);
  const [jobsPage, setJobsPage] = useState<PageResponse<ProviderJobResponse> | null>(null);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [page, setPage] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState<string>('ALL');

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const loadFeed = useCallback(
    async (targetPage: number, signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const onboardingRes = await service.getOnboarding(signal);
        if (signal?.aborted) return;
        setOnboarding(onboardingRes);

        if (!onboardingRes.marketplaceEligible) {
          setJobsPage(null);
          setIsLoading(false);
          return;
        }

        const [jobsRes, categoriesRes] = await Promise.all([
          service.listOpenJobs({ page: targetPage, size: 20 }, signal),
          service.getCategories(signal).catch(() => []),
        ]);
        if (signal?.aborted) return;

        setJobsPage(jobsRes);
        setCategories(categoriesRes.filter((c) => c.active));
        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(err);
        setIsLoading(false);
      }
    },
    [service],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadFeed(page, controller.signal);
    return () => controller.abort();
  }, [loadFeed, page]);

  const filteredJobs = useMemo(() => {
    const items = jobsPage?.items ?? [];
    const q = searchQuery.trim().toLowerCase();
    return items.filter((job) => {
      if (urgencyFilter !== 'ALL' && job.urgency !== urgencyFilter) {
        return false;
      }
      if (!q) return true;
      const catLabel = resolveCategoryPath(job.categoryId, categories, language).toLowerCase();
      return (
        job.description.toLowerCase().includes(q) ||
        job.generalArea.toLowerCase().includes(q) ||
        catLabel.includes(q)
      );
    });
  }, [categories, jobsPage?.items, language, searchQuery, urgencyFilter]);

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link to="/provider" className={styles.breadcrumbLink}>
            {isAm ? 'መነሻ' : 'Home'}
          </Link>
          <span aria-hidden="true">›</span>
          <span className={styles.breadcrumbCurrent}>
            {isAm ? 'ክፍት የስራ ማስታወቂያዎች' : 'Open Job Feed'}
          </span>
        </nav>

        <header className={styles.headerRow}>
          <div className={styles.headerMain}>
            <h1 className={styles.pageTitle}>
              {isAm ? 'ክፍት የስራ ማስታወቂያዎች' : 'Open Job Feed'}
            </h1>
            <p className={styles.pageSubtitle}>
              {isAm
                ? 'ከተመዘገቡባቸው የአገልግሎት ዘርፎች እና ከአዲስ አበባ የስራ አካባቢዎ ጋር የሚስማሙ ክፍት ጥያቄዎች።'
                : 'Category-matched open service requests across your Addis Ababa operating areas.'}
            </p>
          </div>
          <Link
            to="/provider/proposals"
            className={getButtonClassName({ variant: 'secondary', size: 'md' })}
          >
            {isAm ? 'የእኔ ሀሳቦች እና ግብዣዎች' : 'My Proposals & Invitations'}
          </Link>
        </header>

        {isLoading ? (
          <div className={styles.skeletonStack} role="status" aria-label="Loading open jobs">
            <Skeleton width="100%" height="64px" radius="lg" />
            <div className={styles.cardsGrid2}>
              <Skeleton width="100%" height="230px" radius="lg" />
              <Skeleton width="100%" height="230px" radius="lg" />
            </div>
          </div>
        ) : loadError ? (
          <ProblemAlert
            error={loadError}
            fallbackTitle={isAm ? 'ክፍት ስራዎችን መጫን አልተቻለም' : 'Unable to load open job feed'}
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadFeed(page)}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        ) : onboarding && !onboarding.marketplaceEligible ? (
          <MarketplaceEligibilityLock onboarding={onboarding} isAm={isAm} />
        ) : (
          <>
            <div className={styles.filterBar}>
              <input
                type="search"
                className={styles.searchControl}
                aria-label={isAm ? 'ስራዎችን ይፈልጉ' : 'Search open jobs'}
                placeholder={
                  isAm
                    ? 'በመግለጫ፣ ክፍለ ከተማ ወይም አገልግሎት ይፈልጉ...'
                    : 'Search by description, sub-city, or service category...'
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <select
                className={styles.selectControl}
                aria-label={isAm ? 'በአስቸኳይነት አጣራ' : 'Filter by urgency'}
                value={urgencyFilter}
                onChange={(e) => setUrgencyFilter(e.target.value)}
              >
                <option value="ALL">{isAm ? 'ሁሉም አስቸኳይነት' : 'All Urgency Levels'}</option>
                <option value="URGENT">{isAm ? 'አስቸኳይ' : 'Urgent priority'}</option>
                <option value="NORMAL">{isAm ? 'መደበኛ' : 'Normal priority'}</option>
                <option value="FLEXIBLE">{isAm ? 'ተለዋዋጭ' : 'Flexible schedule'}</option>
              </select>
            </div>

            {filteredJobs.length === 0 ? (
              <Card padding="lg">
                <EmptyState
                  title={isAm ? 'ምንም ክፍት ስራዎች አልተገኙም' : 'No matching open jobs found'}
                  description={
                    isAm
                      ? 'የፍለጋ ማጣሪያዎን ይቀይሩ ወይም አዲስ ጥያቄዎች ሲለጠፉ እንደገና ይመልከቱ።'
                      : 'Try clearing your search filters or check back as new verified requests are published.'
                  }
                  action={
                    searchQuery || urgencyFilter !== 'ALL' ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setSearchQuery('');
                          setUrgencyFilter('ALL');
                        }}
                      >
                        {isAm ? 'ማጣሪያዎችን አጽዳ' : 'Clear Filters'}
                      </Button>
                    ) : undefined
                  }
                />
              </Card>
            ) : (
              <div className={styles.cardsGrid2}>
                {filteredJobs.map((job) => {
                  const categoryLabel = resolveCategoryPath(job.categoryId, categories, language);
                  return (
                    <article key={job.requestId} className={styles.jobCard}>
                      <div className={styles.formStack}>
                        <div className={styles.cardTopRow}>
                          <span className={styles.categoryChip}>{categoryLabel}</span>
                          <div className={styles.cardActions}>
                            <Badge tone="success">{isAm ? 'ክፍት' : 'OPEN'}</Badge>
                            {job.urgency ? (
                              <Badge tone={getProviderStatusTone(job.urgency)}>{job.urgency}</Badge>
                            ) : null}
                          </div>
                        </div>

                        <div>
                          <h2 className={styles.cardTitle}>{job.description}</h2>
                          <p className={styles.metaRow}>
                            <span>
                              {job.generalArea}, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}
                            </span>
                            <span>·</span>
                            <span>
                              {isAm ? 'የተለጠፈው: ' : 'Published: '}
                              {formatProviderDateTime(job.publishedAt, isAm)}
                            </span>
                          </p>
                        </div>

                        <div className={styles.wellsGrid2}>
                          <div className={styles.infoWell}>
                            <span className={styles.wellLabel}>
                              {isAm ? 'የተመረጠ ጊዜ' : 'Preferred Schedule'}
                            </span>
                            <span className={styles.wellValue}>
                              {formatScheduleWindow(
                                job.preferredDate,
                                job.preferredStartTime,
                                job.preferredEndTime,
                                isAm,
                              )}
                            </span>
                          </div>
                          <div className={styles.infoWell}>
                            <span className={styles.wellLabel}>
                              {isAm ? 'የደንበኛ በጀት' : 'Expected Budget'}
                            </span>
                            <span className={styles.wellPrice}>
                              {formatProviderBudget(job.budgetMin, job.budgetMax, isAm)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className={styles.cardFooter}>
                        <span className={styles.fieldHint}>
                          {job.attachments.length > 0
                            ? isAm
                              ? `${job.attachments.length} አባሪ(ዎች)`
                              : `${job.attachments.length} attachment(s)`
                            : isAm
                              ? 'ዝርዝር እና የዋጋ ሀሳብ'
                              : 'Exact address shared after booking'}
                        </span>
                        <Link
                          to={`/provider/jobs/${encodeURIComponent(job.requestId)}`}
                          className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                        >
                          {isAm ? 'ዝርዝር ይመልከቱ እና ሀሳብ ያቅርቡ' : 'View Job & Propose'}
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {jobsPage && (jobsPage.hasNext || page > 0) ? (
              <div className={styles.paginationBar}>
                <span className={styles.paginationMeta}>
                  {isAm
                    ? `ገጽ ${jobsPage.page + 1} / ${Math.max(1, jobsPage.totalPages)} (${jobsPage.totalItems} ስራዎች)`
                    : `Page ${jobsPage.page + 1} of ${Math.max(1, jobsPage.totalPages)} (${jobsPage.totalItems} open jobs)`}
                </span>
                <div className={styles.cardActions}>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    {isAm ? 'ቀዳሚ' : 'Previous'}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!jobsPage.hasNext}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    {isAm ? 'ቀጣይ' : 'Next'}
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
