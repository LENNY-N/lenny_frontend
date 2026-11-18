import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { formatEtb } from '@/api/money';
import type {
  CustomerOnboardingStatusResponse,
  CustomerServiceRequestResponse,
  PostingFeePaymentResponse,
  PostingFeeStatusResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  type BadgeTone,
  Button,
  Card,
  getButtonClassName,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { CustomerReadinessBanner } from './components/CustomerReadinessBanner';
import { createCustomerRequestsService } from './customerRequestsService';
import styles from './RequestPages.module.css';

function getTxTone(status: PostingFeeStatusResponse['transactionStatus']): BadgeTone {
  switch (status) {
    case 'SUCCESSFUL':
      return 'success';
    case 'PENDING':
      return 'warning';
    case 'FAILED':
      return 'danger';
    default:
      return 'neutral';
  }
}

/**
 * Posting Fee Initiation & Authoritative Server Polling (`/customer/requests/:requestId/posting-fee`).
 * Displays server-configured `amount` + `currency`, handles `REDIRECT` / `DISPLAY_INSTRUCTIONS` / `NONE`,
 * polls `GET .../posting-fee` with backoff, and NEVER calls webhook endpoints or fabricates success.
 */
export function CustomerPostingFeePage() {
  const { requestId = '' } = useParams<{ requestId: string }>();
  const { language } = useLanguage();
  const { httpClient } = useAuthSession();
  const service = useMemo(() => createCustomerRequestsService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const [onboarding, setOnboarding] = useState<CustomerOnboardingStatusResponse | null>(null);
  const [requestData, setRequestData] = useState<CustomerServiceRequestResponse | null>(null);
  const [feeStatus, setFeeStatus] = useState<PostingFeeStatusResponse | null>(null);
  const [paymentInit, setPaymentInit] = useState<PostingFeePaymentResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [isRequestingPublication, setIsRequestingPublication] = useState(false);
  const [isInitiatingPayment, setIsInitiatingPayment] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [isCheckingNow, setIsCheckingNow] = useState(false);

  const pollTimeoutRef = useRef<number | null>(null);
  const pollAttemptRef = useRef(0);

  const clearScheduledPoll = useCallback(() => {
    if (pollTimeoutRef.current !== null) {
      window.clearTimeout(pollTimeoutRef.current);
      pollTimeoutRef.current = null;
    }
  }, []);

  const loadInitial = useCallback(
    async (signal?: AbortSignal) => {
      if (!requestId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setLoadError(null);
      try {
        const [reqRes, feeRes, onboardingRes] = await Promise.all([
          service.getRequest(requestId, signal),
          service.getPostingFeeStatus(requestId, signal),
          service.getOnboarding(signal),
        ]);
        if (signal?.aborted) return;

        setRequestData(reqRes);
        setFeeStatus(feeRes);
        setOnboarding(onboardingRes);
        setIsPolling(
          !feeRes.published && feeRes.transactionStatus === 'PENDING',
        );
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
    void loadInitial(controller.signal);
    return () => {
      controller.abort();
      clearScheduledPoll();
    };
  }, [clearScheduledPoll, loadInitial]);

  const refreshFeeStatus = useCallback(async () => {
    if (!requestId) return;
    setIsCheckingNow(true);
    try {
      const nextStatus = await service.getPostingFeeStatus(requestId);
      setFeeStatus(nextStatus);
      if (nextStatus.published || nextStatus.transactionStatus === 'SUCCESSFUL') {
        setIsPolling(false);
        const latestReq = await service.getRequest(requestId).catch(() => null);
        if (latestReq) {
          setRequestData(latestReq);
        }
      } else if (nextStatus.transactionStatus === 'FAILED') {
        setIsPolling(false);
      }
    } catch (err) {
      setActionError(err);
      setIsPolling(false);
    } finally {
      setIsCheckingNow(false);
    }
  }, [requestId, service]);

  useEffect(() => {
    clearScheduledPoll();
    if (!isPolling || !requestId) return;
    if (feeStatus?.published || feeStatus?.transactionStatus === 'SUCCESSFUL') {
      setIsPolling(false);
      return;
    }

    // Gentle backoff starting at 350ms up to 3500ms so UI reflects confirmation promptly.
    const delayMs = Math.min(3500, 350 + pollAttemptRef.current * 450);
    pollTimeoutRef.current = window.setTimeout(() => {
      pollAttemptRef.current += 1;
      void refreshFeeStatus();
    }, delayMs);

    return () => clearScheduledPoll();
  }, [clearScheduledPoll, feeStatus, isPolling, refreshFeeStatus, requestId]);

  const handleRequestPublication = async () => {
    if (!requestId || isRequestingPublication) return;
    setActionError(null);
    setIsRequestingPublication(true);
    try {
      const updated = await service.requestPublication(requestId);
      setRequestData(updated);
      const updatedFee = await service.getPostingFeeStatus(requestId);
      setFeeStatus(updatedFee);
    } catch (err) {
      setActionError(err);
    } finally {
      setIsRequestingPublication(false);
    }
  };

  const handleInitiatePayment = async () => {
    if (!requestId || isInitiatingPayment) return;
    setActionError(null);
    setIsInitiatingPayment(true);
    try {
      const initiated = await service.initiatePostingFeePayment(requestId);
      setPaymentInit(initiated);
      setFeeStatus({
        requestId,
        paymentId: initiated.paymentId,
        amount: initiated.amount,
        currency: initiated.currency,
        paymentRequired: !initiated.published,
        published: initiated.published,
        transactionStatus: initiated.status,
      });
      if (!initiated.published && initiated.status !== 'FAILED') {
        pollAttemptRef.current = 0;
        setIsPolling(true);
      }
    } catch (err) {
      setActionError(err);
    } finally {
      setIsInitiatingPayment(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div
          className={`lenny-container ${styles.wrapper}`}
          role="status"
          aria-label="Loading posting fee status"
        >
          <Skeleton width="260px" height="20px" radius="sm" />
          <Skeleton width="320px" height="40px" radius="md" />
          <div className={styles.workspaceGrid}>
            <Skeleton width="100%" height="360px" radius="lg" />
            <Skeleton width="100%" height="320px" radius="lg" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !requestData || !feeStatus) {
    return (
      <div className={styles.page}>
        <div className={`lenny-container ${styles.wrapper}`}>
          <ProblemAlert
            error={loadError ?? new Error('Posting fee record not found.')}
            fallbackTitle={
              isAm ? 'የማስታወቂያ ክፍያ መረጃን መጫን አልተቻለም' : 'Unable to load posting fee details'
            }
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadInitial()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  const isPublished =
    feeStatus.published || feeStatus.transactionStatus === 'SUCCESSFUL' || requestData.published;
  const needsPublicationRequest = requestData.status === 'DRAFT' && !isPublished;
  const formattedFee = formatEtb(feeStatus.amount, feeStatus.currency);
  const nextAction = paymentInit?.nextAction ?? null;

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link to="/customer" className={styles.breadcrumbLink}>
            {isAm ? 'መነሻ' : 'Home'}
          </Link>
          <span aria-hidden="true">/</span>
          <Link to="/customer/jobs" className={styles.breadcrumbLink}>
            {isAm ? 'የእኔ ስራዎች' : 'My Jobs'}
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            to={`/customer/requests/${encodeURIComponent(requestId)}`}
            className={styles.breadcrumbLink}
          >
            {isAm ? 'የስራ ዝርዝር' : 'Job Request'}
          </Link>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>
            {isAm ? 'የማስታወቂያ ክፍያ' : 'Posting Fee'}
          </span>
        </nav>

        <header className={styles.pageHeader}>
          <div className={styles.headerCopy}>
            <div className={styles.titleRow}>
              <h1 className={styles.pageTitle}>
                {isAm ? 'የስራ ማስታወቂያ ክፍያ' : 'Job Posting Fee'}
              </h1>
              <Badge tone={isPublished ? 'success' : 'warning'}>
                {isPublished
                  ? isAm
                    ? 'ታትሟል · OPEN'
                    : 'Published · OPEN'
                  : requestData.status}
              </Badge>
            </div>
            <p className={styles.pageSubtitle}>
              {isAm
                ? 'ስራዎን በባለሙያዎች የስራ ዝርዝር ላይ ለማውጣት የአንድ ጊዜ የማስታወቂያ ክፍያን ያረጋግጡ።'
                : 'Complete the one-time posting fee so your job request publishes to matching Addis Ababa providers.'}
            </p>
          </div>
        </header>

        <CustomerReadinessBanner onboarding={onboarding} language={language} />

        <div className={styles.workspaceGrid}>
          <div className={styles.mainCol}>
            <Card padding="lg">
              <div className={styles.formStack}>
                <div className={styles.feeCardHeader}>
                  <h2 className={styles.sectionTitle}>
                    {isAm ? 'የክፍያ ሁኔታ' : 'Publication & Payment Status'}
                  </h2>
                  <Badge tone={getTxTone(feeStatus.transactionStatus)}>
                    {feeStatus.transactionStatus ?? (isAm ? 'አልተጀመረም' : 'NOT_INITIATED')}
                  </Badge>
                </div>

                {actionError ? (
                  <ProblemAlert
                    error={actionError}
                    fallbackTitle={
                      isAm ? 'የክፍያ እርምጃው አልተሳካም' : 'Posting fee action could not be completed'
                    }
                    action={
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          needsPublicationRequest
                            ? void handleRequestPublication()
                            : void handleInitiatePayment()
                        }
                      >
                        {isAm ? 'እንደገና ሞክር' : 'Retry'}
                      </Button>
                    }
                  />
                ) : null}

                <div className={styles.feeAmountBlock}>
                  <span className={styles.feeAmountLabel}>
                    {isAm ? 'በአገልጋዩ የተወሰነ የማስታወቂያ ክፍያ' : 'Server-Configured Posting Fee'}
                  </span>
                  <span className={`${styles.feeAmountValue} lenny-tabular-nums`}>
                    {formattedFee}
                  </span>
                  <span className={styles.fieldHint}>
                    {isAm
                      ? 'የአገልግሎት በጀትዎ አሁን አይከፈልም፤ የመጨረሻው የስራ ዋጋ ከባለሙያው ሀሳብ ጋር ይስማማል።'
                      : 'Your estimated service budget is not charged now. Only the posting fee is paid to publish this request.'}
                  </span>
                </div>

                {isPublished ? (
                  <div className={styles.publishedSuccessBox} role="status">
                    <h3 className={styles.publishedTitle}>
                      {isAm ? 'ስራዎ ታትሟል (Job Published)' : 'Job Published — Now OPEN'}
                    </h3>
                    <p className={styles.nextActionBody}>
                      {isAm
                        ? 'የማስታወቂያ ክፍያዎ በአገልጋዩ ተረጋግጧል። ብቁ የሆኑ ባለሙያዎች አሁን የዋጋ ሀሳቦችን መላክ ይችላሉ።'
                        : 'Payment verification succeeded on the server. Your job is now OPEN in the provider feed for matching professionals to submit proposals.'}
                    </p>
                    <div className={styles.feeActionRow}>
                      <Link
                        to={`/customer/requests/${encodeURIComponent(requestId)}`}
                        className={getButtonClassName({ variant: 'primary', size: 'md' })}
                      >
                        {isAm ? 'ስራውን እና ሀሳቦችን ይመልከቱ' : 'View Job & Proposals'}
                      </Link>
                      <Link
                        to="/customer/jobs"
                        className={getButtonClassName({ variant: 'secondary', size: 'md' })}
                      >
                        {isAm ? 'ወደ የእኔ ስራዎች' : 'Go to My Jobs'}
                      </Link>
                    </div>
                  </div>
                ) : needsPublicationRequest ? (
                  <div className={styles.nextActionBox}>
                    <h3 className={styles.nextActionTitle}>
                      {isAm ? 'የህትመት ጥያቄ ያስፈልጋል' : 'Ready to Request Publication'}
                    </h3>
                    <p className={styles.nextActionBody}>
                      {isAm
                        ? 'ይህ ስራ አሁንም በረቂቅ (DRAFT) ሁኔታ ላይ ነው። ክፍያ ከመጀመርዎ በፊት ወደ ክፍያ መጠበቂያ ያሸጋግሩት።'
                        : 'This job is currently in DRAFT. Request publication to move it to AWAITING_POSTING_FEE before initiating payment.'}
                    </p>
                    <div className={styles.feeActionRow}>
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        isLoading={isRequestingPublication}
                        onClick={() => void handleRequestPublication()}
                      >
                        {isAm ? 'ለህትመት ጠይቅ' : 'Request Publication'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    {paymentInit ? (
                      <div className={styles.nextActionBox} aria-live="polite">
                        <h3 className={styles.nextActionTitle}>
                          {nextAction?.type === 'REDIRECT'
                            ? isAm
                              ? 'ወደ ክፍያ ገጽ ይቀጥሉ'
                              : 'Complete Checkout Externally'
                            : nextAction?.type === 'DISPLAY_INSTRUCTIONS'
                              ? isAm
                                ? 'የክፍያ መመሪያዎች'
                                : 'Follow Payment Instructions'
                              : isAm
                                ? 'የክፍያ ማረጋገጫ በሂደት ላይ'
                                : 'Payment Verification In Progress'}
                        </h3>

                        {nextAction?.type === 'REDIRECT' && nextAction.url ? (
                          <>
                            <p className={styles.nextActionBody}>
                              {isAm
                                ? 'ክፍያውን ለማጠናቀቅ የክፍያ መግቢያውን ይክፈቱ። መመለስ ብቻውን ማረጋገጫ አይደለም፤ ይህ ገጽ ሁኔታውን በራሱ ያረጋግጣል።'
                                : 'Open the payment provider checkout in a new tab. Redirecting back is not payment proof—this screen polls the server until confirmed.'}
                            </p>
                            <div className={styles.feeActionRow}>
                              <a
                                href={nextAction.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={getButtonClassName({ variant: 'primary', size: 'md' })}
                              >
                                {isAm ? 'የክፍያ ገጽ ክፈት' : 'Open Payment Checkout'}
                              </a>
                            </div>
                          </>
                        ) : nextAction?.type === 'DISPLAY_INSTRUCTIONS' ? (
                          <p className={styles.nextActionBody}>
                            {nextAction.instructions ??
                              (isAm
                                ? 'በክፍያ አቅራቢው መመሪያ መሠረት ክፍያውን ያጠናቅቁ።'
                                : 'Complete the payment instructions shown by your provider.')}
                          </p>
                        ) : (
                          <p className={styles.nextActionBody}>
                            {isAm
                              ? 'ክፍያ ተጀምሯል፤ አገልጋዩ ማረጋገጫ እስኪያገኝ ድረስ ሁኔታውን በራስ-ሰር እየፈተሸ ነው።'
                              : 'Payment initiated and awaiting provider confirmation. Status updates automatically as the server verifies the transaction.'}
                          </p>
                        )}
                      </div>
                    ) : null}

                    {feeStatus.transactionStatus === 'FAILED' ? (
                      <div className={styles.warningCallout} role="alert">
                        <p className={styles.warningTitle}>
                          {isAm ? 'ክፍያው አልተሳካም' : 'Previous payment attempt failed'}
                        </p>
                        <p className={styles.warningDesc}>
                          {isAm
                            ? 'የማስታወቂያ ክፍያውን እንደገና መሞከር ይችላሉ።'
                            : 'You can initiate a fresh posting fee payment attempt below.'}
                        </p>
                      </div>
                    ) : null}

                    <div className={styles.mobileSummaryStrip}>
                      <div className={styles.summaryRow}>
                        <span className={styles.summaryKey}>
                          {isAm ? 'የሚከፈል መጠን' : 'Posting Fee Due'}
                        </span>
                        <span className={`${styles.summaryVal} lenny-tabular-nums`}>
                          {formattedFee}
                        </span>
                      </div>
                    </div>

                    <div className={styles.feeActionRow}>
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        isLoading={isInitiatingPayment}
                        onClick={() => void handleInitiatePayment()}
                      >
                        {feeStatus.transactionStatus === 'PENDING'
                          ? isAm
                            ? 'ክፍያውን እንደገና ቀጥል'
                            : 'Pay Posting Fee / Resume'
                          : isAm
                            ? `የማስታወቂያ ክፍያ ክፈል (${formattedFee})`
                            : `Pay Posting Fee (${formattedFee})`}
                      </Button>

                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        isLoading={isCheckingNow}
                        onClick={() => void refreshFeeStatus()}
                      >
                        {isAm ? 'ሁኔታውን አሁን አረጋግጥ' : 'Check Status Now'}
                      </Button>

                      {isPolling ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setIsPolling(false)}
                        >
                          {isAm ? 'ራስ-ሰር ፍተሻን አቁም' : 'Pause Auto-Check'}
                        </Button>
                      ) : feeStatus.transactionStatus === 'PENDING' ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            pollAttemptRef.current = 0;
                            setIsPolling(true);
                          }}
                        >
                          {isAm ? 'ራስ-ሰር ፍተሻን ቀጥል' : 'Resume Auto-Check'}
                        </Button>
                      ) : null}
                    </div>
                  </>
                )}

                <div className={styles.formActions}>
                  <Link
                    to={`/customer/requests/${encodeURIComponent(requestId)}/edit`}
                    className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                  >
                    {isAm ? 'ጥያቄውን አርም' : 'Edit Job Details'}
                  </Link>
                  <Link
                    to={`/customer/requests/${encodeURIComponent(requestId)}`}
                    className={getButtonClassName({ variant: 'ghost', size: 'sm' })}
                  >
                    {isAm ? 'ወደ ጥያቄ ዝርዝር' : 'Back to Request'}
                  </Link>
                </div>
              </div>
            </Card>
          </div>

          <aside className={styles.sideCol} aria-label="Job and fee summary">
            <Card padding="md">
              <h2 className={styles.sidebarTitle}>
                {isAm ? 'የክፍያ ዝርዝር' : 'Cost Breakdown'}
              </h2>
              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>
                  {isAm ? 'የስራ ማስታወቂያ ክፍያ' : 'Job Posting Fee'}
                </span>
                <span className={`${styles.summaryVal} lenny-tabular-nums`}>{formattedFee}</span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>
                  {isAm ? 'የአገልግሎት በጀት (ግምት)' : 'Est. Service Budget'}
                </span>
                <span className={`${styles.summaryVal} lenny-tabular-nums`}>
                  {requestData.budgetMin !== null || requestData.budgetMax !== null
                    ? `${requestData.budgetMin !== null ? formatEtb(requestData.budgetMin) : '—'} – ${requestData.budgetMax !== null ? formatEtb(requestData.budgetMax) : '—'}`
                    : '—'}
                </span>
              </div>
              <div className={styles.dueRow}>
                <span className={styles.dueLabel}>
                  {isAm ? 'አሁን የሚከፈል' : 'Due Now'}
                </span>
                <span className={`${styles.dueValue} lenny-tabular-nums`}>
                  {isPublished ? formatEtb(0) : formattedFee}
                </span>
              </div>
              <div className={styles.sidebarDivider} />
              <p className={styles.sectionSubtitle}>
                {isAm
                  ? 'ማስታወሻ፡ የስራው ሙሉ ክፍያ ከባለሙያው ጋር በቀረበው ሀሳብ መሠረት ይስማማል።'
                  : 'Your service budget is not collected here. Final pricing is agreed via the chosen provider proposal.'}
              </p>
            </Card>

            <Card padding="md">
              <h2 className={styles.sidebarTitle}>
                {isAm ? 'የስራ ማጠቃለያ' : 'Request Summary'}
              </h2>
              <p className={styles.nextActionBody}>{requestData.description}</p>
              <div className={styles.sidebarDivider} />
              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>{isAm ? 'አካባቢ' : 'Service Area'}</span>
                <span className={styles.summaryVal}>{requestData.generalArea}</span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>{isAm ? 'ቀን' : 'Preferred Date'}</span>
                <span className={`${styles.summaryVal} lenny-tabular-nums`}>
                  {requestData.preferredDate}
                </span>
              </div>
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}
