import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type {
  CategoryResponse,
  ProviderInvitationResponse,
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
import { ProviderReadinessBanner } from './components/ProviderReadinessBanner';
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
 * Provider Direct Invitation Detail (`/provider/invitations/:invitationId`)
 * matching `docs/screens/provider/provider-proposals-invitations.md`.
 * Accepting a `PENDING` invitation transitions state to `ACCEPTED` ONLY and unlocks
 * the separate formal Proposal form (never creates a Booking or Proposal automatically).
 */
export function ProviderInvitationDetailPage() {
  const { invitationId = '' } = useParams<{ invitationId: string }>();
  const { language } = useLanguage();
  const { httpClient, session } = useAuthSession();
  const navigate = useNavigate();
  const service = useMemo(() => createProviderWorkspaceService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const [onboarding, setOnboarding] = useState<ProviderOnboardingStatusResponse | null>(null);
  const [invitation, setInvitation] = useState<ProviderInvitationResponse | null>(null);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const [actionError, setActionError] = useState<unknown>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isAccepting, setIsAccepting] = useState(false);
  const [isDeclining, setIsDeclining] = useState(false);
  const [isOpeningChat, setIsOpeningChat] = useState(false);

  const trackedProposals = useTrackedProviderProposals(session.user?.id);
  const existingProposal = useMemo(
    () =>
      invitation
        ? trackedProposals.find((p) => p.requestId === invitation.requestId) ?? null
        : null,
    [invitation, trackedProposals],
  );

  const loadInvitation = useCallback(
    async (signal?: AbortSignal) => {
      if (!invitationId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setLoadError(null);
      try {
        const [onboardingRes, invitationRes, categoriesRes] = await Promise.all([
          service.getOnboarding(signal),
          service.getInvitation(invitationId, signal),
          service.getCategories(signal).catch(() => []),
        ]);
        if (signal?.aborted) return;

        setOnboarding(onboardingRes);
        setInvitation(invitationRes);
        setCategories(categoriesRes.filter((c) => c.active));
        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(err);
        setIsLoading(false);
      }
    },
    [invitationId, service],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadInvitation(controller.signal);
    return () => controller.abort();
  }, [loadInvitation]);

  const isEligible = Boolean(
    onboarding?.marketplaceEligible && onboarding.accountStatus === 'ACTIVE',
  );

  const handleAcceptInvitation = async () => {
    if (!invitation || !isEligible || isAccepting || isDeclining) return;
    setActionError(null);
    setStatusNotice(null);
    setIsAccepting(true);
    try {
      const res = await service.acceptInvitation(invitation.invitationId);
      setInvitation((prev) => (prev ? { ...prev, invitationStatus: res.status } : prev));
      setStatusNotice(
        isAm
          ? 'ፍላጎትዎ ተመዝግቧል። ይህ ገና የዋጋ ሀሳብ ወይም ቀጠሮ አይፈጥርም — ደንበኛው ቀጠሮ እንዲያረጋግጥ ከታች መደበኛ የዋጋ ሀሳብ ያቅርቡ።'
          : 'Interest accepted. This does not create a Proposal or Booking yet — submit your formal ETB quote below so the customer can confirm a Booking.',
      );
    } catch (err) {
      setActionError(err);
    } finally {
      setIsAccepting(false);
    }
  };

  const handleDeclineInvitation = async () => {
    if (!invitation || isAccepting || isDeclining) return;
    setActionError(null);
    setStatusNotice(null);
    setIsDeclining(true);
    try {
      const res = await service.declineInvitation(invitation.invitationId);
      setInvitation((prev) => (prev ? { ...prev, invitationStatus: res.status } : prev));
      setStatusNotice(
        isAm ? 'ቀጥታ ግብዣውን ውድቅ አድርገዋል።' : 'You declined this direct invitation.',
      );
    } catch (err) {
      setActionError(err);
    } finally {
      setIsDeclining(false);
    }
  };

  const handleMessageCustomer = async () => {
    if (!invitation || isOpeningChat) return;
    setActionError(null);
    setIsOpeningChat(true);
    try {
      const conv = await service.openConversation({ requestId: invitation.requestId });
      navigate(`/messages/${encodeURIComponent(conv.id)}`);
    } catch (err) {
      setActionError(err);
      setIsOpeningChat(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div
          className={`lenny-container ${styles.wrapper}`}
          role="status"
          aria-label="Loading invitation details"
        >
          <Skeleton width="260px" height="20px" radius="sm" />
          <Skeleton width="380px" height="40px" radius="md" />
          <div className={styles.detailLayout68_32}>
            <Skeleton width="100%" height="420px" radius="lg" />
            <Skeleton width="100%" height="320px" radius="lg" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !invitation) {
    return (
      <div className={styles.page}>
        <div className={`lenny-container ${styles.wrapper}`}>
          <ProblemAlert
            error={loadError ?? new Error('Invitation not found.')}
            fallbackTitle={
              isAm ? 'የቀጥታ ግብዣውን መጫን አልተቻለም' : 'Unable to load direct invitation'
            }
            action={
              <div className={styles.cardActions}>
                <Button size="sm" variant="secondary" onClick={() => void loadInvitation()}>
                  {isAm ? 'እንደገና ሞክር' : 'Retry'}
                </Button>
                <Link
                  to="/provider/proposals"
                  className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                >
                  {isAm ? 'ወደ ግብዣዎች ተመለስ' : 'Back to Invitations'}
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const categoryLabel = resolveCategoryPath(
    invitation.categoryId,
    categories,
    language,
    isAm ? 'ቀጥታ ግብዣ' : 'Direct Invitation',
  );
  const isPending = invitation.invitationStatus === 'PENDING';
  const isAccepted = invitation.invitationStatus === 'ACCEPTED';

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link to="/provider" className={styles.breadcrumbLink}>
            {isAm ? 'መነሻ' : 'Home'}
          </Link>
          <span aria-hidden="true">›</span>
          <Link to="/provider/proposals" className={styles.breadcrumbLink}>
            {isAm ? 'ግብዣዎች እና ሀሳቦች' : 'Proposals & Invitations'}
          </Link>
          <span aria-hidden="true">›</span>
          <span className={styles.breadcrumbCurrent}>{categoryLabel}</span>
        </nav>

        {onboarding ? <ProviderReadinessBanner onboarding={onboarding} isAm={isAm} /> : null}

        <Card padding="lg">
          <div className={styles.headerRow}>
            <div className={styles.headerMain}>
              <div className={styles.readinessBadges}>
                <span className={styles.categoryChip}>{categoryLabel}</span>
                <Badge tone={getProviderStatusTone(invitation.invitationStatus)}>
                  {invitation.invitationStatus}
                </Badge>
                {invitation.urgency ? (
                  <Badge tone={getProviderStatusTone(invitation.urgency)}>
                    {invitation.urgency}
                  </Badge>
                ) : null}
              </div>
              <h1 className={styles.pageTitle}>
                {isAm ? 'የቀጥታ አገልግሎት ግብዣ' : 'Direct Service Invitation'}
              </h1>
              <p className={styles.metaRow}>
                <span>
                  {invitation.generalArea}, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}
                </span>
                <span>·</span>
                <span>
                  {isAm ? 'የተላከው: ' : 'Invited: '}
                  {formatProviderDateTime(invitation.createdAt, isAm)}
                </span>
              </p>
            </div>

            {isAccepted ? (
              <div className={styles.headerActions}>
                <Button
                  size="md"
                  variant="secondary"
                  isLoading={isOpeningChat}
                  onClick={() => void handleMessageCustomer()}
                >
                  {isAm ? 'ለደንበኛ መልዕክት ላክ' : 'Message Customer'}
                </Button>
              </div>
            ) : null}
          </div>
        </Card>

        {actionError ? <ProblemAlert error={actionError} /> : null}
        {statusNotice ? (
          <div className={styles.successBanner} role="status">
            <span>{statusNotice}</span>
          </div>
        ) : null}

        <div className={styles.detailLayout68_32}>
          <div className={styles.mainColumn}>
            <Card padding="lg">
              <div className={styles.formStack}>
                <h2 className={styles.sectionHeading}>
                  {isAm ? 'የግብዣ ዝርዝር' : 'Invitation Details'}
                </h2>
                <div className={styles.descriptionQuote}>{invitation.description}</div>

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
                      ? 'የደንበኛ ትክክለኛ አድራሻ እና ስልክ ቁጥር ሀሳብዎ ተቀባይነት አግኝቶ ቀጠሮ ሲረጋገጥ ብቻ ይታያሉ።'
                      : 'Customer exact street address and phone number remain protected and unlock only after Booking confirmation.'}
                  </span>
                </div>

                <div className={styles.wellsGrid2}>
                  <div className={styles.infoWell}>
                    <span className={styles.wellLabel}>
                      {isAm ? 'አጠቃላይ አካባቢ' : 'General Service Area'}
                    </span>
                    <span className={styles.wellValue}>{invitation.generalArea}</span>
                  </div>
                  <div className={styles.infoWell}>
                    <span className={styles.wellLabel}>
                      {isAm ? 'የተመረጠ ጊዜ' : 'Preferred Schedule'}
                    </span>
                    <span className={styles.wellValue}>
                      {formatScheduleWindow(
                        invitation.preferredDate,
                        invitation.preferredStartTime,
                        invitation.preferredEndTime,
                        isAm,
                      )}
                    </span>
                  </div>
                  <div className={styles.infoWell}>
                    <span className={styles.wellLabel}>
                      {isAm ? 'የደንበኛ በጀት ግምት' : 'Estimated Budget'}
                    </span>
                    <span className={styles.wellPrice}>
                      {formatProviderBudget(invitation.budgetMin, invitation.budgetMax, isAm)}
                    </span>
                  </div>
                </div>

                {invitation.specialInstructions ? (
                  <div className={styles.infoWell}>
                    <span className={styles.wellLabel}>
                      {isAm ? 'ልዩ መመሪያዎች' : 'Special Instructions'}
                    </span>
                    <p className={styles.cardBodyText}>{invitation.specialInstructions}</p>
                  </div>
                ) : null}

                <div className={styles.formStack}>
                  <h3 className={styles.cardTitle}>
                    {isAm
                      ? `ተያያዥ ፋይሎች (${invitation.attachments.length})`
                      : `Request Attachments (${invitation.attachments.length})`}
                  </h3>
                  <ProviderAttachmentList attachments={invitation.attachments} isAm={isAm} />
                </div>
              </div>
            </Card>
          </div>

          <aside className={styles.stickySidebar}>
            {isPending ? (
              <Card padding="lg">
                <div className={styles.formStack}>
                  <h2 className={styles.cardTitle}>
                    {isAm ? 'ለቀጥታ ግብዣው ምላሽ ይስጡ' : 'Respond to Direct Invitation'}
                  </h2>
                  <p className={styles.sectionSubtext}>
                    {isAm
                      ? 'ግብዣውን መቀበል ፍላጎትዎን ብቻ ያመለክታል። ቀጥሎ መደበኛ የዋጋ ሀሳብ ማቅረብ ያስፈልጋል።'
                      : 'Accepting this invitation expresses interest only and unlocks the formal proposal form. No booking is created yet.'}
                  </p>
                  <Button
                    variant="primary"
                    size="md"
                    fullWidth
                    disabled={!isEligible || isDeclining}
                    isLoading={isAccepting}
                    onClick={() => void handleAcceptInvitation()}
                  >
                    {isAm ? 'ግብዣውን ተቀበል (ፍላጎት አሳይ)' : 'Accept Invitation (Express Interest)'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="md"
                    fullWidth
                    disabled={isAccepting}
                    isLoading={isDeclining}
                    onClick={() => void handleDeclineInvitation()}
                  >
                    {isAm ? 'ግብዣውን አትቀበል' : 'Decline Invitation'}
                  </Button>
                </div>
              </Card>
            ) : isAccepted ? (
              <ProposalSubmissionForm
                requestId={invitation.requestId}
                existingProposal={existingProposal}
                service={service}
                isAm={isAm}
                disabled={!isEligible}
              />
            ) : (
              <Card padding="lg">
                <div className={styles.formStack}>
                  <h2 className={styles.cardTitle}>
                    {isAm ? 'ግብዣው ተዘግቷል' : 'Invitation Closed'}
                  </h2>
                  <p className={styles.sectionSubtext}>
                    {isAm
                      ? `ይህ ግብዣ በአሁኑ ጊዜ ${invitation.invitationStatus} ሁኔታ ላይ ነው።`
                      : `This direct invitation is currently ${invitation.invitationStatus}.`}
                  </p>
                  <Link
                    to="/provider/proposals"
                    className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                  >
                    {isAm ? 'ወደ ሁሉም ግብዣዎች ተመለስ' : 'Back to Proposals & Invitations'}
                  </Link>
                </div>
              </Card>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
