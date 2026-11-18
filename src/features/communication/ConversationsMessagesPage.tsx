import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import type {
  BlockReasonCategory,
  BlockResponse,
  ConversationResponse,
  MessageResponse,
  PageResponse,
  ReportCategory,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  getButtonClassName,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { createCommunicationService } from './communicationService';
import styles from './ConversationsMessagesPage.module.css';

const BLOCK_REASONS: { value: BlockReasonCategory; labelEn: string; labelAm: string }[] = [
  { value: 'HARASSMENT', labelEn: 'Harassment', labelAm: 'ትንኮሳ' },
  { value: 'SAFETY', labelEn: 'Safety Concern', labelAm: 'የደህንነት ስጋት' },
  { value: 'SPAM', labelEn: 'Spam', labelAm: 'አይፈለጌ መልዕክት' },
  { value: 'OTHER', labelEn: 'Other', labelAm: 'ሌላ' },
];

const REPORT_CATEGORIES: { value: ReportCategory; labelEn: string; labelAm: string }[] = [
  { value: 'HARASSMENT', labelEn: 'Harassment', labelAm: 'ትንኮሳ' },
  { value: 'SAFETY', labelEn: 'Safety Concern', labelAm: 'የደህንነት ስጋት' },
  { value: 'SPAM', labelEn: 'Spam / Solicitation', labelAm: 'አይፈለጌ መልዕክት' },
  { value: 'FRAUD', labelEn: 'Fraud', labelAm: 'ማጭበርበር' },
  { value: 'INAPPROPRIATE_CONTENT', labelEn: 'Inappropriate Content', labelAm: 'ተገቢ ያልሆነ ይዘት' },
  { value: 'OTHER', labelEn: 'Other', labelAm: 'ሌላ' },
];

function shortId(id: string): string {
  return id.slice(0, 8);
}

function formatTime(iso: string, isAm: boolean): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * Shared Conversations & Messages Web Inbox (`/messages`, `/messages/:conversationId`).
 * Side-by-side 360px/fluid layout on `>=1024px`, single-pane list-to-thread drill-in on `<1024px`.
 */
export function ConversationsMessagesPage() {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const { language } = useLanguage();
  const { httpClient, session } = useAuthSession();
  const service = useMemo(() => createCommunicationService(httpClient), [httpClient]);
  const isAm = language === 'AM';
  const currentUserId = session.user?.id ?? '';
  const isProvider = Boolean(session.user?.roles.includes('SERVICE_PROVIDER'));

  const [conversations, setConversations] = useState<ConversationResponse[]>([]);
  const [convPageMeta, setConvPageMeta] = useState<PageResponse<ConversationResponse> | null>(null);
  const [blocks, setBlocks] = useState<BlockResponse[]>([]);
  const [isLoadingInbox, setIsLoadingInbox] = useState(true);
  const [inboxError, setInboxError] = useState<unknown>(null);

  const [activeConversation, setActiveConversation] = useState<ConversationResponse | null>(null);
  const [messages, setMessages] = useState<MessageResponse[]>([]);
  const [msgPageMeta, setMsgPageMeta] = useState<PageResponse<MessageResponse> | null>(null);
  const [isLoadingThread, setIsLoadingThread] = useState(false);
  const [isLoadingEarlier, setIsLoadingEarlier] = useState(false);
  const [threadError, setThreadError] = useState<unknown>(null);

  const [composerBody, setComposerBody] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [actionError, setActionError] = useState<unknown>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Block & Report panels
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);
  const [blockReason, setBlockReason] = useState<BlockReasonCategory>('OTHER');
  const [isUpdatingBlock, setIsUpdatingBlock] = useState(false);

  const [showReportForm, setShowReportForm] = useState(false);
  const [reportCategory, setReportCategory] = useState<ReportCategory>('HARASSMENT');
  const [reportDetails, setReportDetails] = useState('');
  const [reportValidation, setReportValidation] = useState<string | null>(null);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const composerId = useId();
  const blockReasonId = useId();
  const reportCatId = useId();
  const reportTextId = useId();

  const loadInbox = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoadingInbox(true);
      setInboxError(null);
      try {
        const [convPage, blockList] = await Promise.all([
          service.listConversations({ page: 0, size: 20 }, signal),
          service.listBlocks(signal),
        ]);
        if (signal?.aborted) return;
        setConversations(convPage.items);
        setConvPageMeta(convPage);
        setBlocks(blockList);
        setIsLoadingInbox(false);
      } catch (err) {
        if (signal?.aborted) return;
        setInboxError(err);
        setIsLoadingInbox(false);
      }
    },
    [service],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadInbox(controller.signal);
    return () => controller.abort();
  }, [loadInbox]);

  const loadThread = useCallback(
    async (targetId: string, signal?: AbortSignal) => {
      setIsLoadingThread(true);
      setThreadError(null);
      setActionError(null);
      setShowBlockConfirm(false);
      setShowReportForm(false);
      try {
        const [conv, msgPage] = await Promise.all([
          service.getConversation(targetId, signal),
          service.listMessages(targetId, { page: 0, size: 50 }, signal),
        ]);
        if (signal?.aborted) return;

        setActiveConversation(conv);
        setMessages(msgPage.items);
        setMsgPageMeta(msgPage);
        setIsLoadingThread(false);

        const hasUnreadFromPeer = msgPage.items.some(
          (m) => m.readAt === null && m.senderAccountId !== currentUserId,
        );
        if (hasUnreadFromPeer) {
          service
            .markConversationRead(targetId)
            .then(() => {
              const readStamp = new Date().toISOString();
              setMessages((prev) =>
                prev.map((m) =>
                  m.readAt === null && m.senderAccountId !== currentUserId
                    ? { ...m, readAt: readStamp }
                    : m,
                ),
              );
            })
            .catch(() => {
              // Non-fatal read receipt error
            });
        }
      } catch (err) {
        if (signal?.aborted) return;
        setThreadError(err);
        setIsLoadingThread(false);
      }
    },
    [currentUserId, service],
  );

  useEffect(() => {
    if (!conversationId) {
      setActiveConversation(null);
      setMessages([]);
      setMsgPageMeta(null);
      setThreadError(null);
      return;
    }
    const controller = new AbortController();
    void loadThread(conversationId, controller.signal);
    return () => controller.abort();
  }, [conversationId, loadThread]);

  const handleLoadMoreConversations = async () => {
    if (!convPageMeta?.hasNext) return;
    try {
      const nextPage = await service.listConversations({
        page: convPageMeta.page + 1,
        size: convPageMeta.size,
      });
      setConversations((prev) => [...prev, ...nextPage.items]);
      setConvPageMeta(nextPage);
    } catch (err) {
      setInboxError(err);
    }
  };

  const handleLoadEarlierMessages = async () => {
    if (!conversationId || !msgPageMeta?.hasNext || isLoadingEarlier) return;
    setIsLoadingEarlier(true);
    try {
      const nextPage = await service.listMessages(conversationId, {
        page: msgPageMeta.page + 1,
        size: msgPageMeta.size,
      });
      setMessages((prev) => [...prev, ...nextPage.items]);
      setMsgPageMeta(nextPage);
    } catch (err) {
      setActionError(err);
    } finally {
      setIsLoadingEarlier(false);
    }
  };

  const counterpartId = activeConversation
    ? activeConversation.customerId === currentUserId
      ? activeConversation.providerId
      : activeConversation.customerId
    : '';

  const isCounterpartBlocked = Boolean(
    counterpartId && blocks.some((b) => b.blockedAccountId === counterpartId),
  );
  const isThreadClosed = activeConversation?.state === 'CLOSED';
  const composerDisabled = isCounterpartBlocked || isThreadClosed || isSending;

  const handleSendMessage = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeConversation || composerDisabled) return;
    setComposerError(null);
    setActionError(null);

    const trimmed = composerBody.trim();
    if (trimmed.length < 1 || trimmed.length > 4000) {
      setComposerError(
        isAm
          ? 'መልዕክት ከ1 እስከ 4,000 ቁምፊዎች መሆን አለበት።'
          : 'Message must be between 1 and 4,000 characters.',
      );
      return;
    }

    setIsSending(true);
    try {
      const sent = await service.sendMessage(activeConversation.id, { body: trimmed });
      setMessages((prev) => [sent, ...prev]);
      setComposerBody('');
    } catch (err) {
      setActionError(err);
    } finally {
      setIsSending(false);
    }
  };

  const handleBlockCounterpart = async () => {
    if (!counterpartId || isUpdatingBlock) return;
    setActionError(null);
    setActionNotice(null);
    setIsUpdatingBlock(true);
    try {
      const created = await service.createBlock({
        blockedAccountId: counterpartId,
        reasonCategory: blockReason,
      });
      setBlocks((prev) => [
        created,
        ...prev.filter((b) => b.blockedAccountId !== created.blockedAccountId),
      ]);
      setShowBlockConfirm(false);
      setActionNotice(isAm ? 'ተጠቃሚው ታግዷል።' : 'User blocked.');
    } catch (err) {
      setActionError(err);
    } finally {
      setIsUpdatingBlock(false);
    }
  };

  const handleUnblockCounterpart = async () => {
    if (!counterpartId || isUpdatingBlock) return;
    setActionError(null);
    setActionNotice(null);
    setIsUpdatingBlock(true);
    try {
      await service.removeBlock(counterpartId);
      setBlocks((prev) => prev.filter((b) => b.blockedAccountId !== counterpartId));
      setActionNotice(
        isAm ? 'እገዳው ተነስቷል። መልዕክት መላክ ይችላሉ።' : 'User unblocked. Messaging is re-enabled.',
      );
    } catch (err) {
      setActionError(err);
    } finally {
      setIsUpdatingBlock(false);
    }
  };

  const handleSubmitReport = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeConversation || !counterpartId || isSubmittingReport) return;
    setReportValidation(null);
    setActionError(null);
    const trimmed = reportDetails.trim();
    if (trimmed.length < 5 || trimmed.length > 2000) {
      setReportValidation(
        isAm
          ? 'እባክዎ ቢያንስ 5 ቁምፊ ያለው ዝርዝር ያስገቡ።'
          : 'Please provide report details (5–2,000 characters).',
      );
      return;
    }

    setIsSubmittingReport(true);
    try {
      await service.createReport({
        reportedAccountId: counterpartId,
        category: reportCategory,
        description: trimmed,
        relatedEntityType: 'CONVERSATION',
        relatedEntityId: activeConversation.id,
      });
      setShowReportForm(false);
      setReportDetails('');
      setActionNotice(
        isAm ? 'የውይይት ሪፖርት ቀርቧል።' : 'Conversation report submitted for moderation review.',
      );
    } catch (err) {
      setActionError(err);
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const chronologicalMessages = useMemo(() => [...messages].reverse(), [messages]);

  const getConversationTitle = (conv: ConversationResponse): string => {
    if (conv.bookingId) {
      return isAm ? `ቀጠሮ #${shortId(conv.bookingId)}` : `Booking #${shortId(conv.bookingId)}`;
    }
    if (conv.requestId) {
      return isAm ? `ጥያቄ #${shortId(conv.requestId)}` : `Request #${shortId(conv.requestId)}`;
    }
    return isAm ? `ውይይት #${shortId(conv.id)}` : `Conversation #${shortId(conv.id)}`;
  };

  const getRelationshipTarget = (
    conv: ConversationResponse,
  ): { href: string; label: string } | null => {
    if (conv.bookingId) {
      return {
        href: isProvider
          ? `/provider/bookings/${encodeURIComponent(conv.bookingId)}`
          : `/customer/bookings/${encodeURIComponent(conv.bookingId)}`,
        label: isAm ? 'ቀጠሮውን ይመልከቱ' : 'View Booking',
      };
    }
    if (conv.requestId) {
      return {
        href: isProvider
          ? '/provider/proposals'
          : `/customer/requests/${encodeURIComponent(conv.requestId)}`,
        label: isAm ? 'ጥያቄውን ይመልከቱ' : 'View Request',
      };
    }
    return null;
  };

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <header className={styles.pageHeader}>
          <div>
            <h1 className={styles.pageTitle}>{isAm ? 'መልዕክቶች' : 'Messages'}</h1>
            <p className={styles.pageSubtitle}>
              {isAm
                ? 'ከአገልግሎት ጥያቄዎች፣ የዋጋ ሀሳቦች እና ቀጠሮዎች ጋር የተያያዙ ውይይቶችን ያስተዳድሩ።'
                : 'Coordinate service requests, proposals, and confirmed bookings directly.'}
            </p>
          </div>
        </header>

        {inboxError ? (
          <ProblemAlert
            error={inboxError}
            fallbackTitle={isAm ? 'ውይይቶችን መጫን አልተቻለም' : 'Unable to load conversations'}
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadInbox()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        ) : isLoadingInbox ? (
          <Card padding="lg">
            <div role="status" aria-label="Loading conversations">
              <Skeleton width="100%" height="360px" radius="lg" />
            </div>
          </Card>
        ) : conversations.length === 0 && !conversationId ? (
          <Card padding="lg">
            <EmptyState
              title={isAm ? 'ገና ምንም ውይይቶች የሉም' : 'No conversations yet'}
              description={
                isAm
                  ? 'ውይይቶች ከስራ ጥያቄዎች፣ ከቀረቡ የዋጋ ሀሳቦች ወይም ከተረጋገጡ ቀጠሮዎች ይከፈታሉ።'
                  : 'Conversations open from requests, proposals, or bookings when you message a counterpart.'
              }
              action={
                <Link
                  to={isProvider ? '/provider/jobs' : '/customer/jobs'}
                  className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                >
                  {isProvider
                    ? isAm
                      ? 'ስራዎችን ይመልከቱ'
                      : 'Browse Jobs'
                    : isAm
                      ? 'የእኔ ስራዎች'
                      : 'Go to My Jobs'}
                </Link>
              }
            />
          </Card>
        ) : (
          <div className={styles.inboxShell}>
            {/* Left 360px Thread List Pane */}
            <aside
              className={`${styles.threadListPane} ${
                conversationId ? styles.hiddenOnMobile : ''
              }`.trim()}
              aria-label={isAm ? 'የውይይት ዝርዝር' : 'Conversations list'}
            >
              <div className={styles.paneTopBar}>
                <h2 className={styles.paneTitle}>
                  {isAm ? 'ውይይቶች' : 'Inbox'}{' '}
                  <span className="lenny-tabular-nums">({conversations.length})</span>
                </h2>
              </div>

              <div className={styles.conversationList}>
                {conversations.map((conv) => {
                  const isActive = conv.id === conversationId;
                  return (
                    <Link
                      key={conv.id}
                      to={`/messages/${encodeURIComponent(conv.id)}`}
                      className={`${styles.conversationItem} ${
                        isActive ? styles.conversationItemActive : ''
                      }`.trim()}
                    >
                      <div className={styles.conversationTopRow}>
                        <span className={styles.conversationLabel}>
                          {getConversationTitle(conv)}
                        </span>
                        <Badge tone={conv.state === 'ACTIVE' ? 'success' : 'neutral'}>
                          {conv.state}
                        </Badge>
                      </div>
                      <span className={styles.conversationSub}>
                        {isProvider
                          ? isAm
                            ? 'ከደንበኛ ጋር ውይይት'
                            : 'Customer conversation'
                          : isAm
                            ? 'ከባለሙያ ጋር ውይይት'
                            : 'Provider conversation'}
                      </span>
                      <span className={styles.conversationTime}>
                        {formatTime(conv.lastActivityAt, isAm)}
                      </span>
                    </Link>
                  );
                })}
              </div>

              {convPageMeta?.hasNext ? (
                <div className={styles.loadMoreWrap}>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void handleLoadMoreConversations()}
                  >
                    {isAm ? 'ተጨማሪ ውይይቶችን ጫን' : 'Load More Conversations'}
                  </Button>
                </div>
              ) : null}
            </aside>

            {/* Right Active Thread Pane */}
            <section
              className={`${styles.threadPane} ${
                !conversationId ? styles.hiddenOnMobile : ''
              }`.trim()}
              aria-label={isAm ? 'ንቁ ውይይት' : 'Active conversation thread'}
            >
              {!conversationId ? (
                <div className={styles.emptyPane}>
                  <EmptyState
                    title={isAm ? 'ውይይት ይምረጡ' : 'Select a conversation'}
                    description={
                      isAm
                        ? 'መልዕክቶችን ለማንበብ እና ለመላክ ከግራ ዝርዝሩ አንድ ውይይት ይምረጡ።'
                        : 'Choose a thread from the left panel to review messages and reply.'
                    }
                  />
                </div>
              ) : isLoadingThread ? (
                <div style={{ padding: 'var(--space-6)' }} role="status" aria-label="Loading thread">
                  <Skeleton width="100%" height="320px" radius="lg" />
                </div>
              ) : threadError || !activeConversation ? (
                <div style={{ padding: 'var(--space-6)' }}>
                  <ProblemAlert
                    error={threadError ?? new Error('Conversation not found.')}
                    fallbackTitle={isAm ? 'ውይይቱን መጫን አልተቻለም' : 'Unable to open conversation'}
                    action={
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void loadThread(conversationId)}
                      >
                        {isAm ? 'እንደገና ሞክር' : 'Retry'}
                      </Button>
                    }
                  />
                </div>
              ) : (
                <>
                  <div className={styles.threadHeader}>
                    <div className={styles.threadHeaderLeft}>
                      <Link to="/messages" className={styles.mobileBackLink}>
                        ← {isAm ? 'ተመለስ' : 'Back'}
                      </Link>
                      <div>
                        <div className={styles.buttonRow} style={{ alignItems: 'center' }}>
                          <h2 className={styles.threadTitle}>
                            {getConversationTitle(activeConversation)}
                          </h2>
                          <Badge
                            tone={activeConversation.state === 'ACTIVE' ? 'success' : 'neutral'}
                          >
                            {activeConversation.state}
                          </Badge>
                        </div>
                        <p className={styles.threadMeta}>
                          {isAm ? 'የመጨረሻ እንቅስቃሴ፡ ' : 'Last activity: '}
                          {formatTime(activeConversation.lastActivityAt, isAm)}
                        </p>
                      </div>
                    </div>

                    <div className={styles.threadHeaderActions}>
                      {(() => {
                        const rel = getRelationshipTarget(activeConversation);
                        return rel ? (
                          <Link
                            to={rel.href}
                            className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                          >
                            {rel.label}
                          </Link>
                        ) : null;
                      })()}

                      {isCounterpartBlocked ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          isLoading={isUpdatingBlock}
                          onClick={() => void handleUnblockCounterpart()}
                        >
                          {isAm ? 'እገዳ አንሳ' : 'Unblock User'}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setShowBlockConfirm((prev) => !prev);
                            setShowReportForm(false);
                          }}
                        >
                          {isAm ? 'ተጠቃሚን አግድ' : 'Block User'}
                        </Button>
                      )}

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setShowReportForm((prev) => !prev);
                          setShowBlockConfirm(false);
                        }}
                      >
                        {isAm ? 'ውይይትን ሪፖርት አድርግ' : 'Report Conversation'}
                      </Button>
                    </div>
                  </div>

                  {/* Block Confirmation Panel */}
                  {showBlockConfirm && !isCounterpartBlocked ? (
                    <div className={styles.drawerPanel}>
                      <p style={{ margin: 0, fontWeight: 600 }}>
                        {isAm
                          ? 'ይህን ተጠቃሚ ማገድ አዲስ መልዕክቶችን፣ ግብዣዎችን እና የዋጋ ሀሳቦችን ያቆማል።'
                          : 'Blocking stops new messages, invitations, and proposals between you.'}
                      </p>
                      <p className={styles.threadMeta} style={{ margin: 0 }}>
                        {isAm
                          ? 'ማገድ ያለፈ የመልዕክት ታሪክን አያጠፋም እና ነባር ቀጠሮዎችን አይሰርዝም።'
                          : 'Existing message history stays visible and blocking does not cancel existing Bookings.'}
                      </p>
                      <label htmlFor={blockReasonId} className={styles.fieldLabel}>
                        {isAm ? 'ምክንያት (አማራጭ)' : 'Reason Category'}
                      </label>
                      <select
                        id={blockReasonId}
                        className={styles.select}
                        value={blockReason}
                        onChange={(e) => setBlockReason(e.target.value as BlockReasonCategory)}
                      >
                        {BLOCK_REASONS.map((r) => (
                          <option key={r.value} value={r.value}>
                            {isAm ? r.labelAm : r.labelEn}
                          </option>
                        ))}
                      </select>
                      <div className={styles.buttonRow}>
                        <Button
                          size="sm"
                          variant="danger"
                          isLoading={isUpdatingBlock}
                          onClick={() => void handleBlockCounterpart()}
                        >
                          {isAm ? 'እገዳውን አረጋግጥ' : 'Confirm Block'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setShowBlockConfirm(false)}
                        >
                          {isAm ? 'ተመለስ' : 'Cancel'}
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {/* Report Conversation Panel */}
                  {showReportForm ? (
                    <form
                      onSubmit={(e) => void handleSubmitReport(e)}
                      className={styles.drawerPanel}
                      noValidate
                    >
                      <label htmlFor={reportCatId} className={styles.fieldLabel}>
                        {isAm ? 'የሪፖርት ምድብ' : 'Report Category'}
                      </label>
                      <select
                        id={reportCatId}
                        className={styles.select}
                        value={reportCategory}
                        onChange={(e) => setReportCategory(e.target.value as ReportCategory)}
                      >
                        {REPORT_CATEGORIES.map((cat) => (
                          <option key={cat.value} value={cat.value}>
                            {isAm ? cat.labelAm : cat.labelEn}
                          </option>
                        ))}
                      </select>

                      <label htmlFor={reportTextId} className={styles.fieldLabel}>
                        {isAm ? 'የሪፖርት ዝርዝር' : 'Report Details'}
                      </label>
                      <textarea
                        id={reportTextId}
                        className={styles.textarea}
                        rows={3}
                        value={reportDetails}
                        onChange={(e) => setReportDetails(e.target.value)}
                        placeholder={
                          isAm
                            ? 'ተገቢ ያልሆነውን ባህሪ ይግለጹ...'
                            : 'Describe the conversation policy issue...'
                        }
                      />
                      {reportValidation ? (
                        <span className={styles.fieldError} role="alert">
                          {reportValidation}
                        </span>
                      ) : null}
                      <div className={styles.buttonRow}>
                        <Button
                          type="submit"
                          size="sm"
                          variant="primary"
                          isLoading={isSubmittingReport}
                        >
                          {isAm ? 'ሪፖርት ላክ' : 'Submit Report'}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setShowReportForm(false)}
                        >
                          {isAm ? 'ዝጋ' : 'Cancel'}
                        </Button>
                      </div>
                    </form>
                  ) : null}

                  {/* Blocked Notice */}
                  {isCounterpartBlocked ? (
                    <div className={styles.blockedBanner} role="status">
                      {isAm
                        ? 'እገዳ ስላለ አዲስ መልዕክት መላክ አይቻልም። ሙሉ የመልዕክት ታሪክ ይታያል፤ ማገድ ነባር ቀጠሮዎችን አይሰርዝም።'
                        : 'Messaging is disabled while a block is active. Full message history remains preserved, and blocking does not cancel existing Bookings.'}
                    </div>
                  ) : (
                    <div className={styles.privacyBanner}>
                      {isAm
                        ? 'የውይይት መልዕክቶች ትክክለኛ አድራሻ እና ስልክ ቁጥርን በራስ-ሰር አይጋሩም። ከቀጠሮ ማረጋገጫ በኋላ የቀጠሮ ዝርዝሩን ይመልከቱ።'
                        : 'Conversations do not expose exact addresses or phone numbers. View confirmed booking details for authorized contact access.'}
                    </div>
                  )}

                  {actionError ? (
                    <div style={{ padding: 'var(--space-3) var(--space-5) 0' }}>
                      <ProblemAlert error={actionError} />
                    </div>
                  ) : null}
                  {actionNotice ? (
                    <div style={{ padding: 'var(--space-3) var(--space-5) 0' }}>
                      <div className={styles.successBanner} role="status">
                        {actionNotice}
                      </div>
                    </div>
                  ) : null}

                  {/* Message Feed */}
                  <div className={styles.messageFeed} aria-label="Messages history">
                    {msgPageMeta?.hasNext ? (
                      <div className={styles.earlierWrap}>
                        <Button
                          size="sm"
                          variant="secondary"
                          isLoading={isLoadingEarlier}
                          onClick={() => void handleLoadEarlierMessages()}
                        >
                          {isAm ? 'ቀደም ያሉ መልዕክቶችን ጫን' : 'Load earlier messages'}
                        </Button>
                      </div>
                    ) : null}

                    {chronologicalMessages.length === 0 ? (
                      <EmptyState
                        title={isAm ? 'ምንም መልዕክቶች የሉም' : 'No messages yet'}
                        description={
                          isAm
                            ? 'ውይይቱን ለመጀመር ከታች መልዕክት ይጻፉ።'
                            : 'Send the first message below to coordinate details.'
                        }
                      />
                    ) : (
                      chronologicalMessages.map((msg) => {
                        const isOwn = msg.senderAccountId === currentUserId;
                        return (
                          <div
                            key={msg.id}
                            className={`${styles.messageRow} ${
                              isOwn ? styles.messageRowOwn : styles.messageRowPeer
                            }`.trim()}
                          >
                            <div
                              className={`${styles.messageBubble} ${
                                isOwn ? styles.messageBubbleOwn : styles.messageBubblePeer
                              }`.trim()}
                            >
                              {msg.body}
                            </div>
                            <span className={styles.messageMeta}>
                              {formatTime(msg.sentAt, isAm)}
                              {isOwn && msg.readAt
                                ? isAm
                                  ? ' · ተነቧል'
                                  : ' · Read'
                                : ''}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Composer */}
                  <form
                    onSubmit={(e) => void handleSendMessage(e)}
                    className={styles.composerForm}
                    noValidate
                  >
                    <label htmlFor={composerId} className="lenny-sr-only">
                      Message composer
                    </label>
                    <div className={styles.composerRow}>
                      <textarea
                        id={composerId}
                        aria-label="Message composer"
                        className={styles.textarea}
                        rows={2}
                        maxLength={4000}
                        disabled={composerDisabled}
                        value={composerBody}
                        onChange={(e) => setComposerBody(e.target.value)}
                        placeholder={
                          isCounterpartBlocked
                            ? isAm
                              ? 'እገዳ ስላለ መልዕክት መላክ አይቻልም'
                              : 'Messaging disabled while blocked'
                            : isThreadClosed
                              ? isAm
                                ? 'ይህ ውይይት ተዘግቷል'
                                : 'This conversation is closed'
                              : isAm
                                ? 'መልዕክትዎን እዚህ ይጻፉ (እስከ 4,000 ቁምፊ)...'
                                : 'Write a message (1–4,000 characters)...'
                        }
                      />
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        isLoading={isSending}
                        disabled={composerDisabled}
                      >
                        {isAm ? 'መልዕክት ላክ' : 'Send Message'}
                      </Button>
                    </div>
                    <div className={styles.composerMetaRow}>
                      <span>
                        {composerError ? (
                          <span className={styles.fieldError} role="alert">
                            {composerError}
                          </span>
                        ) : isAm ? (
                          'ከ1 እስከ 4,000 ቁምፊዎች'
                        ) : (
                          '1–4,000 characters'
                        )}
                      </span>
                      <span className="lenny-tabular-nums">{composerBody.length}/4000</span>
                    </div>
                  </form>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
