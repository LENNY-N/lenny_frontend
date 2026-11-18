import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { formatEtb } from '@/api/money';
import type { FeedbackResponse, ReportCategory } from '@/api/types';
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
import { ProtectedAttachmentRow } from '@/features/requests/components/RequestAttachmentUploader';
import { type BookingDetailRecord, createBookingsService } from './bookingsService';
import styles from './BookingDetailPage.module.css';

export interface BookingDetailPageProps {
  role: 'CUSTOMER' | 'SERVICE_PROVIDER';
}

const REPORT_CATEGORIES: { value: ReportCategory; labelEn: string; labelAm: string }[] = [
  { value: 'SAFETY', labelEn: 'Safety Concern', labelAm: 'የደህንነት ስጋት' },
  { value: 'HARASSMENT', labelEn: 'Harassment', labelAm: 'ትንኮሳ' },
  { value: 'FRAUD', labelEn: 'Fraud / Misrepresentation', labelAm: 'ማጭበርበር' },
  { value: 'SPAM', labelEn: 'Spam / Solicitation', labelAm: 'አይፈለጌ መልዕክት' },
  { value: 'INAPPROPRIATE_CONTENT', labelEn: 'Inappropriate Content', labelAm: 'ተገቢ ያልሆነ ይዘት' },
  { value: 'OTHER', labelEn: 'Other Issue', labelAm: 'ሌላ ጉዳይ' },
];

function getStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'CONFIRMED':
    case 'COMPLETED':
      return 'success';
    case 'IN_PROGRESS':
    case 'COMPLETION_PENDING':
      return 'brand';
    case 'UNDER_REVIEW':
      return 'warning';
    case 'CANCELLED':
      return 'danger';
    default:
      return 'neutral';
  }
}

function formatDateTime(iso: string | null | undefined, isAm: boolean): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function formatDateOnly(iso: string | null | undefined, isAm: boolean): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function formatTimeOnly(iso: string | null | undefined, isAm: boolean): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function shortCode(id: string): string {
  return id.replaceAll('-', '').slice(0, 8).toUpperCase();
}

/**
 * Shared Booking Detail, Lifecycle & Reciprocal Feedback screen (`/customer/bookings/:bookingId`
 * and `/provider/bookings/:bookingId`) matching Figma Page 9 (`2130:3443`) with strict role gating
 * and backend reconciliation (zero escrow, zero simulation bar, zero provider cancellation).
 */
