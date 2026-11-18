import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { PublicProviderResponse } from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  EmptyState,
  getButtonClassName,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { ProviderAvatar } from './components/ProviderAvatar';
import { createMarketplaceService } from './marketplaceService';
import {
  formatDayOfWeek,
  formatLocalTimeWindow,
  formatPricingSummaryDisplay,
  getLocalizedCategoryName,
  getProviderShortCode,
  getProviderTradeHeadline,
  isUnratedProvider,
} from './utils';
import styles from './ProviderDirectory.module.css';

/**
 * Side-by-Side Unranked Provider Comparison Matrix (`/providers/compare?ids=...`)
 * backed by `GET /api/v1/providers/compare` (2–5 providers, strictly neutral without ranking).
 */
export function ProviderComparePage() {
  const { language } = useLanguage();
  const { httpClient } = useAuthSession();
  const [searchParams] = useSearchParams();
  const marketplace = useMemo(() => createMarketplaceService(httpClient), [httpClient]);

  const ids = useMemo(() => {
    const raw = searchParams.getAll('ids');
    const expanded = raw.flatMap((entry) =>
      entry
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean),
    );
    return Array.from(new Set(expanded));
  }, [searchParams]);

  const isInvalidCount = ids.length < 2 || ids.length > 5;

  const [providers, setProviders] = useState<PublicProviderResponse[]>([]);
  const [isLoading, setIsLoading] = useState(!isInvalidCount);
  const [error, setError] = useState<unknown>(null);

  const loadComparison = useCallback(
    async (signal?: AbortSignal) => {
      if (isInvalidCount) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const list = await marketplace.compareProviders(ids, signal);
        if (!signal?.aborted) {
          setProviders(list);
          setIsLoading(false);
        }
      } catch (err) {
        if (signal?.aborted) return;
        setError(err);
        setIsLoading(false);
      }
    },
    [ids, isInvalidCount, marketplace],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadComparison(controller.signal);
    return () => controller.abort();
  }, [loadComparison]);

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <div className={styles.pageHeader}>
          <div>
            <nav className={styles.breadcrumb} aria-label="Breadcrumb">
              <Link to="/" className={styles.breadcrumbLink}>
                Home
              </Link>
              <span aria-hidden="true">›</span>
              <Link to="/providers" className={styles.breadcrumbLink}>
                Find Providers
              </Link>
              <span aria-hidden="true">›</span>
              <span className={styles.breadcrumbCurrent}>Compare Providers</span>
            </nav>
            <h1 className={styles.pageTitle}>Compare Approved Providers</h1>
            <p className={styles.pageSubtitle}>
              Side-by-side factual profile comparison without ranking or automated selection.
            </p>
          </div>

          <Link to="/providers" className={getButtonClassName({ variant: 'secondary', size: 'sm' })}>
            ← Back to Directory
          </Link>
        </div>

        {isInvalidCount ? (
          <EmptyState
            title="Select 2 to 5 providers to compare"
            description="Provider comparison requires between 2 and 5 approved provider profiles."
            action={
              <Link
                to="/providers"
                className={getButtonClassName({ variant: 'primary', size: 'sm' })}
              >
                Return to Provider Directory
              </Link>
            }
          />
        ) : isLoading ? (
          <div className={styles.compareLoading} role="status" aria-label="Loading comparison matrix">
            <Skeleton width="100%" height="320px" radius="lg" />
          </div>
        ) : error ? (
          <ProblemAlert
            error={error}
            fallbackTitle="Unable to compare selected providers"
            action={
              <Link
                to="/providers"
                className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
              >
                Back to Directory
              </Link>
            }
          />
        ) : providers.length === 0 ? (
          <EmptyState
            title="No comparable providers returned"
            description="Select approved providers in the directory to view a side-by-side matrix."
            action={
              <Link
                to="/providers"
                className={getButtonClassName({ variant: 'primary', size: 'sm' })}
              >
                Browse Providers
              </Link>
            }
          />
        ) : (
          <div className={styles.compareTableWrap}>
            <table className={styles.compareTable} aria-label="Provider comparison matrix">
              <thead>
                <tr>
                  <th scope="col" className={styles.compareMetricCol}>
                    Attribute
                  </th>
                  {providers.map((provider) => {
                    const headline = getProviderTradeHeadline(provider, language);
                    const shortCode = getProviderShortCode(provider.providerId);
                    return (
                      <th key={provider.providerId} scope="col" className={styles.compareProviderCol}>
                        <div className={styles.compareHeaderCell}>
                          <ProviderAvatar
                            provider={provider}
                            language={language}
                            size="md"
                            alt={`${headline} ${shortCode}`}
                          />
                          <div>
                            <div className={styles.compareProviderTitle}>{headline}</div>
                            <div className={styles.cardSubId}>{shortCode}</div>
                          </div>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Platform Review</th>
                  {providers.map((p) => (
                    <td key={p.providerId}>
                      {p.verificationApproved ? (
                        <Badge tone="success">Platform Verification Approved</Badge>
                      ) : (
                        <Badge tone="neutral">Pending</Badge>
                      )}
                      <p className={styles.compareCellHint}>
                        Reflects review of submitted documents only.
                      </p>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Service Area</th>
                  {providers.map((p) => (
                    <td key={p.providerId}>{p.serviceArea}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Experience</th>
                  {providers.map((p) => (
                    <td key={p.providerId} className="lenny-tabular-nums">
                      {p.experienceYears} years
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Customer Rating</th>
                  {providers.map((p) => (
                    <td key={p.providerId}>
                      {isUnratedProvider(p) ? (
                        <Badge tone="neutral">Unrated / New</Badge>
                      ) : (
                        <span className="lenny-tabular-nums">
                          ★ {p.averageRating!.toFixed(1)} ({p.ratingCount} reviews)
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Categories</th>
                  {providers.map((p) => (
                    <td key={p.providerId}>
                      {p.categories.map((c) => getLocalizedCategoryName(c, language)).join(', ') || '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Skills</th>
                  {providers.map((p) => (
                    <td key={p.providerId}>
                      <div className={styles.skillChips}>
                        {p.skills.map((s) => (
                          <span key={s} className={styles.skillChip}>
                            {s}
                          </span>
                        ))}
                      </div>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Indicative Pricing</th>
                  {providers.map((p) => (
                    <td key={p.providerId}>
                      <strong className="lenny-tabular-nums">
                        {formatPricingSummaryDisplay(p.pricingSummary)}
                      </strong>
                      <p className={styles.compareCellHint}>
                        Estimate set by professional; final price agreed via proposal.
                      </p>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Availability (Schedule Hint)</th>
                  {providers.map((p) => (
                    <td key={p.providerId}>
                      <div>{p.available ? 'Currently available' : 'Unavailable'}</div>
                      {p.availability.slice(0, 2).map((slot, i) => (
                        <div key={i} className={styles.compareCellHint}>
                          {formatDayOfWeek(slot.dayOfWeek, language)}:{' '}
                          {formatLocalTimeWindow(slot.startTime, slot.endTime)}
                        </div>
                      ))}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Portfolio Summary</th>
                  {providers.map((p) => (
                    <td key={p.providerId}>{p.portfolioSummary ?? '—'}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">Actions</th>
                  {providers.map((p) => (
                    <td key={p.providerId}>
                      <div className={styles.compareActionStack}>
                        <Link
                          to={`/providers/${p.providerId}`}
                          className={getButtonClassName({
                            size: 'sm',
                            variant: 'secondary',
                            fullWidth: true,
                          })}
                        >
                          View Profile
                        </Link>
                        <Link
                          to={`/customer/requests/invite/${p.providerId}`}
                          className={getButtonClassName({
                            size: 'sm',
                            variant: 'primary',
                            fullWidth: true,
                          })}
                        >
                          Invite Provider
                        </Link>
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
