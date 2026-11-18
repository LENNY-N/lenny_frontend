import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { CategoryResponse } from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Button,
  EmptyState,
  getButtonClassName,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { createMarketplaceService } from './marketplaceService';
import { getCategoryIconPath, getLocalizedCategoryName } from './utils';
import styles from './PublicHomepagePage.module.css';

/**
 * Public Homepage & Category Browse (`/`) matching Figma `2130:3`.
 * Fetches live active categories from `GET /api/v1/categories` with EN/AM localization.
 */
export function PublicHomepagePage() {
  const { language } = useLanguage();
  const { httpClient, session } = useAuthSession();
  const location = useLocation();
  const marketplace = useMemo(() => createMarketplaceService(httpClient), [httpClient]);

  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const isAm = language === 'AM';
  const isCustomer = Boolean(session.user?.roles.includes('CUSTOMER'));
  const postJobHref = isCustomer
    ? '/customer/requests/new'
    : '/auth/login?next=%2Fcustomer%2Frequests%2Fnew';

  const loadCategories = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setError(null);
      try {
        const list = await marketplace.getCategories(signal);
        if (!signal?.aborted) {
          setCategories(list.filter((item) => item.active));
          setIsLoading(false);
        }
      } catch (err) {
        if (signal?.aborted) return;
        setError(err);
        setIsLoading(false);
      }
    },
    [marketplace],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadCategories(controller.signal);
    return () => controller.abort();
  }, [loadCategories]);

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.slice(1);
    const el = document.getElementById(id);
    if (el && typeof el.scrollIntoView === 'function') {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    }
  }, [location.hash]);

  return (
    <div className={styles.page}>
      {/* Section 1: Hero (Figma 2130:5) */}
      <section className={styles.heroSection} aria-labelledby="hero-heading">
        <div className={`lenny-container ${styles.heroGrid}`}>
          <div className={styles.heroCopyCol}>
            <div className={styles.heroPill}>
              <span className={styles.heroPillDot} aria-hidden="true" />
              <span>
                {isAm
                  ? 'የባለሙያዎች አገልግሎት ገበያ • አዲስ አበባ'
                  : 'Skilled Services Marketplace • Addis Ababa'}
              </span>
            </div>

            <h1 id="hero-heading" className={styles.heroTitle}>
              {isAm
                ? 'ለስራዎ ትክክለኛውን ባለሙያ ያግኙ'
                : 'Find the Right Professional for Your Job'}
            </h1>

            <p className={styles.heroLead}>
              {isAm
                ? 'በአዲስ አበባ ውስጥ ካሉ የተረጋገጡ ባለሙያዎች ጋር ይገናኙ። ባለሙያዎችን ይፈልጉ ወይም ስራ ይለጥፉ እና የዋጋ ሀሳቦችን ይቀበሉ።'
                : 'Connect with skilled service providers in Addis Ababa. Browse professionals or post a job and receive proposals.'}
            </p>

            <div className={styles.heroActions}>
              <Link
                to="/providers"
                className={getButtonClassName({
                  size: 'lg',
                  variant: 'primary',
                  className: styles.heroPrimaryLink,
                })}
              >
                {isAm ? 'ባለሙያ ይፈልጉ' : 'Find a Provider'}
              </Link>
              <Link to={postJobHref} className={getButtonClassName({ size: 'lg', variant: 'secondary' })}>
                {isAm ? 'ስራ ይለጥፉ' : 'Post a Job'}
              </Link>
            </div>

            <p className={styles.heroTradesNote}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
                className={styles.inlineCheck}
              >
                <circle cx="8" cy="8" r="7" fill="var(--color-brand-soft)" />
                <path
                  d="M5 8.2L7 10.2L11.2 6"
                  stroke="var(--color-brand-primary-hover)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>
                {isAm
                  ? 'ቧንቧ፣ ኤሌክትሪክ፣ ጽዳት፣ እንጨት ስራ፣ ቀለም እና ሌሎችም።'
                  : 'Plumbing, electrical, cleaning, carpentry, and more.'}
              </span>
            </p>
          </div>

          <div className={styles.heroVisualCol}>
            <div className={styles.heroImageCard}>
              <img
                src="/assets/hero-technician.png"
                alt="Skilled service technician performing residential maintenance in Addis Ababa"
                className={styles.heroImage}
              />
              <div className={styles.heroGlassOverlay}>
                <div>
                  <p className={styles.overlayLabel}>
                    {isAm ? 'በመድረኩ የተገመገሙ ባለሙያዎች' : 'PLATFORM REVIEWED NETWORK'}
                  </p>
                  <p className={styles.overlayTitle}>
                    {isAm
                      ? 'በሁሉም 11 የአዲስ አበባ ክፍለ ከተሞች'
                      : 'Reviewed trades across all 11 Addis Ababa sub-cities'}
                  </p>
                </div>
                <span className={styles.overlayBadgeIcon} aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M8 1.5L13.5 3.8V7.6C13.5 11.1 11.1 13.9 8 14.8C4.9 13.9 2.5 11.1 2.5 7.6V3.8L8 1.5Z"
                      stroke="var(--color-brand-primary-hover)"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M5.7 8.1L7.3 9.7L10.5 6.5"
                      stroke="var(--color-brand-primary-hover)"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Browse Services (Figma 2130:41) */}
      <section id="services" className={styles.categoriesSection} aria-labelledby="services-heading">
        <div className="lenny-container">
          <div className={styles.sectionHeaderRow}>
            <div>
              <h2 id="services-heading" className={styles.sectionTitle}>
                {isAm ? 'አገልግሎቶችን ያስሱ' : 'Browse Services'}
              </h2>
              <p className={styles.sectionSubtitle}>
                {isAm
                  ? 'ባለሙያዎችን በአገልግሎት ዘርፍ ይፈልጉ።'
                  : 'Explore professionals by service category.'}
              </p>
            </div>
            <Link to="/providers" className={styles.viewAllLink}>
              <span>{isAm ? 'ሁሉንም አገልግሎቶች ይመልከቱ' : 'View All Services'}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          {isLoading ? (
            <div
              className={styles.categoryGrid}
              role="status"
              aria-label="Loading service categories"
            >
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className={styles.categorySkeletonCard}>
                  <Skeleton width="48px" height="48px" radius="md" />
                  <div className={styles.categorySkeletonText}>
                    <Skeleton width="65%" height="18px" radius="sm" />
                    <Skeleton width="40%" height="14px" radius="sm" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <ProblemAlert
              error={error}
              fallbackTitle={
                isAm ? 'አገልግሎቶችን መጫን አልተቻለም' : 'Unable to load service categories'
              }
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    void loadCategories();
                  }}
                >
                  {isAm ? 'እንደገና ሞክር' : 'Retry'}
                </Button>
              }
            />
          ) : categories.length === 0 ? (
            <EmptyState
              title={isAm ? 'ምንም ንቁ የአገልግሎት ዘርፎች የሉም' : 'No active service categories'}
              description={
                isAm
                  ? 'እባክዎ ቆይተው ይመለሱ ወይም በቀጥታ ሁሉንም ባለሙያዎች ያስሱ።'
                  : 'Check back soon or browse the full provider directory instead.'
              }
              action={
                <Link to="/providers" className={getButtonClassName({ size: 'sm', variant: 'primary' })}>
                  {isAm ? 'ባለሙያዎችን ያግኙ' : 'Browse Directory'}
                </Link>
              }
            />
          ) : (
            <div className={styles.categoryGrid}>
              {categories.map((category) => {
                const label = getLocalizedCategoryName(category, language);
                const iconPath = getCategoryIconPath(category.name.en);
                return (
                  <Link
                    key={category.id}
                    to={`/providers?categoryId=${encodeURIComponent(category.id)}`}
                    className={styles.categoryCard}
                  >
                    <div className={styles.categoryCardContent}>
                      <span className={styles.categoryIconBox}>
                        <img
                          src={iconPath}
                          alt=""
                          width={24}
                          height={24}
                          className={styles.categoryIcon}
                        />
                      </span>
                      <div className={styles.categoryMeta}>
                        <span className={styles.categoryName}>{label}</span>
                        {category.subcategories.length > 0 ? (
                          <span className={styles.categorySubCount}>
                            {category.subcategories.length}{' '}
                            {isAm ? 'ንዑስ ዘርፎች' : 'specialties'}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <span className={styles.categoryChevron} aria-hidden="true">
                      ›
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Section 3: How LENNY Works (Figma 2130:108) */}
      <section
        id="how-it-works"
        className={styles.howItWorksSection}
        aria-labelledby="how-heading"
      >
        <div className="lenny-container">
          <div className={styles.centeredHeader}>
            <h2 id="how-heading" className={styles.sectionTitle}>
              {isAm ? 'አገልግሎት ለማግኘት ሁለት ቀላል መንገዶች' : 'Two Simple Ways to Get Help'}
            </h2>
            <p className={styles.sectionSubtitle}>
              {isAm
                ? 'ከጊዜዎ እና ከስራዎ ፍላጎት ጋር የሚስማማውን መንገድ ይምረጡ።'
                : 'Choose the hiring method that best fits your schedule and requirements.'}
            </p>
          </div>

          <div className={styles.pathwayGrid}>
            <article className={styles.pathwayCard}>
              <div className={styles.pathwayBody}>
                <span className={styles.pathwayIconBox}>
                  <img
                    src="/assets/icons/find-provider.svg"
                    alt=""
                    width={28}
                    height={28}
                  />
                </span>
                <h3 className={styles.pathwayTitle}>
                  {isAm ? 'ባለሙያ ይፈልጉ' : 'Find a Provider'}
                </h3>
                <p className={styles.pathwayDesc}>
                  {isAm
                    ? 'የባለሙያዎችን መገለጫ፣ ልምድ እና ግምገማዎችን በማነጻጸር ትክክለኛውን ሰው በቀጥታ ይጋብዙ።'
                    : 'Browse professional profiles, compare experience and reviews, and invite the right person for your job.'}
                </p>
              </div>
              <div className={styles.pathwayFooter}>
                <Link to="/providers" className={styles.pathwayLink}>
                  <span>{isAm ? 'ባለሙያዎችን ያስሱ' : 'Browse Providers'}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </article>

            <article className={styles.pathwayCard}>
              <div className={styles.pathwayBody}>
                <span className={styles.pathwayIconBox}>
                  <img src="/assets/icons/post-job.svg" alt="" width={28} height={28} />
                </span>
                <h3 className={styles.pathwayTitle}>
                  {isAm ? 'ስራ ይለጥፉ' : 'Post a Job'}
                </h3>
                <p className={styles.pathwayDesc}>
                  {isAm
                    ? 'የሚፈልጉትን ስራ ይግለጹ፣ ፍላጎት ካላቸው ባለሙያዎች የዋጋ ሀሳብ ይቀበሉ እና የሚስማማዎትን ይምረጡ።'
                    : 'Describe what you need, receive proposals from interested professionals, and choose the offer that works for you.'}
                </p>
              </div>
              <div className={styles.pathwayFooter}>
                <Link to={postJobHref} className={styles.pathwayLink}>
                  <span>{isAm ? 'ስራ ይለጥፉ' : 'Post a Job'}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </article>
          </div>

          <ol className={styles.stepStrip} aria-label="Booking workflow steps">
            <li className={styles.stepPill}>
              <span className={styles.stepNum}>1</span>
              <span>{isAm ? 'ባለሙያ ይፈልጉ ወይም ስራ ይለጥፉ' : 'Find a Provider or Post a Job'}</span>
            </li>
            <li className={styles.stepPill}>
              <span className={styles.stepNum}>2</span>
              <span>{isAm ? 'የETB የዋጋ ሀሳቦችን ያወዳድሩ' : 'Review ETB Proposals'}</span>
            </li>
            <li className={styles.stepPill}>
              <span className={styles.stepNum}>3</span>
              <span>{isAm ? 'ቀጠሮ ያረጋግጡ እና ያጠናቅቁ' : 'Confirm & Complete'}</span>
            </li>
          </ol>
        </div>
      </section>

      {/* Section 4: For Service Providers CTA Band (Figma 2130:142) */}
      <section className={styles.providerBand} aria-labelledby="provider-cta-heading">
        <div className="lenny-container">
          <div className={styles.providerCtaCard}>
            <div className={styles.providerCtaContent}>
              <span className={styles.providerTag}>
                {isAm ? 'ለባለሙያዎች እና ተቋራጮች' : 'For Trades & Contractors'}
              </span>
              <h2 id="provider-cta-heading" className={styles.sectionTitle}>
                {isAm
                  ? 'ከLENNY ጋር የስራ እድልዎን ያሳድጉ'
                  : 'Grow Your Opportunities with LENNY'}
              </h2>
              <p className={styles.providerCtaDesc}>
                {isAm
                  ? 'የሙያ መገለጫዎን ይፍጠሩ፣ ክህሎቶችዎን ያሳዩ፣ በአካባቢዎ ያሉ ስራዎችን ያግኙ እና ከደንበኞች ጋር ይገናኙ።'
                  : 'Create your professional profile, showcase your skills, discover available jobs, and connect with customers looking for your services.'}
              </p>

              <ul className={styles.benefitsRow}>
                <li className={styles.benefitItem}>
                  <span className={styles.benefitDot} aria-hidden="true">✓</span>
                  <span>
                    {isAm ? 'ክህሎቶችዎን እና ልምድዎን ያሳዩ' : 'Showcase your skills and experience'}
                  </span>
                </li>
                <li className={styles.benefitItem}>
                  <span className={styles.benefitDot} aria-hidden="true">✓</span>
                  <span>
                    {isAm ? 'በአካባቢዎ ያሉ ስራዎችን ያግኙ' : 'Discover jobs in your service area'}
                  </span>
                </li>
                <li className={styles.benefitItem}>
                  <span className={styles.benefitDot} aria-hidden="true">✓</span>
                  <span>
                    {isAm ? 'ግብዣዎችን ይቀበሉ እና ሀሳብ ያቅርቡ' : 'Receive invitations and submit proposals'}
                  </span>
                </li>
              </ul>
            </div>

            <div className={styles.providerCtaAction}>
              <Link
                to="/auth/signup?role=SERVICE_PROVIDER"
                className={getButtonClassName({ size: 'lg', variant: 'primary' })}
              >
                {isAm ? 'እንደ ባለሙያ ይቀላቀሉ' : 'Join as a Service Provider'}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Trust & Transparency (Figma 2130:176) */}
      <section id="trust" className={styles.trustSection} aria-labelledby="trust-heading">
        <div className="lenny-container">
          <div className={styles.centeredHeader}>
            <h2 id="trust-heading" className={styles.sectionTitle}>
              {isAm ? 'በተሻለ ግልጽነት ይቅጠሩ' : 'Hire with More Confidence'}
            </h2>
            <p className={styles.sectionSubtitle}>
              {isAm
                ? 'ትክክለኛውን ባለሙያ ለመምረጥ የሚያግዝ ግልጽ መረጃ።'
                : 'Clear information to help you evaluate and choose the right partner.'}
            </p>
          </div>

          <div className={styles.trustGrid}>
            <article className={styles.trustCard}>
              <span className={styles.trustIconCircle}>
                <img
                  src="/assets/icons/trust-profiles.svg"
                  alt=""
                  width={24}
                  height={24}
                />
              </span>
              <h3 className={styles.trustCardTitle}>
                {isAm ? 'የባለሙያ መገለጫዎች' : 'Provider Profiles'}
              </h3>
              <p className={styles.trustCardDesc}>
                {isAm
                  ? 'ሙያዊ ክህሎቶችን፣ የስራ ልምድን እና የቀደሙ ስራዎችን መረጃ ይመልከቱ።'
                  : 'Review professional skills, experience, and previous work summaries.'}
              </p>
            </article>

            <article className={styles.trustCard}>
              <span className={styles.trustIconCircle}>
                <img
                  src="/assets/icons/trust-verified.svg"
                  alt=""
                  width={24}
                  height={24}
                />
              </span>
              <h3 className={styles.trustCardTitle}>
                {isAm ? 'የማረጋገጫ ሁኔታ' : 'Verification Status'}
              </h3>
              <p className={styles.trustCardDesc}>
                {isAm
                  ? 'የመድረክ ማረጋገጫ የቀረቡ ሰነዶችን ግምገማ ብቻ ያመለክታል — ሌላ ማረጋገጫ አይደለም።'
                  : 'Verification reflects platform review of submitted information only when approved.'}
              </p>
            </article>

            <article className={styles.trustCard}>
              <span className={styles.trustIconCircle}>
                <img
                  src="/assets/icons/trust-reviews.svg"
                  alt=""
                  width={24}
                  height={24}
                />
              </span>
              <h3 className={styles.trustCardTitle}>
                {isAm ? 'የደንበኛ ግምገማዎች' : 'Reviews'}
              </h3>
              <p className={styles.trustCardDesc}>
                {isAm
                  ? 'ስራዎችን ካጠናቀቁ ደንበኞች የተሰጡ ግምገማዎችን ያንብቡ።'
                  : 'Read feedback from verified customers who have completed booked jobs.'}
              </p>
            </article>
          </div>
        </div>
      </section>
    </div>
  );
}
