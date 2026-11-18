import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { formatEtb } from '@/api/money';
import type {
  CategoryResponse,
  CustomerProposalResponse,
  CustomerServiceRequestResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  type BadgeTone,
  Button,
  Card,
  EmptyState,
  getButtonClassName,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { ProviderAvatar } from '@/features/marketplace/components/ProviderAvatar';
import {
  formatPricingSummaryDisplay,
  getProviderShortCode,
} from '@/features/marketplace/utils';
import { ProtectedAttachmentRow } from '@/features/requests/components/RequestAttachmentUploader';
import { createCustomerRequestsService } from '@/features/requests/customerRequestsService';
import { formatCategoryPath } from '@/features/requests/formValidation';
import { ConfirmBookingModal } from './ConfirmBookingModal';
import { createCustomerProposalsService } from './customerProposalsService';
import styles from './CustomerJobsProposals.module.css';

function getStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'OPEN':
    case 'ACCEPTED':
      return 'success';
    case 'PROVIDER_SELECTED':
      return 'brand';
    case 'AWAITING_POSTING_FEE':
    case 'PENDING':
      return 'warning';
    case 'CANCELLED':
    case 'REJECTED':
    case 'DECLINED':
    case 'WITHDRAWN':
    case 'EXPIRED':
      return 'danger';
    default:
      return 'neutral';
  }
}

function formatBudgetRange(req: CustomerServiceRequestResponse): string {
  if (req.budgetMin !== null && req.budgetMax !== null) {
    return `${formatEtb(req.budgetMin)} – ${formatEtb(req.budgetMax)}`;
  }
  if (req.budgetMin !== null) {
    return `From ${formatEtb(req.budgetMin)}`;
  }
  if (req.budgetMax !== null) {
    return `Up to ${formatEtb(req.budgetMax)}`;
  }
  return 'Not specified';
}

/**
 * Customer Service Request Detail & Proposals Review (`/customer/requests/:requestId`)
 * matching Figma Page 8 (`2130:3017`) proposal comparison & scheduling modal flow.
 */
