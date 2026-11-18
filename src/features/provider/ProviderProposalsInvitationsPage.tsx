import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { formatEtb } from '@/api/money';
import type {
  CategoryResponse,
  PageResponse,
  ProposalResponse,
  ProviderInvitationResponse,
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
import { ProviderReadinessBanner } from './components/ProviderReadinessBanner';
import {
  formatProviderBudget,
  formatProviderDateOnly,
  formatProviderDateTime,
  getProviderStatusTone,
  resolveCategoryPath,
} from './providerFormatters';
import {
  saveTrackedProposal,
  useTrackedProviderProposals,
} from './providerProposalStore';
import { createProviderWorkspaceService } from './providerWorkspaceService';
import styles from './ProviderWorkspace.module.css';

type ProposalsTab = 'invitations' | 'pending-proposals' | 'closed';

/**
 * Provider Direct Invitations & Proposals (`/provider/proposals`)
 * matching Figma Page 12 (`2130:4376`) and `docs/screens/provider/provider-proposals-invitations.md`.
 */
export function ProviderProposalsInvitationsPage() {
  const { language } = useLanguage();
  const { httpClient, session } = useAuthSession();
  const navigate = useNavigate();
  const service = useMemo(() => createProviderWorkspaceService(httpClient), [httpClient]);
  const isAm = language === 'AM';
  const accountId = session.user?.id;

  const trackedProposals = useTrackedProviderProposals(accountId);

  const [onboarding, setOnboarding] = useState<ProviderOnboardingStatusResponse | null>(null);
  const [invitations, setInvitations] = useState<ProviderInvitationResponse[]>([]);
  const [invitationsPageMeta, setInvitationsPageMeta] =
    useState<PageResponse<ProviderInvitationResponse> | null>(null);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);

  const [activeTab, setActiveTab] = useState<ProposalsTab>('invitations');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [expandedProposalIds, setExpandedProposalIds] = useState<Record<string, boolean>>({});
  const [confirmingWithdrawId, setConfirmingWithdrawId] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [onboardingRes, invitationsRes, categoriesRes] = await Promise.all([
          service.getOnboarding(signal),
          service.listInvitations({ page: 0, size: 20 }, signal),
          service.getCategories(signal).catch(() => []),
        ]);
        if (signal?.aborted) return;

        setOnboarding(onboardingRes);
        setInvitations(invitationsRes.items);
        setInvitationsPageMeta(invitationsRes);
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
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const isEligible = Boolean(onboarding?.marketplaceEligible && onboarding.accountStatus === 'ACTIVE');

  const openInvitations = useMemo(
    () =>
      invitations.filter(
        (inv) => inv.invitationStatus === 'PENDING' || inv.invitationStatus === 'ACCEPTED',
      ),
    [invitations],
  );
  const closedInvitations = useMemo(
    () =>
      invitations.filter(
        (inv) =>
          inv.invitationStatus === 'DECLINED' ||
          inv.invitationStatus === 'WITHDRAWN' ||
          inv.invitationStatus === 'EXPIRED',
      ),
    [invitations],
  );
  const pendingProposals = useMemo(
    () => trackedProposals.filter((p) => p.status === 'PENDING'),
    [trackedProposals],
  );
  const closedProposals = useMemo(
    () => trackedProposals.filter((p) => p.status !== 'PENDING'),
    [trackedProposals],
  );

  const matchesSearchAndStatus = useCallback(
    (text: string, status: string) => {
      if (statusFilter !== 'ALL' && status !== statusFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return text.toLowerCase().includes(q);
    },
    [searchQuery, statusFilter],
  );

  const filteredInvitations = useMemo(
    () =>
      openInvitations.filter((inv) =>
        matchesSearchAndStatus(
          `${inv.description} ${inv.generalArea} ${resolveCategoryPath(inv.categoryId, categories, language)}`,
          inv.invitationStatus,
        ),
      ),
    [categories, language, matchesSearchAndStatus, openInvitations],
  );

  const filteredPendingProposals = useMemo(
    () =>
      pendingProposals.filter((p) =>
        matchesSearchAndStatus(`${p.providerMessage} ${p.expectedTimeline} ${p.requestId}`, p.status),
      ),
    [matchesSearchAndStatus, pendingProposals],
  );

  const filteredClosedProposals = useMemo(
    () =>
      closedProposals.filter((p) =>
        matchesSearchAndStatus(`${p.providerMessage} ${p.expectedTimeline} ${p.requestId}`, p.status),
      ),
    [closedProposals, matchesSearchAndStatus],
  );

  const filteredClosedInvitations = useMemo(
    () =>
      closedInvitations.filter((inv) =>
        matchesSearchAndStatus(`${inv.description} ${inv.generalArea}`, inv.invitationStatus),
      ),
    [closedInvitations, matchesSearchAndStatus],
  );

  const handleDeclineInvitation = async (invitationId: string) => {
    if (busyId) return;
    setActionError(null);
    setBusyId(invitationId);
    try {
      const res = await service.declineInvitation(invitationId);
      setInvitations((prev) =>
        prev.map((item) =>
          item.invitationId === invitationId ? { ...item, invitationStatus: res.status } : item,
        ),
      );
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleWithdrawProposal = async (proposal: ProposalResponse) => {
    if (busyId) return;
    setActionError(null);
    setBusyId(proposal.id);
    try {
      const updated = await service.withdrawProposal(proposal.id);
      saveTrackedProposal(accountId, updated);
      setConfirmingWithdrawId(null);
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenConversation = async (requestId: string) => {
    if (busyId) return;
    setActionError(null);
    setBusyId(`conv-${requestId}`);
    try {
      const conv = await service.openConversation({ requestId });
      navigate(`/messages/${encodeURIComponent(conv.id)}`);
    } catch (err) {
      setActionError(err);
      setBusyId(null);
    }
  };

  const handleLoadMoreInvitations = async () => {
    if (!invitationsPageMeta?.hasNext || isLoadingMore) return;
    setActionError(null);
    setIsLoadingMore(true);
    try {
      const res = await service.listInvitations({
        page: invitationsPageMeta.page + 1,
        size: invitationsPageMeta.size,
      });
      setInvitations((prev) => [...prev, ...res.items]);
      setInvitationsPageMeta(res);
    } catch (err) {
      setActionError(err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const toggleExpand = (proposalId: string) => {
    setExpandedProposalIds((prev) => ({
      ...prev,
      [proposalId]: !(prev[proposalId] ?? true),
    }));
  };

  const renderProposalCard = (proposal: ProposalResponse) => {
    const isExpanded = expandedProposalIds[proposal.id] ?? true;
    const isConfirming = confirmingWithdrawId === proposal.id;
    return (
      <article key={proposal.id} className={styles.jobCard}>
        <div className={styles.formStack}>
          <div className={styles.cardTopRow}>
            <div className={styles.readinessBadges}>
              <span className={styles.categoryChip}>
                {isAm ? 'የዋጋ ሀሳብ' : 'Submitted Proposal'}
              </span>
              <Badge tone={getProviderStatusTone(proposal.status)}>{proposal.status}</Badge>
            </div>
            <div className={styles.cardActions}>
              <span className={styles.wellPrice}>{formatEtb(proposal.proposedPrice)}</span>
              <Button size="sm" variant="ghost" onClick={() => toggleExpand(proposal.id)}>
                {isExpanded
                  ? isAm
                    ? 'ዝርዝር ደብቅ'
                    : 'Hide Proposal Terms'
                  : isAm
                    ? 'ዝርዝር አሳይ'
                    : 'Show Proposal Terms'}
              </Button>
            </div>
          </div>

          {isExpanded ? (
            <div className={styles.termsPanel}>
              <div className={styles.termsMetricsGrid}>
                <div>
                  <p className={styles.wellLabel}>{isAm ? 'የቀረበ ዋጋ' : 'Proposed Rate'}</p>
                  <p className={styles.wellValue}>
                    {formatEtb(proposal.proposedPrice)} {isAm ? 'ጠቅላላ' : 'Total'}
                  </p>
                </div>
                <div>
                  <p className={styles.wellLabel}>
                    {isAm ? 'የሚጠበቅ ጊዜ' : 'Estimated Timeline'}
                  </p>
                  <p className={styles.wellValue}>{proposal.expectedTimeline}</p>
                </div>
                <div>
                  <p className={styles.wellLabel}>{isAm ? 'የቀረበበት ቀን' : 'Submitted'}</p>
                  <p className={styles.wellValue}>
                    {formatProviderDateTime(proposal.createdAt, isAm)}
                  </p>
                </div>
              </div>

              <div>
                <p className={styles.wellLabel}>{isAm ? 'የሀሳብ መልዕክት' : 'Cover Note'}</p>
                <p className={styles.cardBodyText}>{proposal.providerMessage}</p>
              </div>

              {proposal.conditions ? (
                <div>
                  <p className={styles.wellLabel}>
                    {isAm ? 'ተጨማሪ ሁኔታዎች' : 'Additional Conditions'}
                  </p>
                  <p className={styles.cardBodyText}>{proposal.conditions}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          {proposal.status === 'PENDING' && isConfirming ? (
            <div className={styles.withdrawConfirmBox} role="region" aria-label="Withdraw warning">
              <p className={styles.withdrawConfirmText}>
                {isAm
                  ? 'ማስጠንቀቂያ: ሀሳብዎን ከሰረዙ በኋላ እንደገና ማቅረብ አይቻልም።'
                  : 'Warning: Resubmission after withdrawal is not available for this request.'}
              </p>
              <div className={styles.cardActions}>
                <Button
                  size="sm"
                  variant="danger"
                  isLoading={busyId === proposal.id}
                  onClick={() => void handleWithdrawProposal(proposal)}
                >
                  {isAm ? 'መሰረዝን አረጋግጥ' : 'Confirm Withdraw'}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busyId === proposal.id}
                  onClick={() => setConfirmingWithdrawId(null)}
                >
                  {isAm ? 'ተመለስ' : 'Cancel'}
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        <div className={styles.cardFooter}>
          <span className={styles.fieldHint}>
            {proposal.status === 'PENDING'
              ? isAm
                ? 'የደንበኛ ውሳኔ በመጠባበቅ ላይ።'
                : 'Awaiting customer decision. Proposals become bookings only once accepted.'
              : proposal.withdrawnAt
                ? `${isAm ? 'ተሰርዟል: ' : 'Withdrawn: '}${formatProviderDateTime(proposal.withdrawnAt, isAm)}`
                : `${isAm ? 'ተዘምኗል: ' : 'Updated: '}${formatProviderDateTime(proposal.updatedAt, isAm)}`}
          </span>

          <div className={styles.cardActions}>
            <Button
              size="sm"
              variant="secondary"
              isLoading={busyId === `conv-${proposal.requestId}`}
              onClick={() => void handleOpenConversation(proposal.requestId)}
            >
              {isAm ? 'ለደንበኛ መልዕክት ላክ' : 'Message Customer'}
            </Button>
            {proposal.status === 'PENDING' && !isConfirming ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirmingWithdrawId(proposal.id)}
              >
                {isAm ? 'ሀሳብ ሰርዝ' : 'Withdraw Proposal'}
              </Button>
            ) : null}
          </div>
        </div>
      </article>
    );
  };

  const acceptedProposalsCount = trackedProposals.filter((p) => p.status === 'ACCEPTED').length;

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link to="/provider" className={styles.breadcrumbLink}>
            {isAm ? 'መነሻ' : 'Provider Dashboard'}
          </Link>
          <span aria-hidden="true">›</span>
          <span className={styles.breadcrumbCurrent}>
            {isAm ? 'ግብዣዎች እና ሀሳቦች' : 'My Proposals & Invitations'}
          </span>
        </nav>

        <header className={styles.headerRow}>
          <div className={styles.headerMain}>
            <h1 className={styles.pageTitle}>
              {isAm ? 'ግብዣዎች እና የዋጋ ሀሳቦች' : 'My Proposals & Invitations'}
            </h1>
            <p className={styles.pageSubtitle}>
              {isAm
                ? 'ቀጥታ የደንበኛ ግብዣዎችን ይመልሱ እና የላኳቸውን የዋጋ ሀሳቦች ይከታተሉ።'
                : 'Respond to direct customer invitations and track your submitted ETB proposals.'}
            </p>
          </div>
          <Link
            to="/provider/jobs"
            className={getButtonClassName({ variant: 'primary', size: 'md' })}
          >
            {isAm ? 'ክፍት ስራዎችን ያግኙ' : 'Find Jobs'}
          </Link>
        </header>

        {isLoading ? (
          <div className={styles.skeletonStack} role="status" aria-label="Loading proposals and invitations">
            <div className={styles.kpiGrid4}>
              <Skeleton width="100%" height="92px" radius="lg" />
              <Skeleton width="100%" height="92px" radius="lg" />
              <Skeleton width="100%" height="92px" radius="lg" />
              <Skeleton width="100%" height="92px" radius="lg" />
            </div>
            <Skeleton width="100%" height="220px" radius="lg" />
          </div>
        ) : loadError ? (
          <ProblemAlert
            error={loadError}
            fallbackTitle={
              isAm ? 'ግብዣዎችን እና ሀሳቦችን መጫን አልተቻለም' : 'Unable to load invitations & proposals'
            }
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadData()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        ) : (
          <>
            {onboarding ? <ProviderReadinessBanner onboarding={onboarding} isAm={isAm} /> : null}

            {/* KPI Summary Row */}
            <div className={styles.kpiGrid4}>
              <div className={styles.kpiCard}>
                <div>
                  <p className={styles.kpiLabel}>
                    {isAm ? 'ክፍት ግብዣዎች' : 'Direct Invitations'}
                  </p>
                  <p className={styles.kpiValue}>{openInvitations.length}</p>
                </div>
                <span className={styles.kpiIconBox} aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <rect
                      x="3"
                      y="4.5"
                      width="14"
                      height="11"
                      rx="2"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <path
                      d="M3.8 6L10 10.5L16.2 6"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </div>

              <div className={styles.kpiCard}>
                <div>
                  <p className={styles.kpiLabel}>
                    {isAm ? 'በመጠባበቅ ላይ ያሉ ሀሳቦች' : 'Pending Proposals'}
                  </p>
                  <p className={styles.kpiValue}>{pendingProposals.length}</p>
                </div>
                <span className={styles.kpiIconBox} aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.6" />
                    <path
                      d="M10 6.5V10L12.5 11.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </div>

              <div className={styles.kpiCard}>
                <div>
                  <p className={styles.kpiLabel}>
                    {isAm ? 'የተቀበሉ ሀሳቦች' : 'Accepted Proposals'}
                  </p>
                  <p className={styles.kpiValue}>{acceptedProposalsCount}</p>
                </div>
                <span className={styles.kpiIconBox} aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path
                      d="M5 10.5L8.5 14L15 7"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              </div>

              <div className={styles.kpiCard}>
                <div>
                  <p className={styles.kpiLabel}>
                    {isAm ? 'የገበያ ብቁነት' : 'Marketplace Eligibility'}
                  </p>
                  <p className={styles.kpiValue}>
                    {isEligible ? (isAm ? 'ብቁ' : 'Eligible') : onboarding?.verificationStatus ?? 'PENDING'}
                  </p>
                </div>
                <span className={styles.kpiIconBox} aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path
                      d="M10 2.8L4.5 5.3V9.7C4.5 13.4 6.8 16.8 10 17.8C13.2 16.8 15.5 13.4 15.5 9.7V5.3L10 2.8Z"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                  </svg>
                </span>
              </div>
            </div>

            {actionError ? <ProblemAlert error={actionError} /> : null}

            {/* Segmented Tabs */}
            <div className={styles.tabsBar}>
              <div
                className={styles.tabList}
                role="tablist"
                aria-label={isAm ? 'የሀሳቦች እና ግብዣዎች ትሮች' : 'Proposals and invitations tabs'}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'invitations'}
                  className={`${styles.tabButton} ${
                    activeTab === 'invitations' ? styles.tabButtonActive : ''
                  }`.trim()}
                  onClick={() => setActiveTab('invitations')}
                >
                  <span>{isAm ? 'ግብዣዎች' : 'Invitations'}</span>
                  <span className={styles.tabCount}>{openInvitations.length}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'pending-proposals'}
                  className={`${styles.tabButton} ${
                    activeTab === 'pending-proposals' ? styles.tabButtonActive : ''
                  }`.trim()}
                  onClick={() => setActiveTab('pending-proposals')}
                >
                  <span>{isAm ? 'ንቁ / በመጠባበቅ ላይ ያሉ ሀሳቦች' : 'Active / Pending Proposals'}</span>
                  <span className={styles.tabCount}>{pendingProposals.length}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'closed'}
                  className={`${styles.tabButton} ${
                    activeTab === 'closed' ? styles.tabButtonActive : ''
                  }`.trim()}
                  onClick={() => setActiveTab('closed')}
                >
                  <span>{isAm ? 'የተቀበሉ / የተዘጉ' : 'Accepted / Closed'}</span>
                  <span className={styles.tabCount}>
                    {closedProposals.length + closedInvitations.length}
                  </span>
                </button>
              </div>
            </div>

            <div className={styles.filterBar}>
              <input
                type="search"
                className={styles.searchControl}
                aria-label={isAm ? 'ግብዣዎችን ወይም ሀሳቦችን ይፈልጉ' : 'Search invitations or proposals'}
                placeholder={
                  isAm
                    ? 'በርዕስ፣ ክፍለ ከተማ ወይም መልዕክት ይፈልጉ...'
                    : 'Search by description, sub-city, or cover note...'
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <select
                className={styles.selectControl}
                aria-label={isAm ? 'በሁኔታ አጣራ' : 'Filter by status'}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">{isAm ? 'ሁሉም ሁኔታዎች' : 'All Statuses'}</option>
                <option value="PENDING">{isAm ? 'በመጠባበቅ ላይ' : 'Pending'}</option>
                <option value="ACCEPTED">{isAm ? 'ተቀባይነት ያገኘ' : 'Accepted'}</option>
                <option value="DECLINED">{isAm ? 'ያልተቀበሉ' : 'Declined'}</option>
                <option value="WITHDRAWN">{isAm ? 'የተሰረዘ' : 'Withdrawn'}</option>
                <option value="REJECTED">{isAm ? 'ውድቅ የተደረገ' : 'Rejected'}</option>
              </select>
            </div>

            {/* Tab 1: Invitations */}
            {activeTab === 'invitations' ? (
              <section aria-label={isAm ? 'ቀጥታ ግብዣዎች' : 'Direct Invitations'}>
                {filteredInvitations.length === 0 ? (
                  <Card padding="lg">
                    <EmptyState
                      title={isAm ? 'ምንም ክፍት ግብዣ የለም' : 'No open direct invitations'}
                      description={
                        isAm
                          ? 'ደንበኞች በቀጥታ ሲጋብዙዎት እዚህ ዝርዝራቸውን ማየት እና መመለስ ይችላሉ።'
                          : 'Direct customer invitations addressed to you will appear here.'
                      }
                    />
                  </Card>
                ) : (
                  <div className={styles.formStack}>
                    {filteredInvitations.map((inv) => {
                      const categoryLabel = resolveCategoryPath(
                        inv.categoryId,
                        categories,
                        language,
                        isAm ? 'ቀጥታ ግብዣ' : 'Direct Invitation',
                      );
                      return (
                        <article key={inv.invitationId} className={styles.jobCard}>
                          <div className={styles.formStack}>
                            <div className={styles.cardTopRow}>
                              <div className={styles.readinessBadges}>
                                <span className={styles.categoryChip}>{categoryLabel}</span>
                                <Badge tone={getProviderStatusTone(inv.invitationStatus)}>
                                  {inv.invitationStatus}
                                </Badge>
                              </div>
                              <span className={styles.wellPrice}>
                                {formatProviderBudget(inv.budgetMin, inv.budgetMax, isAm)}
                              </span>
                            </div>

                            <div>
                              <h2 className={styles.cardTitle}>{inv.description}</h2>
                              <p className={styles.metaRow}>
                                <span>
                                  {inv.generalArea}, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}
                                </span>
                                <span>·</span>
                                <span>
                                  {isAm ? 'የተመረጠ ቀን: ' : 'Preferred Date: '}
                                  {formatProviderDateOnly(inv.preferredDate, isAm)}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className={styles.cardFooter}>
                            <span className={styles.fieldHint}>
                              {inv.invitationStatus === 'ACCEPTED'
                                ? isAm
                                  ? 'ፍላጎትዎ ተመዝግቧል፤ መደበኛ የዋጋ ሀሳብ ለማቅረብ ዝርዝሩን ይክፈቱ።'
                                  : 'Interest accepted. Open invitation detail to submit a formal proposal.'
                                : isAm
                                  ? 'ትክክለኛ አድራሻ የሚገለጸው ቀጠሮ ሲረጋገጥ ብቻ ነው።'
                                  : 'Exact street address unlocks only after booking confirmation.'}
                            </span>
                            <div className={styles.cardActions}>
                              {inv.invitationStatus === 'PENDING' ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={!isEligible || busyId === inv.invitationId}
                                  isLoading={busyId === inv.invitationId}
                                  onClick={() => void handleDeclineInvitation(inv.invitationId)}
                                >
                                  {isAm ? 'አትቀበል' : 'Decline'}
                                </Button>
                              ) : null}
                              <Link
                                to={`/provider/invitations/${encodeURIComponent(inv.invitationId)}`}
                                className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                              >
                                {inv.invitationStatus === 'ACCEPTED'
                                  ? isAm
                                    ? 'የዋጋ ሀሳብ አቅርብ'
                                    : 'Submit Proposal'
                                  : isAm
                                    ? 'ይመልከቱ እና ይመልሱ'
                                    : 'Review & Respond'}
                              </Link>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {invitationsPageMeta?.hasNext ? (
                  <div className={styles.paginationBar} style={{ marginTop: 'var(--space-4)' }}>
                    <span className={styles.paginationMeta}>
                      {isAm
                        ? `${invitations.length} ከ ${invitationsPageMeta.totalItems} ግብዣዎች`
                        : `Showing ${invitations.length} of ${invitationsPageMeta.totalItems} invitations`}
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      isLoading={isLoadingMore}
                      onClick={() => void handleLoadMoreInvitations()}
                    >
                      {isAm ? 'ተጨማሪ ግብዣዎችን ጫን' : 'Load More Invitations'}
                    </Button>
                  </div>
                ) : null}
              </section>
            ) : null}

            {/* Tab 2: Active / Pending Proposals */}
            {activeTab === 'pending-proposals' ? (
              <section aria-label={isAm ? 'በመጠባበቅ ላይ ያሉ ሀሳቦች' : 'Active / Pending Proposals'}>
                {filteredPendingProposals.length === 0 ? (
                  <Card padding="lg">
                    <EmptyState
                      title={isAm ? 'ምንም በመጠባበቅ ላይ ያለ ሀሳብ የለም' : 'No pending proposals yet'}
                      description={
                        isAm
                          ? 'ለክፍት ስራዎች ወይም ለተቀበሏቸው ግብዣዎች ያቀረቧቸው የዋጋ ሀሳቦች እዚህ ይታያሉ።'
                          : 'Proposals you submit on open jobs or accepted invitations appear here.'
                      }
                      action={
                        <Link
                          to="/provider/jobs"
                          className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                        >
                          {isAm ? 'ክፍት ስራዎችን ያስሱ' : 'Browse Open Jobs'}
                        </Link>
                      }
                    />
                  </Card>
                ) : (
                  <div className={styles.formStack}>
                    {filteredPendingProposals.map(renderProposalCard)}
                  </div>
                )}
              </section>
            ) : null}

            {/* Tab 3: Accepted / Closed */}
            {activeTab === 'closed' ? (
              <section aria-label={isAm ? 'የተቀበሉ እና የተዘጉ' : 'Accepted / Closed'}>
                {filteredClosedProposals.length === 0 && filteredClosedInvitations.length === 0 ? (
                  <Card padding="lg">
                    <EmptyState
                      title={isAm ? 'ምንም የተዘጋ መዝገብ የለም' : 'No closed proposals or invitations yet'}
                      description={
                        isAm
                          ? 'ተቀባይነት ያገኙ፣ የተሰረዙ ወይም ውድቅ የተደረጉ ሀሳቦች እና ግብዣዎች እዚህ ይመዘገባሉ።'
                          : 'Accepted, withdrawn, rejected, or declined records appear here.'
                      }
                    />
                  </Card>
                ) : (
                  <div className={styles.formStack}>
                    {filteredClosedProposals.map(renderProposalCard)}
                    {filteredClosedInvitations.map((inv) => (
                      <article key={inv.invitationId} className={styles.jobCard}>
                        <div className={styles.cardTopRow}>
                          <span className={styles.categoryChip}>
                            {isAm ? 'የተዘጋ ግብዣ' : 'Closed Invitation'}
                          </span>
                          <Badge tone={getProviderStatusTone(inv.invitationStatus)}>
                            {inv.invitationStatus}
                          </Badge>
                        </div>
                        <h2 className={styles.cardTitle}>{inv.description}</h2>
                        <div className={styles.cardFooter}>
                          <span className={styles.fieldHint}>
                            {inv.generalArea}, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}
                          </span>
                          <Link
                            to={`/provider/invitations/${encodeURIComponent(inv.invitationId)}`}
                            className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                          >
                            {isAm ? 'ዝርዝር ይመልከቱ' : 'View Detail'}
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
