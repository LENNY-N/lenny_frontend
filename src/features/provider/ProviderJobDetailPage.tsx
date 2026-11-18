import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type {
  CategoryResponse,
  ProviderJobResponse,
  ProviderOnboardingStatusResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  Button,
  Card,
  ProblemAlert,
  Skeleton,
  getButtonClassName,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { ProposalSubmissionForm } from './components/ProposalSubmissionForm';
import { ProviderAttachmentList } from './components/ProviderAttachmentList';
import { MarketplaceEligibilityLock } from './components/ProviderReadinessBanner';
import {
  formatProviderBudget,
  formatProviderDateTime,
  formatScheduleWindow,
  getProviderStatusTone,
  resolveCategoryPath,
} from './providerFormatters';
import { useTrackedProviderProposals } from './providerProposalStore';
import { createProviderWorkspaceService } from './providerWorkspaceService';
import styles from './ProviderWorkspace.module.css';

/**
 * Provider Job Detail & Proposal Submission (`/provider/jobs/:requestId`)
 * matching Figma Page 11 (`2130:4111`) and `docs/screens/provider/provider-jobs-feed-detail.md`.
 */
export function ProviderJobDetailPage() {
  const { requestId = '' } = useParams<{ requestId: string }>();
  const { language } = useLanguage();
  const { httpClient, session } = useAuthSession();
  const navigate = useNavigate();
  const service = useMemo(() => createProviderWorkspaceService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const [onboarding, setOnboarding] = useState<ProviderOnboardingStatusResponse | null>(null);
  const [job, setJob] = useState<ProviderJobResponse | null>(null);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const [isOpeningChat, setIsOpeningChat] = useState(false);
  const [chatError, setChatError] = useState<unknown>(null);

  const trackedProposals = useTrackedProviderProposals(session.user?.id);
  const existingProposal = useMemo(
    () => trackedProposals.find((p) => p.requestId === requestId) ?? null,
    [requestId, trackedProposals],
  );

  const loadJobDetail = useCallback(
    async (signal?: AbortSignal) => {
      if (!requestId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setLoadError(null);
      try {
        const onboardingRes = await service.getOnboarding(signal);
        if (signal?.aborted) return;
        setOnboarding(onboardingRes);

        if (!onboardingRes.marketplaceEligible) {
          setJob(null);
          setIsLoading(false);
          return;
        }

        const [jobRes, categoriesRes] = await Promise.all([
          service.getOpenJob(requestId, signal),
          service.getCategories(signal).catch(() => []),
        ]);
        if (signal?.aborted) return;

        setJob(jobRes);
        setCategories(categoriesRes.filter((c) => c.active));
        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(err);
        setIsLoading(false);
      }
    },
    [requestId, service],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadJobDetail(controller.signal);
    return () => controller.abort();
  }, [loadJobDetail]);

  const handleMessageCustomer = async () => {
    if (!job || isOpeningChat) return;
    setChatError(null);
    setIsOpeningChat(true);
    try {
      const conv = await service.openConversation({ requestId: job.requestId });
      navigate(`/messages/${encodeURIComponent(conv.id)}`);
    } catch (err) {
      setChatError(err);
      setIsOpeningChat(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div
          className={`lenny-container ${styles.wrapper}`}
          role="status"
          aria-label="Loading job details"
        >
          <Skeleton width="260px" height="20px" radius="sm" />
          <Skeleton width="380px" height="40px" radius="md" />
          <div className={styles.detailLayout68_32}>
            <Skeleton width="100%" height="440px" radius="lg" />
            <Skeleton width="100%" height="360px" radius="lg" />
          </div>
        </div>
      </div>
    );
  }

  if (onboarding && !onboarding.marketplaceEligible) {
    return (
      <div className={styles.page}>
        <div className={`lenny-container ${styles.wrapper}`}>
          <MarketplaceEligibilityLock onboarding={onboarding} isAm={isAm} />
        </div>
      </div>
    );
  }

  if (loadError || !job) {
    return (
      <div className={styles.page}>
        <div className={`lenny-container ${styles.wrapper}`}>
          <ProblemAlert
            error={loadError ?? new Error('Open job request not found.')}
            fallbackTitle={isAm ? 'የስራ ዝርዝርን መጫን አልተቻለም' : 'Unable to load job details'}
            action={
              <div className={styles.cardActions}>
                <Button size="sm" variant="secondary" onClick={() => void loadJobDetail()}>
                  {isAm ? 'እንደገና ሞክር' : 'Retry'}
                </Button>
                <Link
                  to="/provider/jobs"
                  className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                >
                  {isAm ? 'ወደ ስራዎች ተመለስ' : 'Back to Open Jobs'}
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const categoryLabel = resolveCategoryPath(job.categoryId, categories, language);

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link to="/provider" className={styles.breadcrumbLink}>
            {isAm ? 'መነሻ' : 'Home'}
          </Link>
          <span aria-hidden="true">›</span>
          <Link to="/provider/jobs" className={styles.breadcrumbLink}>
            {isAm ? 'ክፍት ስራዎች' : 'Find Jobs'}
          </Link>
          <span aria-hidden="true">›</span>
          <span className={styles.breadcrumbCurrent}>{categoryLabel}</span>
        </nav>

        {/* Top Header Card */}
        <Card padding="lg">
          <div className={styles.headerRow}>
            <div className={styles.headerMain}>
              <div className={styles.readinessBadges}>
                <span className={styles.categoryChip}>{categoryLabel}</span>
                <Badge tone="success">{isAm ? 'ክፍት ለሀሳቦች' : 'Open for Proposals'}</Badge>
                {job.urgency ? (
                  <Badge tone={getProviderStatusTone(job.urgency)}>{job.urgency}</Badge>
                ) : null}
              </div>
              <h1 className={styles.pageTitle}>
                {isAm ? `${categoryLabel} — ክፍት የስራ ጥያቄ` : `${categoryLabel} — Open Job Request`}
              </h1>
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

            <div className={styles.headerActions}>
              <Button
                variant="secondary"
                size="md"
                isLoading={isOpeningChat}
                onClick={() => void handleMessageCustomer()}
              >
                {isAm ? 'ለደንበኛ መልዕክት ላክ' : 'Message Customer'}
              </Button>
            </div>
          </div>
        </Card>

        {chatError ? <ProblemAlert error={chatError} /> : null}

        {/* 68 / 32 Detail Layout */}
        <div className={styles.detailLayout68_32}>
          <div className={styles.mainColumn}>
            <Card padding="lg">
              <div className={styles.formStack}>
                <h2 className={styles.sectionHeading}>
                  {isAm ? 'የስራ መረጃ' : 'Job Information'}
                </h2>

                <div className={styles.descriptionQuote}>{job.description}</div>

                <div className={styles.privacyNoticeBox}>
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path
                      d="M10 2.5L4 5.2V9.8C4 13.7 6.55 17.2 10 18.2C13.45 17.2 16 13.7 16 9.8V5.2L10 2.5Z"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>
                    {isAm
                      ? 'ትክክለኛ የመንገድ አድራሻ እና የደንበኛ ስልክ ቁጥር ቀጠሮ እስኪረጋገጥ ድረስ ተደብቀው ይቆያሉ።'
                      : 'Exact street address and customer phone remain hidden until a Booking is confirmed for the selected provider.'}
                  </span>
                </div>

                <div className={styles.wellsGrid2}>
                  <div className={styles.infoWell}>
                    <span className={styles.wellLabel}>
                      {isAm ? 'የአገልግሎት ዘርፍ' : 'Service Category'}
                    </span>
                    <span className={styles.wellValue}>{categoryLabel}</span>
                  </div>
                  <div className={styles.infoWell}>
                    <span className={styles.wellLabel}>
                      {isAm ? 'አጠቃላይ የአገልግሎት አካባቢ' : 'General Service Area'}
                    </span>
                    <span className={styles.wellValue}>{job.generalArea}</span>
                    <span className={styles.wellHint}>
                      {isAm ? 'አዲስ አበባ' : 'Exact address unlocked after booking'}
                    </span>
                  </div>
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
                      {isAm ? 'የደንበኛ የሚጠበቅ በጀት' : "Customer's Expected Budget"}
                    </span>
                    <span className={styles.wellPrice}>
                      {formatProviderBudget(job.budgetMin, job.budgetMax, isAm)}
                    </span>
                  </div>
                </div>

                {job.specialInstructions ? (
                  <div className={styles.infoWell}>
                    <span className={styles.wellLabel}>
                      {isAm ? 'ተጨማሪ መመሪያዎች' : 'Additional Instructions'}
                    </span>
                    <p className={styles.cardBodyText}>{job.specialInstructions}</p>
                  </div>
                ) : null}

                <div className={styles.formStack}>
                  <h3 className={styles.cardTitle}>
                    {isAm
                      ? `ተያያዥ የምርመራ ፎቶዎች (${job.attachments.length})`
                      : `Diagnostic Photo Attachments (${job.attachments.length})`}
                  </h3>
                  <ProviderAttachmentList attachments={job.attachments} isAm={isAm} />
                </div>
              </div>
            </Card>
          </div>

          <aside className={styles.stickySidebar}>
            <ProposalSubmissionForm
              requestId={job.requestId}
              existingProposal={existingProposal}
              service={service}
              isAm={isAm}
            />

            <Card padding="md">
              <div className={styles.formStack}>
                <h2 className={styles.cardTitle}>
                  {isAm ? 'ስለዚህ ስራ ጥያቄ አለዎት?' : 'Questions about this job?'}
                </h2>
                <p className={styles.sectionSubtext}>
                  {isAm
                    ? 'ስለ መድረክ ደንቦች ወይም ስለ ጥያቄው እርዳታ ከፈለጉ የLENNY እርዳታ ማዕከልን ይጎብኙ።'
                    : 'Visit our platform support desk if you need help with safety standards or request policy.'}
                </p>
                <Link
                  to="/support"
                  className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                >
                  {isAm ? 'እርዳታ እና ድጋፍ' : 'Help & Support'}
                </Link>
              </div>
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}
