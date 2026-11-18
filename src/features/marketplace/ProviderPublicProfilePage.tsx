import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { isApiError } from '@/api/problemDetail';
import type {
  PageResponse,
  PublicProviderResponse,
  PublicProviderReviewResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  Button,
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
import styles from './ProviderPublicProfilePage.module.css';

function formatReviewDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function renderStars(rating: number): string {
  const filled = Math.max(0, Math.min(5, Math.round(rating)));
  return '★'.repeat(filled) + '☆'.repeat(5 - filled);
}

/**
 * Public Provider Profile & Paginated Reviews (`/providers/:providerId`)
 * matching Figma `2130:1572` and backend privacy/verification rules.
 */
export function ProviderPublicProfilePage() {
  const { providerId = '' } = useParams<{ providerId: string }>();
  const [searchParams] = useSearchParams();
  const { language } = useLanguage();
  const { httpClient } = useAuthSession();
  const marketplace = useMemo(() => createMarketplaceService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const existingRequestId = searchParams.get('requestId');
  const existingBookingId = searchParams.get('bookingId');
  const hasExistingRelationship = Boolean(existingRequestId || existingBookingId);

  const [provider, setProvider] = useState<PublicProviderResponse | null>(null);
  const [reviewsPage, setReviewsPage] =
    useState<PageResponse<PublicProviderReviewResponse> | null>(null);
  const [reviewItems, setReviewItems] = useState<PublicProviderReviewResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMoreReviews, setIsLoadingMoreReviews] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [reviewsError, setReviewsError] = useState<unknown>(null);

  const loadProfile = useCallback(
    async (signal?: AbortSignal) => {
      if (!providerId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      setReviewsError(null);

      try {
        const [profileRes, reviewsRes] = await Promise.all([
          marketplace.getPublicProvider(providerId, signal),
          marketplace.getProviderReviews(providerId, 0, 20, signal),
        ]);
        if (!signal?.aborted) {
          setProvider(profileRes);
          setReviewsPage(reviewsRes);
          setReviewItems(reviewsRes.items);
          setIsLoading(false);
        }
      } catch (err) {
        if (signal?.aborted) return;
        setError(err);
        setIsLoading(false);
      }
    },
    [marketplace, providerId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadProfile(controller.signal);
    return () => controller.abort();
  }, [loadProfile]);

  const handleLoadMoreReviews = async () => {
    if (!providerId || !reviewsPage || !reviewsPage.hasNext || isLoadingMoreReviews) return;
    setIsLoadingMoreReviews(true);
    setReviewsError(null);
    try {
      const next = await marketplace.getProviderReviews(providerId, reviewsPage.page + 1, 20);
      setReviewsPage(next);
      setReviewItems((prev) => [...prev, ...next.items]);
    } catch (err) {
      setReviewsError(err);
    } finally {
      setIsLoadingMoreReviews(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div
          className={`lenny-container ${styles.wrapper}`}
          role="status"
          aria-label="Loading provider profile"
        >
          <Skeleton width="240px" height="16px" radius="sm" />
          <div className={styles.skeletonHero}>
            <Skeleton width="112px" height="112px" radius="full" />
            <div className={styles.skeletonHeroBody}>
              <Skeleton width="45%" height="28px" radius="sm" />
              <Skeleton width="70%" height="18px" radius="sm" />
              <Skeleton width="55%" height="20px" radius="sm" />
            </div>
          </div>
          <div className={styles.twoCol}>
            <div className={styles.mainCol}>
              <Skeleton width="100%" height="160px" radius="lg" />
              <Skeleton width="100%" height="220px" radius="lg" />
            </div>
            <div className={styles.sideCol}>
              <Skeleton width="100%" height="340px" radius="lg" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    const isNotFound = isApiError(error) && error.status === 404;
    return (
      <div className={styles.page}>
        <div className={`lenny-container ${styles.wrapper}`}>
          {isNotFound ? (
            <EmptyState
              title="Provider Profile Unavailable"
              description="This provider profile is currently unavailable or pending platform verification review."
              action={
                <Link to="/providers" className={getButtonClassName({ variant: 'primary' })}>
                  Back to Directory
                </Link>
              }
            />
          ) : (
            <ProblemAlert
              error={error}
              fallbackTitle="Unable to load provider profile"
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    void loadProfile();
                  }}
                >
                  Retry
                </Button>
              }
            />
          )}
        </div>
      </div>
    );
  }

  if (!provider) {
    return null;
  }

  const headline = getProviderTradeHeadline(provider, language);
  const shortCode = getProviderShortCode(provider.providerId);
  const unrated = isUnratedProvider(provider);

  const messageHref = existingBookingId
    ? `/messages?bookingId=${encodeURIComponent(existingBookingId)}`
    : existingRequestId
      ? `/messages?requestId=${encodeURIComponent(existingRequestId)}`
      : '/messages';

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        {/* Breadcrumb (Figma 2130:1575) */}
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link to="/" className={styles.breadcrumbLink}>
            {isAm ? 'መነሻ' : 'Home'}
          </Link>
          <span aria-hidden="true">/</span>
          <Link to="/providers" className={styles.breadcrumbLink}>
            {isAm ? 'ባለሙያዎችን ያግኙ' : 'Find Providers'}
          </Link>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>
            {headline} ({shortCode})
          </span>
        </nav>

        {/* Hero Card (Figma 2130:1589) */}
        <section className={styles.heroCard} aria-label="Provider summary">
          <div className={styles.heroGlow} aria-hidden="true" />
          <div className={styles.heroLeft}>
            <div className={styles.avatarWrap}>
              <ProviderAvatar
                provider={provider}
                language={language}
                size="lg"
                alt={`${headline} ${shortCode}`}
              />
              {provider.verificationApproved ? (
                <span
                  className={styles.verifiedEmblem}
                  title="Platform verification reflects review of submitted documents only."
                  aria-hidden="true"
                >
                  ✓
                </span>
              ) : null}
            </div>

            <div className={styles.heroIdentity}>
              <div className={styles.heroTitleRow}>
                <h1 className={styles.heroTitle}>
                  {headline} <span className={styles.heroShortCode}>{shortCode}</span>
                </h1>
                {provider.verificationApproved ? (
                  <Badge tone="success">Platform Verification Approved</Badge>
                ) : null}
              </div>

              <p className={styles.verificationCaption}>
                Verification reflects platform review of submitted information only.
              </p>

              <p className={styles.heroBio}>
                {provider.categories.map((c) => getLocalizedCategoryName(c, language)).join(' · ') ||
                  'Skilled Trade'}{' '}
                · {provider.serviceArea} Residential &amp; Commercial Services
              </p>

              <div className={styles.heroBadges}>
                {unrated ? (
                  <Badge tone="neutral">Unrated / New</Badge>
                ) : (
                  <span className={styles.ratingChip}>
                    <span className={styles.starGlyph} aria-hidden="true">
                      ★
                    </span>
                    <strong className="lenny-tabular-nums">
                      {provider.averageRating!.toFixed(1)}
                    </strong>
                    <span>
                      ({provider.ratingCount}{' '}
                      {provider.ratingCount === 1 ? 'Review' : 'Reviews'})
                    </span>
                  </span>
                )}

                <span className={styles.metaItem}>{provider.serviceArea}, Addis Ababa</span>
                <span className={`${styles.metaItem} lenny-tabular-nums`}>
                  {provider.experienceYears} Years Experience
                </span>
              </div>
            </div>
          </div>

          <div className={styles.heroStatsBox}>
            <div className={styles.statRow}>
              <span className={styles.statLabel}>EXPERIENCE</span>
              <span className={`${styles.statValue} lenny-tabular-nums`}>
                {provider.experienceYears} Years
              </span>
            </div>
            <div className={styles.statRow}>
              <span className={styles.statLabel}>SCHEDULE STATUS</span>
              <span className={styles.statValue}>
                {provider.available ? 'Available (Hint)' : 'Limited'}
              </span>
            </div>
          </div>
        </section>

        {/* Two-Column Workspace: 70% Main / 30% Sticky Action Sidebar */}
        <div className={styles.twoCol}>
          <div className={styles.mainCol}>
            {/* About Me */}
            <section className={styles.sectionCard} aria-labelledby="about-heading">
              <h2 id="about-heading" className={styles.sectionHeading}>
                {isAm ? 'ስለ ባለሙያው' : 'About Me'}
              </h2>
              <p className={styles.prose}>{provider.professionalDescription}</p>
            </section>

            {/* Skills & Categories */}
            <section className={styles.sectionCard} aria-labelledby="skills-heading">
              <div className={styles.sectionHeadingRow}>
                <h2 id="skills-heading" className={styles.sectionHeading}>
                  {isAm ? 'ክህሎቶች እና ዘርፎች' : 'Skills & Categories'}
                </h2>
                <span className={styles.sectionSubMeta}>
                  {provider.skills.length} skills · {provider.categories.length} categories
                </span>
              </div>

              {provider.categories.length > 0 ? (
                <div className={styles.categoryTagRow}>
                  {provider.categories.map((cat) => (
                    <Badge key={cat.id} tone="brand">
                      {getLocalizedCategoryName(cat, language)}
                    </Badge>
                  ))}
                </div>
              ) : null}

              {provider.skills.length > 0 ? (
                <div className={styles.skillChipRow}>
                  {provider.skills.map((skill) => (
                    <span key={skill} className={styles.skillPill}>
                      {skill}
                    </span>
                  ))}
                </div>
              ) : null}
            </section>

            {/* Portfolio Summary */}
            <section className={styles.sectionCard} aria-labelledby="portfolio-heading">
              <h2 id="portfolio-heading" className={styles.sectionHeading}>
                {isAm ? 'የስራ ልምድ ማጠቃለያ' : 'Portfolio Summary'}
              </h2>
              <p className={styles.prose}>
                {provider.portfolioSummary ?? 'No portfolio summary provided yet.'}
              </p>
            </section>

            {/* Weekly Availability Summary */}
            <section className={styles.sectionCard} aria-labelledby="availability-heading">
              <div className={styles.sectionHeadingRow}>
                <h2 id="availability-heading" className={styles.sectionHeading}>
                  {isAm ? 'ሳምንታዊ መገኘት' : 'Weekly Availability Summary'}
                </h2>
                <Badge tone={provider.available ? 'success' : 'neutral'}>
                  {provider.available ? 'Open for Requests' : 'Paused'}
                </Badge>
              </div>

              {provider.availability.length > 0 ? (
                <ul className={styles.availabilityList}>
                  {provider.availability.map((range, index) => (
                    <li
                      key={`${range.dayOfWeek}-${range.startTime}-${index}`}
                      className={styles.availabilityRow}
                    >
                      <span className={styles.dayName}>
                        {formatDayOfWeek(range.dayOfWeek, language)}
                      </span>
                      <span className={`${styles.timeWindow} lenny-tabular-nums`}>
                        {formatLocalTimeWindow(range.startTime, range.endTime)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.mutedNote}>No weekly hours published yet.</p>
              )}

              <p className={styles.scheduleHintNote}>
                Schedule hint only — availability is confirmed when a booking proposal is accepted.
              </p>
            </section>

            {/* Customer Reviews */}
            <section className={styles.sectionCard} aria-labelledby="reviews-heading">
              <div className={styles.reviewsHeader}>
                <div>
                  <h2 id="reviews-heading" className={styles.sectionHeading}>
                    {isAm ? 'የደንበኛ ግምገማዎች' : 'Customer Reviews'}
                  </h2>
                  <p className={styles.sectionSubMeta}>
                    {reviewsPage ? `${reviewsPage.totalItems} Total` : '0 Total'}
                  </p>
                </div>

                {unrated ? (
                  <Badge tone="neutral">No ratings yet</Badge>
                ) : (
                  <div className={styles.reviewScoreSummary}>
                    <span className={styles.starGlyph} aria-hidden="true">
                      {renderStars(provider.averageRating!)}
                    </span>
                    <strong className="lenny-tabular-nums">
                      {provider.averageRating!.toFixed(1)}
                    </strong>
                    <span className={styles.sectionSubMeta}>out of 5</span>
                  </div>
                )}
              </div>

              {reviewsError ? (
                <ProblemAlert error={reviewsError} fallbackTitle="Failed to load more reviews" />
              ) : null}

              {reviewItems.length === 0 ? (
                <EmptyState
                  title="No customer reviews yet"
                  description="Reviews appear here after verified customers complete a confirmed booking."
                />
              ) : (
                <div className={styles.reviewList}>
                  {reviewItems.map((review) => (
                    <article key={review.id} className={styles.reviewCard}>
                      <div className={styles.reviewCardHeader}>
                        <div>
                          <p className={styles.reviewerName}>{review.reviewerLabel}</p>
                          <p className={styles.reviewDate}>{formatReviewDate(review.createdAt)}</p>
                        </div>
                        <span
                          className={styles.reviewStars}
                          aria-label={`${review.rating} out of 5 stars`}
                        >
                          {renderStars(review.rating)}
                        </span>
                      </div>
                      {review.comment ? <p className={styles.reviewComment}>{review.comment}</p> : null}
                    </article>
                  ))}
                </div>
              )}

              {reviewsPage?.hasNext ? (
                <div className={styles.reviewsPagination}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    isLoading={isLoadingMoreReviews}
                    onClick={() => {
                      void handleLoadMoreReviews();
                    }}
                  >
                    Load More Reviews
                  </Button>
                </div>
              ) : null}
            </section>
          </div>

          {/* Right Sticky Hiring Sidebar (Figma 2130:1943) */}
          <aside className={styles.sideCol} aria-label="Hire this provider">
            <div className={styles.bookingCard}>
              <div className={styles.bookingCardHeader}>
                <div>
                  <span className={styles.bookingEyebrow}>DIRECT INVITATION</span>
                  <h2 className={styles.bookingTitle}>Hire This Provider</h2>
                </div>
              </div>

              <div className={styles.priceBox}>
                <div className={`${styles.priceValue} lenny-tabular-nums`}>
                  {formatPricingSummaryDisplay(provider.pricingSummary)}
                </div>
                <p className={styles.priceDisclaimer}>
                  Estimate set by professional; final price is agreed through the provider&apos;s
                  proposal.
                </p>
              </div>

              <div className={styles.coverageBlock}>
                <h3 className={styles.coverageTitle}>Service Coverage Area</h3>
                <p className={styles.coverageValue}>{provider.serviceArea}, Addis Ababa</p>
              </div>

              {provider.availability.length > 0 ? (
                <div className={styles.sidebarSlots}>
                  <h3 className={styles.coverageTitle}>Weekly Hours Overview</h3>
                  {provider.availability.slice(0, 3).map((slot, idx) => (
                    <div key={idx} className={styles.slotPill}>
                      <span>{formatDayOfWeek(slot.dayOfWeek, language)}</span>
                      <span className="lenny-tabular-nums">
                        {formatLocalTimeWindow(slot.startTime, slot.endTime)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}

              <div className={styles.ctaStack}>
                <Link
                  to={`/customer/requests/invite/${provider.providerId}`}
                  className={getButtonClassName({ variant: 'primary', size: 'md', fullWidth: true })}
                >
                  Invite Provider
                </Link>

                {hasExistingRelationship ? (
                  <Link
                    to={messageHref}
                    className={getButtonClassName({
                      variant: 'secondary',
                      size: 'md',
                      fullWidth: true,
                    })}
                  >
                    Message
                  </Link>
                ) : null}
              </div>
            </div>

            <div className={styles.safeHireCard}>
              <h3 className={styles.safeHireTitle}>LENNY SafeHire &amp; Privacy</h3>
              <ul className={styles.safeHireList}>
                <li>
                  Direct invitations require a separate provider proposal before booking
                  confirmation.
                </li>
                <li>
                  Contact &amp; exact location are shared only after a booking is confirmed.
                </li>
                <li>
                  Platform approval confirms identity and trade documents were inspected at
                  onboarding.
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