export function BookingDetailPage({ role }: BookingDetailPageProps) {
  const { bookingId = '' } = useParams<{ bookingId: string }>();
  const { language } = useLanguage();
  const { httpClient } = useAuthSession();
  const navigate = useNavigate();
  const service = useMemo(() => createBookingsService(httpClient), [httpClient]);
  const isAm = language === 'AM';
  const isProvider = role === 'SERVICE_PROVIDER';

  const [booking, setBooking] = useState<BookingDetailRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isOpeningChat, setIsOpeningChat] = useState(false);

  // Customer pre-service cancel state
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelValidationError, setCancelValidationError] = useState<string | null>(null);

  // Customer post-start dispute state
  const [showDisputeForm, setShowDisputeForm] = useState(false);
  const [disputeDescription, setDisputeDescription] = useState('');
  const [disputeValidationError, setDisputeValidationError] = useState<string | null>(null);
  const [isSubmittingDispute, setIsSubmittingDispute] = useState(false);

  // Report Issue state
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportCategory, setReportCategory] = useState<ReportCategory>('SAFETY');
  const [reportDescription, setReportDescription] = useState('');
  const [reportValidationError, setReportValidationError] = useState<string | null>(null);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  // Reciprocal feedback state (COMPLETED only)
  const [rating, setRating] = useState<number>(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackValidationError, setFeedbackValidationError] = useState<string | null>(null);
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [submittedFeedback, setSubmittedFeedback] = useState<FeedbackResponse | null>(null);

  const cancelReasonId = useId();
  const disputeTextId = useId();
  const reportCatId = useId();
  const reportTextId = useId();
  const feedbackTextId = useId();

  const loadBooking = useCallback(
    async (signal?: AbortSignal) => {
      if (!bookingId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setLoadError(null);
      try {
        const data = isProvider
          ? await service.getProviderBooking(bookingId, signal)
          : await service.getCustomerBooking(bookingId, signal);
        if (signal?.aborted) return;
        setBooking(data);
        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(err);
        setIsLoading(false);
      }
    },
    [bookingId, isProvider, service],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadBooking(controller.signal);
    return () => controller.abort();
  }, [loadBooking]);

  const handleLifecycleTransition = async (
    action: () => Promise<BookingDetailRecord>,
    successMsg: string,
  ) => {
    if (isTransitioning) return;
    setActionError(null);
    setActionNotice(null);
    setIsTransitioning(true);
    try {
      const updated = await action();
      setBooking((prev) => ({
        ...updated,
        attachments: updated.attachments ?? prev?.attachments,
      }));
      setActionNotice(successMsg);
    } catch (err) {
      setActionError(err);
    } finally {
      setIsTransitioning(false);
    }
  };

  const handleCancelBooking = async (event: FormEvent) => {
    event.preventDefault();
    if (!booking || isTransitioning) return;
    setCancelValidationError(null);
    const trimmed = cancelReason.trim();
    if (trimmed.length > 500) {
      setCancelValidationError(
        isAm
          ? 'የስረዛ ምክንያት ከ500 ቁምፊዎች መብለጥ የለበትም።'
          : 'Cancellation reason must be 500 characters or fewer.',
      );
      return;
    }
    await handleLifecycleTransition(
      () => service.cancelBooking(booking.id, { reason: trimmed || null }),
      isAm ? 'ቀጠሮው ተሰርዟል።' : 'Booking cancelled.',
    );
    setShowCancelForm(false);
  };

  const handleOpenConversation = async () => {
    if (!booking || isOpeningChat) return;
    setActionError(null);
    setIsOpeningChat(true);
    try {
      const conv = await service.openBookingConversation(booking.id);
      navigate(`/messages/${encodeURIComponent(conv.id)}`);
    } catch (err) {
      setActionError(err);
      setIsOpeningChat(false);
    }
  };

  const handleSubmitDispute = async (event: FormEvent) => {
    event.preventDefault();
    if (!booking || isSubmittingDispute) return;
    setDisputeValidationError(null);
    setActionError(null);
    const trimmed = disputeDescription.trim();
    if (trimmed.length < 5 || trimmed.length > 4000) {
      setDisputeValidationError(
        isAm
          ? 'እባክዎ ቢያንስ 5 ቁምፊ ያለው ዝርዝር መግለጫ ያስገቡ።'
          : 'Please enter a dispute description (5–4,000 characters).',
      );
      return;
    }

    setIsSubmittingDispute(true);
    try {
      await service.createDisputeCase({
        type: 'BOOKING_DISPUTE',
        bookingId: booking.id,
        description: trimmed,
      });
      setBooking((prev) =>
        prev
          ? {
              ...prev,
              status: 'UNDER_REVIEW',
              statusHistory: [
                ...prev.statusHistory,
                {
                  fromStatus: prev.status,
                  toStatus: 'UNDER_REVIEW',
                  actorContext: 'CUSTOMER',
                  reason: 'Support dispute opened',
                  occurredAt: new Date().toISOString(),
                },
              ],
            }
          : prev,
      );
      setShowDisputeForm(false);
      setDisputeDescription('');
      setActionNotice(
        isAm
          ? 'የድጋፍ እና ክርክር ጉዳይ ተከፍቷል። ቀጠሮው ለመድረክ ግምገማ ወደ UNDER_REVIEW ተዘዋውሯል።'
          : 'Support dispute submitted. Booking moved to UNDER_REVIEW for platform team review.',
      );
    } catch (err) {
      setActionError(err);
    } finally {
      setIsSubmittingDispute(false);
    }
  };

  const handleSubmitReport = async (event: FormEvent) => {
    event.preventDefault();
    if (!booking || isSubmittingReport) return;
    setReportValidationError(null);
    setActionError(null);
    const trimmed = reportDescription.trim();
    if (trimmed.length < 5 || trimmed.length > 2000) {
      setReportValidationError(
        isAm
          ? 'እባክዎ ቢያንስ 5 ቁምፊ ያለው የሪፖርት መግለጫ ያስገቡ።'
          : 'Please describe the issue (5–2,000 characters).',
      );
      return;
    }

    const reportedAccountId = isProvider ? (booking.customerId ?? '') : booking.providerId;
    if (!reportedAccountId) {
      setReportValidationError(
        isAm ? 'ተጠሪ መለያ ማግኘት አልተቻለም።' : 'Unable to identify counterpart account.',
      );
      return;
    }

    setIsSubmittingReport(true);
    try {
      await service.createBookingReport({
        reportedAccountId,
        category: reportCategory,
        description: trimmed,
        relatedEntityType: 'BOOKING',
        relatedEntityId: booking.id,
      });
      setShowReportForm(false);
      setReportDescription('');
      setActionNotice(
        isAm
          ? 'ሪፖርትዎ ለግምገማ ቀርቧል።'
          : 'Moderation report submitted for platform review.',
      );
    } catch (err) {
      setActionError(err);
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const handleSubmitFeedback = async (event: FormEvent) => {
    event.preventDefault();
    if (!booking || isSubmittingFeedback || submittedFeedback) return;
    setFeedbackValidationError(null);
    setActionError(null);

    if (rating < 1 || rating > 5) {
      setFeedbackValidationError(
        isAm ? 'እባክዎ ከ1 እስከ 5 ኮከብ ይምረጡ።' : 'Please select a rating between 1 and 5.',
      );
      return;
    }
    const trimmedComment = feedbackComment.trim();
    if (trimmedComment.length > 2000) {
      setFeedbackValidationError(
        isAm
          ? 'አስተያየት ከ2,000 ቁምፊዎች መብለጥ የለበትም።'
          : 'Comment must be 2,000 characters or fewer.',
      );
      return;
    }

    setIsSubmittingFeedback(true);
    try {
      const payload = {
        rating,
        ...(trimmedComment ? { comment: trimmedComment } : {}),
      };
      const res = isProvider
        ? await service.submitCustomerFeedback(booking.id, payload)
        : await service.submitProviderFeedback(booking.id, payload);
      setSubmittedFeedback(res);
    } catch (err) {
      setActionError(err);
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const homeHref = isProvider ? '/provider' : '/customer';
  const jobsHref = isProvider ? '/provider' : '/customer/jobs';

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div
          className={`lenny-container ${styles.wrapper}`}
          role="status"
          aria-label="Loading booking details"
        >
          <Skeleton width="240px" height="20px" radius="sm" />
          <Skeleton width="100%" height="110px" radius="lg" />
          <div className={styles.skeletonGrid}>
            <div className={styles.skeletonStack}>
              <Skeleton width="100%" height="120px" radius="lg" />
              <Skeleton width="100%" height="320px" radius="lg" />
            </div>
            <Skeleton width="100%" height="340px" radius="lg" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !booking) {
    return (
      <div className={styles.page}>
        <div className={`lenny-container ${styles.wrapper}`}>
          <ProblemAlert
            error={loadError ?? new Error('Booking not found.')}
            fallbackTitle={isAm ? 'ቀጠሮውን መጫን አልተቻለም' : 'Unable to load booking details'}
            action={
              <div className={styles.buttonRow}>
                <Button size="sm" variant="secondary" onClick={() => void loadBooking()}>
                  {isAm ? 'እንደገና ሞክር' : 'Retry'}
                </Button>
                <Link
                  to={jobsHref}
                  className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                >
                  {isAm ? 'ወደ ስራዎች ተመለስ' : 'Back to Jobs'}
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const bookingShort = shortCode(booking.id);
  const canProviderStart = isProvider && booking.status === 'CONFIRMED';
  const canProviderReportComplete = isProvider && booking.status === 'IN_PROGRESS';
  const canCustomerCancel = !isProvider && booking.status === 'CONFIRMED';
  const canCustomerConfirm = !isProvider && booking.status === 'COMPLETION_PENDING';
  const canCustomerDispute =
    !isProvider &&
    (booking.status === 'IN_PROGRESS' || booking.status === 'COMPLETION_PENDING');
  const canSubmitFeedback = booking.status === 'COMPLETED';

  const statusNotice = (() => {
    switch (booking.status) {
      case 'CONFIRMED':
        return {
          toneClass: styles.noticeBannerBrand,
          title: isAm ? 'ቀጠሮ ተረጋግጧል — መጀመሪያ ይጠበቃል' : 'Booking Confirmed & Scheduled',
          desc: isProvider
            ? isAm
              ? 'ወደ ስራ ቦታው ሲደርሱ ስራውን ለመጀመር "Start Service" ይጫኑ።'
              : 'Review the confirmed address and customer phone below, then press Start Service when work begins.'
            : isAm
              ? 'ባለሙያው በተያዘው የጊዜ ሰሌዳ መሰረት ይጀምራል። ስራው ከመጀመሩ በፊት ቀጠሮውን መሰረዝ ይችላሉ።'
              : 'Your service provider is scheduled for the agreed window. You may cancel only before service starts.',
        };
      case 'IN_PROGRESS':
        return {
          toneClass: styles.noticeBannerBrand,
          title: isAm ? 'አገልግሎቱ በሂደት ላይ ነው' : 'Service Work In Progress',
          desc: isProvider
            ? isAm
              ? 'ስራው ሲጠናቀቅ ለደንበኛ ማረጋገጫ "Report Work Complete" ይጫኑ።'
              : 'When service work is finished, select Report Work Complete so the customer can confirm completion.'
            : isAm
              ? 'ባለሙያው ስራውን ጀምሯል። ማንኛውም ችግር ካለ የድጋፍ ወይም የክርክር ጉዳይ መክፈት ይችላሉ።'
              : 'Service is underway. If an issue arises during work, you can open a Support / Dispute Case.',
        };
      case 'COMPLETION_PENDING':
        return {
          toneClass: styles.noticeBannerWarning,
          title: isAm ? 'የደንበኛ ማረጋገጫ ይጠበቃል' : 'Awaiting Customer Completion Confirmation',
          desc: isProvider
            ? isAm
              ? 'ስራው መጠናቀቁን ሪፖርት አድርገዋል። ደንበኛው ሲያረጋግጥ ቀጠሮው ይጠናቀቃል።'
              : 'You have reported work complete. Waiting for the customer to confirm completion.'
            : isAm
              ? 'ባለሙያው ስራው መጠናቀቁን አሳውቋል። እባክዎ ስራውን ገምግመው "Confirm Completion" ይጫኑ።'
              : 'Your provider reported this work complete. Please inspect the work and confirm completion.',
        };
      case 'COMPLETED':
        return {
          toneClass: styles.noticeBannerBrand,
          title: isAm ? 'አገልግሎቱ ተጠናቋል' : 'Booking Completed',
          desc: isAm
            ? 'ሁለቱም ተሳታፊዎች አንድ ጊዜ የጋራ ግምገማ ማስገባት ይችላሉ።'
            : 'This booking is complete. Each participant may submit one reciprocal rating below.',
        };
      case 'UNDER_REVIEW':
        return {
          toneClass: styles.noticeBannerWarning,
          title: isAm ? 'በመድረክ ግምገማ ላይ' : 'Booking Under Platform Review',
          desc: isAm
            ? 'የድጋፍ ቡድናችን የተከፈተውን ጉዳይ እየገመገመ ነው። ዝርዝር ሁኔታውን በድጋፍ ገጽ መከታተል ይችላሉ።'
            : 'An active dispute case placed this booking under platform review. Track updates from Help & Support.',
        };
      case 'CANCELLED':
        return {
          toneClass: styles.noticeBannerDanger,
          title: isAm ? 'ቀጠሮው ተሰርዟል' : 'Booking Cancelled',
          desc: booking.cancellationReason
            ? `${isAm ? 'ምክንያት፡ ' : 'Reason: '}${booking.cancellationReason}`
            : isAm
              ? 'ይህ ቀጠሮ ከአገልግሎት በፊት ተሰርዟል።'
              : 'This booking was cancelled prior to service start.',
        };
      default:
        return {
          toneClass: '',
          title: booking.status,
          desc: '',
        };
    }
  })();

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link to={homeHref} className={styles.breadcrumbLink}>
            {isAm ? 'መነሻ' : 'Home'}
          </Link>
          <span aria-hidden="true">/</span>
          <Link to={jobsHref} className={styles.breadcrumbLink}>
            {isAm ? 'የእኔ ስራዎች' : 'My Jobs'}
          </Link>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>
            {isAm ? `ቀጠሮ #${bookingShort}` : `Booking #${bookingShort}`}
          </span>
        </nav>

        {/* Top Booking Header Card */}
        <Card padding="lg">
          <div className={styles.headerCard}>
            <div className={styles.headerTop}>
              <div className={styles.headerTitleGroup}>
                <div className={styles.titleRow}>
                  <h1 className={styles.pageTitle}>{booking.description}</h1>
                  <span className={styles.codePill}>LEN-{bookingShort}</span>
                </div>
                <p className={styles.metaLine}>
                  <span>
                    {isAm ? 'የተረጋገጠበት ቀን፡ ' : 'Booked: '}
                    {formatDateTime(booking.confirmedAt, isAm)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {booking.generalArea}, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}
                  </span>
                </p>
              </div>

              <div className={styles.headerActions}>
                <Badge tone={getStatusTone(booking.status)}>{booking.status}</Badge>
              </div>
            </div>
          </div>
        </Card>

        {actionError ? <ProblemAlert error={actionError} /> : null}
        {actionNotice ? (
          <div className={styles.successBanner} role="status">
            {actionNotice}
          </div>
        ) : null}

        <div className={styles.grid68_32}>
          {/* Left 68% Main Content */}
          <div className={styles.mainCol}>
            {/* Dynamic Status Notice Panel */}
            <section
              className={`${styles.noticeBanner} ${statusNotice.toneClass}`.trim()}
              aria-label={isAm ? 'የቀጠሮ ሁኔታ' : 'Booking lifecycle status'}
            >
              <div className={styles.noticeCopy}>
                <h2 className={styles.noticeTitle}>{statusNotice.title}</h2>
                <p className={styles.noticeDesc}>{statusNotice.desc}</p>
              </div>

              <div className={styles.noticeActions}>
                {canProviderStart ? (
                  <Button
                    variant="primary"
                    size="md"
                    isLoading={isTransitioning}
                    onClick={() =>
                      void handleLifecycleTransition(
                        () => service.startBooking(booking.id),
                        isAm ? 'አገልግሎቱ ተጀምሯል።' : 'Service marked IN_PROGRESS.',
                      )
                    }
                  >
                    {isAm ? 'አገልግሎቱን ጀምር' : 'Start Service'}
                  </Button>
                ) : null}

                {canProviderReportComplete ? (
                  <Button
                    variant="primary"
                    size="md"
                    isLoading={isTransitioning}
                    onClick={() =>
                      void handleLifecycleTransition(
                        () => service.reportWorkComplete(booking.id),
                        isAm
                          ? 'ስራው መጠናቀቁ ሪፖርት ተደርጓል።'
                          : 'Work reported complete for customer confirmation.',
                      )
                    }
                  >
                    {isAm ? 'ስራው መጠናቀቁን አሳውቅ' : 'Report Work Complete'}
                  </Button>
                ) : null}

                {canCustomerConfirm ? (
                  <Button
                    variant="primary"
                    size="md"
                    isLoading={isTransitioning}
                    onClick={() =>
                      void handleLifecycleTransition(
                        () => service.confirmCompletion(booking.id),
                        isAm ? 'ቀጠሮው ተጠናቋል።' : 'Completion confirmed.',
                      )
                    }
                  >
                    {isAm ? 'መጠናቀቁን አረጋግጥ' : 'Confirm Completion'}
                  </Button>
                ) : null}

                {canCustomerCancel ? (
                  <Button
                    variant="danger"
                    size="md"
                    disabled={isTransitioning}
                    onClick={() => {
                      setShowCancelForm((prev) => !prev);
                      setCancelValidationError(null);
                    }}
                  >
                    {isAm ? 'ቀጠሮውን ሰርዝ' : 'Cancel Booking'}
                  </Button>
                ) : null}

                {canCustomerDispute ? (
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => {
                      setShowDisputeForm((prev) => !prev);
                      setDisputeValidationError(null);
                    }}
                  >
                    {isAm ? 'የድጋፍ / ክርክር ጉዳይ ክፈት' : 'Open Support / Dispute Case'}
                  </Button>
                ) : null}
              </div>
            </section>

            {/* Customer Pre-Service Cancel Inline Panel (strictly CONFIRMED only) */}
            {canCustomerCancel && showCancelForm ? (
              <Card padding="md">
                <form onSubmit={(e) => void handleCancelBooking(e)} className={styles.stack} noValidate>
                  <h2 className={styles.sectionTitle}>
                    {isAm ? 'ቀጠሮ ከአገልግሎት በፊት መሰረዝ' : 'Cancel Confirmed Booking'}
                  </h2>
                  <p className={styles.wellSub}>
                    {isAm
                      ? 'ቀጠሮውን መሰረዝ የሚቻለው አገልግሎቱ ከመጀመሩ በፊት ብቻ ነው።'
                      : 'Pre-service cancellation releases the scheduled time slot and keeps the record in your history.'}
                  </p>
                  <label htmlFor={cancelReasonId} className={styles.fieldLabel}>
                    {isAm ? 'የስረዛ ምክንያት (አማራጭ)' : 'Cancellation Reason (Optional)'}
                  </label>
                  <textarea
                    id={cancelReasonId}
                    className={styles.textarea}
                    rows={3}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder={
                      isAm ? 'ምክንያት እስከ 500 ቁምፊ ያስገቡ...' : 'Optional reason (up to 500 characters)...'
                    }
                  />
                  {cancelValidationError ? (
                    <span className={styles.fieldError} role="alert">
                      {cancelValidationError}
                    </span>
                  ) : null}
                  <div className={styles.buttonRow}>
                    <Button type="submit" variant="danger" size="sm" isLoading={isTransitioning}>
                      {isAm ? 'ስረዛውን አረጋግጥ' : 'Confirm Cancellation'}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowCancelForm(false)}
                    >
                      {isAm ? 'ተመለስ' : 'Keep Booking'}
                    </Button>
                  </div>
                </form>
              </Card>
            ) : null}

            {/* Customer Post-Start Dispute Inline Panel */}
            {canCustomerDispute && showDisputeForm ? (
              <Card padding="md">
                <form onSubmit={(e) => void handleSubmitDispute(e)} className={styles.stack} noValidate>
                  <h2 className={styles.sectionTitle}>
                    {isAm ? 'የድጋፍ ወይም ክርክር ጉዳይ ይክፈቱ' : 'Open Support / Dispute Case'}
                  </h2>
                  <p className={styles.wellSub}>
                    {isAm
                      ? 'ክርክር ማስገባት ብቁ ቀጠሮን ለመድረክ ቡድን ግምገማ ወደ UNDER_REVIEW ያሸጋግራል።'
                      : 'Submitting a dispute moves an eligible booking to UNDER_REVIEW for platform team review. Outcomes are determined by review; LENNY does not process service payments or issue financial reversals.'}
                  </p>
                  <label htmlFor={disputeTextId} className={styles.fieldLabel}>
                    {isAm ? 'የክርክሩ ዝርዝር መግለጫ' : 'Dispute Description'}
                  </label>
                  <textarea
                    id={disputeTextId}
                    className={styles.textarea}
                    rows={4}
                    value={disputeDescription}
                    onChange={(e) => setDisputeDescription(e.target.value)}
                    placeholder={
                      isAm
                        ? 'የተከሰተውን ችግር በዝርዝር ይግለጹ...'
                        : 'Describe what occurred during service execution...'
                    }
                  />
                  {disputeValidationError ? (
                    <span className={styles.fieldError} role="alert">
                      {disputeValidationError}
                    </span>
                  ) : null}
                  <div className={styles.buttonRow}>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      isLoading={isSubmittingDispute}
                    >
                      {isAm ? 'የክርክር ጉዳይ ላክ' : 'Submit Dispute Case'}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowDisputeForm(false)}
                    >
                      {isAm ? 'ዝጋ' : 'Close'}
                    </Button>
                  </div>
                </form>
              </Card>
            ) : null}

            {/* Job Information Card */}
            <Card padding="lg">
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  {isAm ? 'የስራ መረጃ' : 'Job Information'}
                </h2>
                <span className={styles.sectionTag}>
                  {isAm ? 'ዝርዝሮች' : 'SPECIFICATIONS'}
                </span>
              </div>

              <div className={styles.stack}>
                <div>
                  <p className={styles.wellLabel}>
                    {isAm ? 'የችግሩ መግለጫ' : 'Description of Issue'}
                  </p>
                  <div className={styles.descriptionBox}>{booking.description}</div>
                </div>

                <div className={styles.infoGrid2}>
                  <div className={styles.infoWell}>
                    <div className={styles.wellHeader}>
                      <span className={styles.wellLabel}>
                        {isAm ? 'የአገልግሎት አድራሻ' : 'Service Address'}
                      </span>
                      <Badge tone="success">{isAm ? 'ተረጋግጧል' : 'Confirmed'}</Badge>
                    </div>
                    <span className={styles.wellValue}>{booking.exactLocation}</span>
                    <span className={styles.wellSub}>
                      {booking.generalArea}, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}
                    </span>
                    {isProvider && booking.customerPhone ? (
                      <div className={styles.phonePill}>
                        <span>{isAm ? 'የደንበኛ ስልክ፡' : 'Customer Phone:'}</span>
                        <span>{booking.customerPhone}</span>
                      </div>
                    ) : null}
                  </div>

                  <div className={styles.infoWell}>
                    <span className={styles.wellLabel}>
                      {isAm ? 'የተያዘ የጊዜ ሰሌዳ' : 'Scheduled Window'}
                    </span>
                    <span className={styles.wellValue}>
                      {formatDateOnly(booking.scheduledStart, isAm)}
                    </span>
                    <span className={`${styles.wellSub} lenny-tabular-nums`}>
                      {formatTimeOnly(booking.scheduledStart, isAm)} –{' '}
                      {formatTimeOnly(booking.scheduledEnd, isAm)}
                    </span>
                  </div>
                </div>

                {booking.attachments && booking.attachments.length > 0 ? (
                  <div className={styles.stack}>
                    <span className={styles.wellLabel}>
                      {isAm ? 'የተያያዙ ፋይሎች' : 'Diagnostic Attachments'}
                    </span>
                    <div className={styles.attachmentsList}>
                      {booking.attachments.map((att) => (
                        <ProtectedAttachmentRow key={att.id} attachment={att} language={language} />
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </Card>

            {/* Append-only statusHistory Timeline */}
            <Card padding="lg">
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  {isAm ? 'የሁኔታ ታሪክ' : 'Booking Status Timeline'}
                </h2>
                <span className={styles.sectionTag}>
                  {isAm ? 'ቅደም ተከተል' : 'APPEND-ONLY LOG'}
                </span>
              </div>

              <ol
                className={styles.timelineList}
                aria-label={isAm ? 'የሁኔታ ታሪክ' : 'Status history timeline'}
              >
                {booking.statusHistory.length === 0 ? (
                  <li className={styles.timelineItem}>
                    <div className={styles.timelineDotCol}>
                      <span className={styles.timelineDot} aria-hidden="true" />
                    </div>
                    <div className={styles.timelineContent}>
                      <span className={styles.timelineTransition}>{booking.status}</span>
                      <span className={styles.timelineMeta}>
                        {formatDateTime(booking.confirmedAt, isAm)}
                      </span>
                    </div>
                  </li>
                ) : (
                  booking.statusHistory.map((entry, idx) => (
                    <li
                      key={`${entry.occurredAt}-${entry.toStatus}-${idx}`}
                      className={styles.timelineItem}
                    >
                      <div className={styles.timelineDotCol}>
                        <span className={styles.timelineDot} aria-hidden="true" />
                      </div>
                      <div className={styles.timelineContent}>
                        <span className={styles.timelineTransition}>
                          {entry.fromStatus
                            ? `${entry.fromStatus} → ${entry.toStatus}`
                            : entry.toStatus}
                        </span>
                        <span className={styles.timelineMeta}>
                          {entry.actorContext} · {formatDateTime(entry.occurredAt, isAm)}
                        </span>
                        {entry.reason ? (
                          <span className={styles.timelineReason}>{entry.reason}</span>
                        ) : null}
                      </div>
                    </li>
                  ))
                )}
              </ol>
            </Card>

            {/* Reciprocal Feedback Card (COMPLETED only) */}
            {canSubmitFeedback ? (
              <Card padding="lg">
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>
                    {isProvider
                      ? isAm
                        ? 'ከደንበኛ ጋር የነበረውን ስራ ይገምግሙ'
                        : 'Rate Working with Customer'
                      : isAm
                        ? 'ለባለሙያው ግምገማ ይስጡ'
                        : 'Rate Your Provider'}
                  </h2>
                  <Badge tone="brand">
                    {isAm ? 'አንድ ጊዜ ግምገማ' : 'Reciprocal Feedback'}
                  </Badge>
                </div>

                {submittedFeedback ? (
                  <div className={styles.successBanner} role="status">
                    <p>
                      {isAm ? 'ግምገማዎ ቀርቧል።' : 'Feedback Submitted'} —{' '}
                      <span className="lenny-tabular-nums">{submittedFeedback.rating}/5</span>
                    </p>
                    {submittedFeedback.comment ? <p>{submittedFeedback.comment}</p> : null}
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => void handleSubmitFeedback(e)}
                    className={styles.stack}
                    noValidate
                  >
                    <p className={styles.wellSub}>
                      {isProvider
                        ? isAm
                          ? 'አገልግሎቱ ከተጠናቀቀ በኋላ ከደንበኛው ጋር የነበረውን የስራ ቅልጥፍና አንድ ጊዜ ይገምግሙ።'
                          : 'Submit one ease-of-working rating for this completed booking.'
                        : isAm
                          ? 'አገልግሎቱ ከተጠናቀቀ በኋላ ለባለሙያው አንድ ጊዜ ደረጃ እና አስተያየት ይስጡ።'
                          : 'Submit one rating (1–5) and optional review for this completed booking.'}
                    </p>

                    <div
                      className={styles.starGroup}
                      role="radiogroup"
                      aria-label={isAm ? 'የኮከብ ደረጃ' : 'Star rating'}
                    >
                      {[1, 2, 3, 4, 5].map((value) => {
                        const label =
                          value === 1
                            ? isAm
                              ? '1 ኮከብ'
                              : '1 star'
                            : isAm
                              ? `${value} ኮከቦች`
                              : `${value} stars`;
                        return (
                          <button
                            key={value}
                            type="button"
                            role="radio"
                            aria-checked={rating === value}
                            aria-label={label}
                            className={`${styles.starButton} ${
                              rating === value ? styles.starButtonSelected : ''
                            }`.trim()}
                            onClick={() => setRating(value)}
                          >
                            {value} ★
                          </button>
                        );
                      })}
                    </div>

                    <div className={styles.stack} style={{ gap: 'var(--space-2)' }}>
                      <label htmlFor={feedbackTextId} className={styles.fieldLabel}>
                        {isAm ? 'የግምገማ አስተያየት (አማራጭ)' : 'Review Comment (Optional)'}
                      </label>
                      <textarea
                        id={feedbackTextId}
                        className={styles.textarea}
                        rows={3}
                        maxLength={2000}
                        value={feedbackComment}
                        onChange={(e) => setFeedbackComment(e.target.value)}
                        placeholder={
                          isAm
                            ? 'ስለ አገልግሎቱ ልምድዎን ያካፍሉ...'
                            : 'Share details about punctuality, communication, and quality...'
                        }
                      />
                    </div>

                    {feedbackValidationError ? (
                      <span className={styles.fieldError} role="alert">
                        {feedbackValidationError}
                      </span>
                    ) : null}

                    <div>
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        isLoading={isSubmittingFeedback}
                        disabled={isSubmittingFeedback}
                      >
                        {isAm ? 'ግምገማ ላክ' : 'Submit Feedback'}
                      </Button>
                    </div>
                  </form>
                )}
              </Card>
            ) : null}
          </div>

          {/* Right 32% Sticky Sidebar */}
          <aside className={styles.sidebarCol}>
            <Card padding="lg">
              <div className={styles.stack}>
                <div className={styles.sectionHeader} style={{ marginBottom: 0 }}>
                  <h2 className={styles.sectionTitle}>
                    {isAm ? 'የቀጠሮ ማጠቃለያ' : 'Booking Summary'}
                  </h2>
                  <span className={styles.codePill}>LEN-{bookingShort}</span>
                </div>

                <div className={styles.priceBox}>
                  <span className={styles.wellLabel}>
                    {isAm ? 'የተስማሙበት የአገልግሎት ዋጋ' : 'Agreed Service Price'}
                  </span>
                  <span className={styles.priceValue}>
                    {formatEtb(booking.agreedPrice, booking.currency)}
                  </span>
                  <p className={styles.priceNote}>
                    {isAm
                      ? 'በቀረበው የዋጋ ሀሳብ የተስማሙበት፤ መድረኩ የአገልግሎት ክፍያዎችን አይሰበስብም ወይም በእስክሮ አይይዝም።'
                      : 'Agreed via proposal; platform does not process or escrow service payments.'}
                  </p>
                </div>

                <div className={styles.summaryTable}>
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryKey}>
                      {isAm ? 'የአገልግሎት ቀን' : 'Service Date'}
                    </span>
                    <span className={`${styles.summaryVal} lenny-tabular-nums`}>
                      {formatDateOnly(booking.scheduledStart, isAm)}
                    </span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryKey}>
                      {isAm ? 'የመድረሻ ሰዓት' : 'Arrival Window'}
                    </span>
                    <span className={`${styles.summaryVal} lenny-tabular-nums`}>
                      {formatTimeOnly(booking.scheduledStart, isAm)} –{' '}
                      {formatTimeOnly(booking.scheduledEnd, isAm)}
                    </span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryKey}>
                      {isAm ? 'የአገልግሎት አካባቢ' : 'Service Area'}
                    </span>
                    <span className={styles.summaryVal}>{booking.generalArea}</span>
                  </div>
                </div>

                <div className={styles.stack} style={{ gap: 'var(--space-2)' }}>
                  <Button
                    variant="primary"
                    size="md"
                    fullWidth
                    isLoading={isOpeningChat}
                    onClick={() => void handleOpenConversation()}
                  >
                    {isAm ? 'ውይይት ክፈት' : 'Open Conversation'}
                  </Button>

                  <Button
                    variant="secondary"
                    size="md"
                    fullWidth
                    onClick={() => {
                      setShowReportForm((prev) => !prev);
                      setReportValidationError(null);
                    }}
                  >
                    {isAm ? 'ችግር ሪፖርት ያድርጉ' : 'Report Issue'}
                  </Button>
                </div>

                {showReportForm ? (
                  <form
                    onSubmit={(e) => void handleSubmitReport(e)}
                    className={styles.inlinePanel}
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
                      value={reportDescription}
                      onChange={(e) => setReportDescription(e.target.value)}
                      placeholder={
                        isAm ? 'ጉዳዩን በአጭሩ ይግለጹ...' : 'Describe the moderation issue...'
                      }
                    />

                    {reportValidationError ? (
                      <span className={styles.fieldError} role="alert">
                        {reportValidationError}
                      </span>
                    ) : null}

                    <div className={styles.buttonRow}>
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        isLoading={isSubmittingReport}
                      >
                        {isAm ? 'ሪፖርት ላክ' : 'Submit Report'}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowReportForm(false)}
                      >
                        {isAm ? 'ዝጋ' : 'Cancel'}
                      </Button>
                    </div>
                  </form>
                ) : null}

                <div className={styles.standardNoteBox}>
                  <strong>{isAm ? 'የLENNY የመድረክ ደረጃ' : 'LENNY Platform Record'}</strong>
                  <p style={{ marginTop: '4px' }}>
                    {isAm
                      ? 'የቀጠሮ ሁኔታ ለውጦች በተከታታይ ይመዘገባሉ። የተጠናቀቁ እና የተሰረዙ ቀጠሮዎች በታሪክዎ ውስጥ ይቀመጣሉ።'
                      : 'Booking lifecycle updates are recorded chronologically. Completed and cancelled bookings remain permanently accessible.'}
                  </p>
                </div>
              </div>
            </Card>

            <Card padding="md">
              <div className={styles.stack} style={{ gap: 'var(--space-2)' }}>
                <h2 className={styles.sectionTitle}>
                  {isAm ? 'በዚህ ስራ ላይ እገዛ ይፈልጋሉ?' : 'Need Help with this Job?'}
                </h2>
                <p className={styles.wellSub}>
                  {isAm
                    ? 'ስለ ቀጠሮ መመሪያዎች ወይም የድጋፍ ጉዳዮች ለመከታተል ወደ የእርዳታ ማዕከል ይሂዱ።'
                    : 'Visit our Support Desk to track open support cases, review Addis Ababa safety guidelines, or submit a ticket.'}
                </p>
                <div className={styles.buttonRow}>
                  <Link
                    to="/support"
                    className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                  >
                    {isAm ? 'እርዳታ እና ድጋፍ' : 'Support / Dispute'}
                  </Link>
                  {!isProvider ? (
                    <Link
                      to={`/customer/requests/${encodeURIComponent(booking.requestId)}`}
                      className={getButtonClassName({ variant: 'ghost', size: 'sm' })}
                    >
                      {isAm ? 'የስራ ጥያቄውን ይመልከቱ' : 'View Request'}
                    </Link>
                  ) : null}
                </div>
              </div>
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}