export function CustomerRequestDetailPage() {
  const { requestId = '' } = useParams<{ requestId: string }>();
  const { language } = useLanguage();
  const { httpClient } = useAuthSession();
  const navigate = useNavigate();
  const requestsService = useMemo(() => createCustomerRequestsService(httpClient), [httpClient]);
  const proposalsService = useMemo(() => createCustomerProposalsService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const [requestData, setRequestData] = useState<CustomerServiceRequestResponse | null>(null);
  const [proposals, setProposals] = useState<CustomerProposalResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);

  const [isCancellingRequest, setIsCancellingRequest] = useState(false);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [messagingProviderId, setMessagingProviderId] = useState<string | null>(null);
  const [expandedProposalIds, setExpandedProposalIds] = useState<Record<string, boolean>>({});
  const [acceptingProposal, setAcceptingProposal] = useState<CustomerProposalResponse | null>(null);

  const loadDetail = useCallback(
    async (signal?: AbortSignal) => {
      if (!requestId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setLoadError(null);
      try {
        const [reqRes, propsRes, catRes] = await Promise.all([
          requestsService.getRequest(requestId, signal),
          proposalsService.listRequestProposals(requestId, signal),
          requestsService.getCategories(signal).catch(() => []),
        ]);
        if (signal?.aborted) return;

        setRequestData(reqRes);
        setProposals(propsRes);
        setCategories(catRes.filter((c) => c.active));

        const initialExpanded: Record<string, boolean> = {};
        if (propsRes[0]) {
          initialExpanded[propsRes[0].proposal.id] = true;
        }
        setExpandedProposalIds(initialExpanded);
        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(err);
        setIsLoading(false);
      }
    },
    [proposalsService, requestId, requestsService],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDetail(controller.signal);
    return () => controller.abort();
  }, [loadDetail]);

  const handleCancelRequest = async () => {
    if (!requestData || isCancellingRequest) return;
    setActionError(null);
    setIsCancellingRequest(true);
    try {
      const updated = await requestsService.cancelRequest(requestData.id);
      setRequestData(updated);
    } catch (err) {
      setActionError(err);
    } finally {
      setIsCancellingRequest(false);
    }
  };

  const handleRejectProposal = async (proposalId: string) => {
    if (rejectingId) return;
    setActionError(null);
    setRejectingId(proposalId);
    try {
      const updated = await proposalsService.rejectProposal(proposalId);
      setProposals((prev) =>
        prev.map((entry) =>
          entry.proposal.id === proposalId ? { ...entry, proposal: updated } : entry,
        ),
      );
    } catch (err) {
      setActionError(err);
    } finally {
      setRejectingId(null);
    }
  };

  const handleMessageProvider = async (providerId: string) => {
    if (!requestData || messagingProviderId) return;
    setActionError(null);
    setMessagingProviderId(providerId);
    try {
      const conversation = await proposalsService.openConversation({
        requestId: requestData.id,
        counterpartAccountId: providerId,
      });
      navigate(`/messages/${encodeURIComponent(conversation.id)}`);
    } catch (err) {
      setActionError(err);
      setMessagingProviderId(null);
    }
  };

  const toggleExpandProposal = (proposalId: string) => {
    setExpandedProposalIds((prev) => ({ ...prev, [proposalId]: !prev[proposalId] }));
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div
          className={`lenny-container ${styles.wrapper}`}
          role="status"
          aria-label="Loading request details and proposals"
        >
          <Skeleton width="280px" height="20px" radius="sm" />
          <Skeleton width="340px" height="40px" radius="md" />
          <div className={styles.detailGrid}>
            <Skeleton width="100%" height="440px" radius="lg" />
            <Skeleton width="100%" height="440px" radius="lg" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !requestData) {
    return (
      <div className={styles.page}>
        <div className={`lenny-container ${styles.wrapper}`}>
          <ProblemAlert
            error={loadError ?? new Error('Service request not found.')}
            fallbackTitle={
              isAm ? 'የስራ ጥያቄውን መጫን አልተቻለም' : 'Unable to load service request details'
            }
            action={
              <div className={styles.cardActions}>
                <Button size="sm" variant="secondary" onClick={() => void loadDetail()}>
                  {isAm ? 'እንደገና ሞክር' : 'Retry'}
                </Button>
                <Link
                  to="/customer/jobs"
                  className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                >
                  {isAm ? 'ወደ የእኔ ስራዎች' : 'Back to My Jobs'}
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const categoryLabel =
    categories.length > 0
      ? formatCategoryPath(categories, requestData.categoryId, language)
      : requestData.categoryId;

  const canEdit =
    requestData.status === 'DRAFT' || requestData.status === 'AWAITING_POSTING_FEE';
  const canPayPostingFee =
    requestData.type === 'JOB_POSTING' &&
    (requestData.status === 'DRAFT' || requestData.status === 'AWAITING_POSTING_FEE');
  const canCancel =
    requestData.status === 'DRAFT' ||
    requestData.status === 'AWAITING_POSTING_FEE' ||
    requestData.status === 'OPEN';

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
          <span className={styles.breadcrumbCurrent}>
            {isAm ? 'የጥያቄ ዝርዝር' : 'Request Details'}
          </span>
        </nav>

        <header className={styles.headerRow}>
          <div>
            <div className={styles.badgeRow}>
              <Badge tone={getStatusTone(requestData.status)}>{requestData.status}</Badge>
              <Badge tone="neutral">
                {requestData.type === 'DIRECT_INVITATION'
                  ? isAm
                    ? 'ቀጥታ ግብዣ'
                    : 'Direct Invitation'
                  : isAm
                    ? 'የስራ ማስታወቂያ'
                    : 'Job Posting'}
              </Badge>
              {requestData.invitationStatus ? (
                <Badge tone={getStatusTone(requestData.invitationStatus)}>
                  {isAm ? 'የግብዣ ሁኔታ፡ ' : 'Invitation: '}
                  {requestData.invitationStatus}
                </Badge>
              ) : null}
            </div>
            <h1 className={styles.pageTitle}>{categoryLabel}</h1>
          </div>

          <div className={styles.cardActions}>
            {canEdit ? (
              <Link
                to={`/customer/requests/${encodeURIComponent(requestData.id)}/edit`}
                className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
              >
                {isAm ? 'ጥያቄውን አርም' : 'Edit Request'}
              </Link>
            ) : null}
            {canPayPostingFee ? (
              <Link
                to={`/customer/requests/${encodeURIComponent(requestData.id)}/posting-fee`}
                className={getButtonClassName({ variant: 'primary', size: 'sm' })}
              >
                {isAm ? 'የማስታወቂያ ክፍያ ይክፈሉ' : 'Pay Posting Fee'}
              </Link>
            ) : null}
            {canCancel ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                isLoading={isCancellingRequest}
                onClick={() => void handleCancelRequest()}
              >
                {isAm ? 'ጥያቄውን ሰርዝ' : 'Cancel Request'}
              </Button>
            ) : null}
          </div>
        </header>

        {actionError ? (
          <ProblemAlert
            error={actionError}
            fallbackTitle={
              isAm ? 'እርምጃውን ማጠናቀቅ አልተቻለም' : 'Unable to complete request action'
            }
          />
        ) : null}

        <div className={styles.detailGrid}>
          <div className={styles.detailStack}>
            <Card padding="lg">
              <div className={styles.detailStack}>
                <h2 className={styles.proposalsTitle}>
                  {isAm ? 'የስራ ዝርዝር' : 'Scope & Schedule'}
                </h2>
                <p className={styles.noteQuote}>{requestData.description}</p>

                <div className={styles.metaTable}>
                  <div className={styles.metaPair}>
                    <span className={styles.metaKey}>{isAm ? 'አካባቢ' : 'Service Area'}</span>
                    <span className={styles.metaVal}>
                      {requestData.generalArea}, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}
                    </span>
                  </div>
                  <div className={styles.metaPair}>
                    <span className={styles.metaKey}>{isAm ? 'የተመረጠ ቀን' : 'Preferred Date'}</span>
                    <span className={`${styles.metaVal} lenny-tabular-nums`}>
                      {requestData.preferredDate}
                    </span>
                  </div>
                  {requestData.preferredStartTime && requestData.preferredEndTime ? (
                    <div className={styles.metaPair}>
                      <span className={styles.metaKey}>
                        {isAm ? 'የተመረጠ ሰዓት' : 'Time Window'}
                      </span>
                      <span className={`${styles.metaVal} lenny-tabular-nums`}>
                        {requestData.preferredStartTime} – {requestData.preferredEndTime}
                      </span>
                    </div>
                  ) : null}
                  <div className={styles.metaPair}>
                    <span className={styles.metaKey}>{isAm ? 'ችኮላ' : 'Urgency'}</span>
                    <span className={styles.metaVal}>{requestData.urgency ?? 'NORMAL'}</span>
                  </div>
                  <div className={styles.metaPair}>
                    <span className={styles.metaKey}>
                      {isAm ? 'የተገመተ በጀት' : 'Expected Budget'}
                    </span>
                    <span className={`${styles.metaVal} lenny-tabular-nums`}>
                      {formatBudgetRange(requestData)}
                    </span>
                  </div>
                </div>

                <div className={styles.exactAddressBox}>
                  <span className={styles.noteHeading}>
                    {isAm ? 'ትክክለኛ የመንገድ አድራሻ (ለእርስዎ ብቻ የሚታይ)' : 'EXACT SERVICE LOCATION (OWNER VIEW)'}
                  </span>
                  <p className={styles.exactAddressText}>{requestData.exactLocation}</p>
                  <p className={styles.privacyHint}>
                    {isAm
                      ? 'ቀጠሮ እስኪረጋገጥ ድረስ ለባለሙያዎች አይጋራም።'
                      : 'Hidden from providers until a proposal is accepted and booking is CONFIRMED.'}
                  </p>
                </div>

                {requestData.specialInstructions ? (
                  <div>
                    <p className={styles.noteHeading}>
                      {isAm ? 'ተጨማሪ መመሪያዎች' : 'SPECIAL INSTRUCTIONS'}
                    </p>
                    <p className={styles.conditionsLine}>{requestData.specialInstructions}</p>
                  </div>
                ) : null}

                {requestData.attachments.length > 0 ? (
                  <div className={styles.detailStack}>
                    <p className={styles.noteHeading}>
                      {isAm ? 'የተያያዙ ፋይሎች' : 'DIAGNOSTIC ATTACHMENTS'}
                    </p>
                    {requestData.attachments.map((att) => (
                      <ProtectedAttachmentRow
                        key={att.id}
                        attachment={att}
                        language={language}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            </Card>
          </div>

          <section className={styles.proposalsPanel} aria-labelledby="proposals-heading">
            <div className={styles.proposalsHeader}>
              <div>
                <h2 id="proposals-heading" className={styles.proposalsTitle}>
                  {isAm ? 'የቀረቡ የዋጋ ሀሳቦች' : 'Received Proposals'}{' '}
                  <span className="lenny-tabular-nums">({proposals.length})</span>
                </h2>
                <p className={styles.proposalsSub}>
                  {isAm
                    ? 'የባለሙያዎችን ዋጋ፣ መልዕክት እና የጊዜ ሰሌዳ ያነጻጽሩ።'
                    : 'Compare provider bids, timelines, and conditions. Accepting a proposal schedules and confirms one Booking.'}
                </p>
              </div>
            </div>

            {proposals.length === 0 ? (
              <Card padding="lg">
                <EmptyState
                  title={isAm ? 'ገና ምንም የዋጋ ሀሳብ አልቀረበም' : 'No proposals received yet'}
                  description={
                    requestData.type === 'DIRECT_INVITATION'
                      ? isAm
                        ? 'የተጋበዘው ባለሙያ ግብዣውን ከተቀበለ በኋላ መደበኛ የዋጋ ሀሳብ እዚህ ይልካል።'
                        : 'Once the invited provider accepts interest, they will submit a formal proposal here.'
                      : requestData.published
                        ? isAm
                          ? 'ብቁ የሆኑ ባለሙያዎች ስራዎን እየገመገሙ ነው፤ ሀሳቦች ሲደርሱ እዚህ ይታያሉ።'
                          : 'Eligible local providers are reviewing your open job. Proposals will appear here as they arrive.'
                        : isAm
                          ? 'ባለሙያዎች ሀሳብ እንዲልኩ ስራውን በማስታወቂያ ክፍያ ያሳትሙ።'
                          : 'Complete your posting fee so your job becomes OPEN to receive provider proposals.'
                  }
                />
              </Card>
            ) : (
              proposals.map((entry) => {
                const { proposal, provider } = entry;
                const isExpanded =
                  proposals.length === 1 || Boolean(expandedProposalIds[proposal.id]);
                const shortCode = getProviderShortCode(provider.providerId);
                const photoUrl = provider.profilePhotoAvailable
                  ? `/api/v1/providers/${encodeURIComponent(provider.providerId)}/profile-photo`
                  : null;
                const isPending = proposal.status === 'PENDING';

                return (
                  <article key={proposal.id} className={styles.proposalCard}>
                    <div className={styles.proposalTop}>
                      <div className={styles.proposalProviderRow}>
                        <ProviderAvatar
                          provider={{
                            providerId: provider.providerId,
                            profilePhotoAvailable: provider.profilePhotoAvailable,
                            profilePhotoUrl: photoUrl,
                            categories: [],
                            serviceArea: provider.serviceArea,
                          }}
                          language={language}
                          size="md"
                          alt={`Provider ${shortCode}`}
                        />
                        <div>
                          <div className={styles.badgeRow}>
                            <h3 className={styles.proposalProviderName}>
                              {isAm ? 'ባለሙያ' : 'Skilled Specialist'}{' '}
                              <span className="lenny-tabular-nums">{shortCode}</span>
                            </h3>
                            <Badge tone={getStatusTone(proposal.status)}>{proposal.status}</Badge>
                          </div>
                          <p className={styles.proposalProviderMeta}>
                            {provider.serviceArea} ·{' '}
                            <span className="lenny-tabular-nums">
                              {provider.experienceYears} {isAm ? 'ዓመት ልምድ' : 'yrs experience'}
                            </span>{' '}
                            · {formatPricingSummaryDisplay(provider.pricingSummary)}
                          </p>
                        </div>
                      </div>

                      <div className={styles.proposalPriceBox}>
                        <span className={`${styles.bidAmount} lenny-tabular-nums`}>
                          {formatEtb(proposal.proposedPrice)}
                        </span>
                        <span className={styles.timelineText}>
                          {isAm ? 'የተገመተ ጊዜ፡ ' : 'Timeline: '}
                          {proposal.expectedTimeline}
                        </span>
                      </div>
                    </div>

                    {isExpanded ? (
                      <>
                        {provider.skills.length > 0 ? (
                          <div className={styles.skillsRow}>
                            {provider.skills.map((skill) => (
                              <span key={skill} className={styles.skillChip}>
                                {skill}
                              </span>
                            ))}
                          </div>
                        ) : null}

                        <div className={styles.noteWell}>
                          <span className={styles.noteHeading}>
                            {isAm ? 'የባለሙያው መልዕክት' : 'COVER NOTE & METHODOLOGY'}
                          </span>
                          <p className={styles.noteQuote}>{proposal.providerMessage}</p>
                          {proposal.conditions ? (
                            <p className={styles.conditionsLine}>
                              <strong>{isAm ? 'ተጨማሪ ሁኔታዎች፡ ' : 'Conditions: '}</strong>
                              {proposal.conditions}
                            </p>
                          ) : null}
                        </div>

                        <div className={styles.proposalFooter}>
                          <div className={styles.proposalSecondaryLinks}>
                            <Link
                              to={`/providers/${encodeURIComponent(
                                provider.providerId,
                              )}?requestId=${encodeURIComponent(requestData.id)}`}
                              className={getButtonClassName({ variant: 'ghost', size: 'sm' })}
                            >
                              {isAm ? 'መገለጫ ይመልከቱ' : 'View Profile'}
                            </Link>

                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              isLoading={messagingProviderId === provider.providerId}
                              onClick={() => void handleMessageProvider(provider.providerId)}
                            >
                              {isAm ? 'መልዕክት ላክ' : 'Message Provider'}
                            </Button>

                            {isPending ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                isLoading={rejectingId === proposal.id}
                                onClick={() => void handleRejectProposal(proposal.id)}
                              >
                                {isAm ? 'ሀሳቡን አትቀበል' : 'Decline Proposal'}
                              </Button>
                            ) : null}
                          </div>

                          <div className={styles.proposalPrimaryActions}>
                            {proposals.length > 1 ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => toggleExpandProposal(proposal.id)}
                              >
                                {isAm ? 'ሰብስብ' : 'Collapse'}
                              </Button>
                            ) : null}

                            {isPending ? (
                              <Button
                                type="button"
                                variant="primary"
                                size="md"
                                onClick={() => setAcceptingProposal(entry)}
                              >
                                {isAm ? 'ተቀበል እና ቀጠሮ አረጋግጥ' : 'Accept & Confirm Booking'}
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className={styles.proposalFooter}>
                        <span className={styles.conditionsLine}>{proposal.providerMessage}</span>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => toggleExpandProposal(proposal.id)}
                        >
                          {isAm ? 'ዝርዝር ክፈት' : 'Expand'}
                        </Button>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </section>
        </div>

        {acceptingProposal ? (
          <ConfirmBookingModal
            proposalItem={acceptingProposal}
            request={requestData}
            service={proposalsService}
            language={language}
            onClose={() => setAcceptingProposal(null)}
            onConfirmed={(bookingId) => {
              setAcceptingProposal(null);
              navigate(`/customer/bookings/${encodeURIComponent(bookingId)}`);
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
