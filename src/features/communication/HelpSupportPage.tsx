import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type {
  PageResponse,
  ReportCategory,
  ReportEntityType,
  ReportResponse,
  SupportCaseResponse,
  SupportCaseType,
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
import { createCommunicationService } from './communicationService';
import styles from './HelpSupportPage.module.css';

type FaqCategory =
  | 'ALL'
  | 'Getting Started'
  | 'Requests & Proposals'
  | 'Posting Fee'
  | 'Bookings & Safety';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'ALL'>;
  questionEn: string;
  questionAm: string;
  answerEn: string;
  answerAm: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-hire',
    category: 'Getting Started',
    questionEn: 'How do I hire a service provider in Addis Ababa?',
    questionAm: 'በአዲስ አበባ አገልግሎት ሰጪ እንዴት መቅጠር እችላለሁ?',
    answerEn:
      'Browse platform-verified providers and send a Direct Invitation, or publish an open Job Posting to compare transparent ETB proposals before confirming a Booking.',
    answerAm:
      'በመድረኩ የተገመገሙ ባለሙያዎችን በመፈለግ ቀጥታ ግብዣ መላክ ወይም ክፍት የስራ ማስታወቂያ ለጥፈው የETB ሀሳቦችን ማወዳደር ይችላሉ።',
  },
  {
    id: 'faq-invitation',
    category: 'Requests & Proposals',
    questionEn: 'Does accepting a direct invitation create a Booking automatically?',
    questionAm: 'ቀጥታ ግብዣን መቀበል ቀጠሮን በራስ-ሰር ይፈጥራል?',
    answerEn:
      'No. Direct Invitation acceptance only indicates provider interest. The provider still submits a formal ETB proposal, and a Booking is confirmed only when the customer accepts that proposal with scheduled start and end times.',
    answerAm:
      'አይደለም። ግብዣን መቀበል ፍላጎትን ብቻ ያመለክታል። ባለሙያው የዋጋ ሀሳብ ካቀረበ በኋላ ደንበኛው ጊዜ መርጦ ሲያረጋግጥ ብቻ ቀጠሮ ይፈጠራል።',
  },
  {
    id: 'faq-posting-fee',
    category: 'Posting Fee',
    questionEn: 'How much does the Job Posting fee cost and when does it apply?',
    questionAm: 'የስራ ማስታወቂያ ክፍያ ስንት ነው? መቼስ ይከፈላል?',
    answerEn:
      'Open Job Postings require the server-configured ETB 100 Posting Fee verification before becoming OPEN in the provider job feed. Direct Invitations have no posting fee.',
    answerAm:
      'ክፍት የስራ ማስታወቂያዎች ለባለሙያዎች ከመታየታቸው በፊት የETB 100 የማስታወቂያ ክፍያ ማረጋገጫ ይጠይቃሉ። ቀጥታ ግብዣዎች ክፍያ የላቸውም።',
  },
  {
    id: 'faq-verification',
    category: 'Bookings & Safety',
    questionEn: 'What does LENNY platform verification represent?',
    questionAm: 'የLENNY የመድረክ ማረጋገጫ ምን ማለት ነው?',
    answerEn:
      'Platform verification reflects review of documents and information submitted to LENNY only. It is not a government background check, criminal-record check, or a safety/competence guarantee.',
    answerAm:
      'የመድረክ ማረጋገጫ ለLENNY የቀረቡ ሰነዶችን እና መረጃዎችን ግምገማ ብቻ ያመለክታል፤ የመንግስት የወንጀል ማጣሪያ ወይም ዋስትና አይደለም።',
  },
  {
    id: 'faq-dispute',
    category: 'Bookings & Safety',
    questionEn: 'What happens when I open a Booking Dispute?',
    questionAm: 'የቀጠሮ ክርክር ስከፍት ምን ይከሰታል?',
    answerEn:
      'Opening a BOOKING_DISPUTE moves an eligible Booking to UNDER_REVIEW so the LENNY support team can review submitted details and record a resolution outcome. LENNY does not process or reverse service payments.',
    answerAm:
      'የቀጠሮ ክርክር መክፈት ብቁ ቀጠሮን ለድጋፍ ቡድን ግምገማ ወደ UNDER_REVIEW ያሸጋግራል። መድረኩ የአገልግሎት ክፍያ አያስተናግድም።',
  },
];

const FAQ_CATEGORIES: FaqCategory[] = [
  'ALL',
  'Getting Started',
  'Requests & Proposals',
  'Posting Fee',
  'Bookings & Safety',
];

const REPORT_CATEGORIES: ReportCategory[] = [
  'HARASSMENT',
  'SAFETY',
  'SPAM',
  'FRAUD',
  'INAPPROPRIATE_CONTENT',
  'OTHER',
];

function getCaseTone(status: string): BadgeTone {
  switch (status) {
    case 'RESOLVED':
      return 'success';
    case 'IN_REVIEW':
      return 'warning';
    case 'CLOSED':
      return 'neutral';
    default:
      return 'brand';
  }
}

function formatDateTime(iso: string, isAm: boolean): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

/**
 * Shared Help, Support & Dispute Cases (`/support`) matching Figma `2130:6506`.
 * Public visitors browse FAQs without firing private `/me/*` requests; authenticated
 * ACTIVE participants manage own support cases, dispute submissions, and moderation reports.
 */
export function HelpSupportPage() {
  const { language } = useLanguage();
  const { httpClient, session } = useAuthSession();
  const [searchParams] = useSearchParams();
  const service = useMemo(() => createCommunicationService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const isAuthenticatedParticipant = Boolean(
    session.isAuthenticated && session.user?.status === 'ACTIVE',
  );

  // Public FAQ state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<FaqCategory>('ALL');
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>('faq-hire');

  // Authenticated Support Cases & Reports
  const [cases, setCases] = useState<SupportCaseResponse[]>([]);
  const [casesPageMeta, setCasesPageMeta] = useState<PageResponse<SupportCaseResponse> | null>(null);
  const [reports, setReports] = useState<ReportResponse[]>([]);
  const [isLoadingPrivate, setIsLoadingPrivate] = useState(false);
  const [privateLoadError, setPrivateLoadError] = useState<unknown>(null);

  // Case Detail Drawer
  const [drawerCase, setDrawerCase] = useState<SupportCaseResponse | null>(null);
  const [isLoadingCaseDetail, setIsLoadingCaseDetail] = useState(false);
  const [drawerError, setDrawerError] = useState<unknown>(null);

  // Sidebar Forms
  const [formTab, setFormTab] = useState<'support' | 'report'>('support');
  const [caseType, setCaseType] = useState<SupportCaseType>('SUPPORT');
  const [caseBookingId, setCaseBookingId] = useState('');
  const [caseRequestId, setCaseRequestId] = useState('');
  const [caseDescription, setCaseDescription] = useState('');
  const [caseValidationError, setCaseValidationError] = useState<string | null>(null);
  const [isSubmittingCase, setIsSubmittingCase] = useState(false);

  const [reportedAccountId, setReportedAccountId] = useState('');
  const [reportCategory, setReportCategory] = useState<ReportCategory>('SAFETY');
  const [reportEntityType, setReportEntityType] = useState<'' | ReportEntityType>('');
  const [reportEntityId, setReportEntityId] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [reportValidationError, setReportValidationError] = useState<string | null>(null);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const [submitError, setSubmitError] = useState<unknown>(null);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);

  const caseTypeId = useId();
  const caseBookingInputId = useId();
  const caseRequestInputId = useId();
  const caseDescId = useId();
  const repAccId = useId();
  const repCatId = useId();
  const repEntTypeId = useId();
  const repEntId = useId();
  const repDescId = useId();

  const loadPrivateData = useCallback(
    async (signal?: AbortSignal) => {
      if (!isAuthenticatedParticipant) return;
      setIsLoadingPrivate(true);
      setPrivateLoadError(null);
      try {
        const [casesRes, reportsRes] = await Promise.all([
          service.listSupportCases({ page: 0, size: 20 }, signal),
          service.listReports({ page: 0, size: 20 }, signal),
        ]);
        if (signal?.aborted) return;
        setCases(casesRes.items);
        setCasesPageMeta(casesRes);
        setReports(reportsRes.items);
        setIsLoadingPrivate(false);
      } catch (err) {
        if (signal?.aborted) return;
        setPrivateLoadError(err);
        setIsLoadingPrivate(false);
      }
    },
    [isAuthenticatedParticipant, service],
  );

  useEffect(() => {
    if (!isAuthenticatedParticipant) return;
    const controller = new AbortController();
    void loadPrivateData(controller.signal);
    return () => controller.abort();
  }, [isAuthenticatedParticipant, loadPrivateData]);

  const handleOpenCaseDrawer = useCallback(
    async (caseId: string) => {
      setDrawerError(null);
      setIsLoadingCaseDetail(true);
      try {
        const detail = await service.getSupportCase(caseId);
        setDrawerCase(detail);
      } catch (err) {
        setDrawerError(err);
      } finally {
        setIsLoadingCaseDetail(false);
      }
    },
    [service],
  );

  const deepLinkedCaseId = searchParams.get('caseId');
  useEffect(() => {
    if (isAuthenticatedParticipant && deepLinkedCaseId) {
      void handleOpenCaseDrawer(deepLinkedCaseId);
    }
  }, [deepLinkedCaseId, handleOpenCaseDrawer, isAuthenticatedParticipant]);

  const handleSubmitSupportCase = async (event: FormEvent) => {
    event.preventDefault();
    if (!isAuthenticatedParticipant || isSubmittingCase) return;
    setCaseValidationError(null);
    setSubmitError(null);
    setSubmitNotice(null);

    const trimmedBooking = caseBookingId.trim();
    const trimmedRequest = caseRequestId.trim();
    const trimmedDesc = caseDescription.trim();

    if (caseType === 'BOOKING_DISPUTE' && trimmedBooking.length === 0) {
      setCaseValidationError(
        isAm
          ? 'ለBOOKING_DISPUTE የቀጠሮ መለያ (Booking ID) ያስፈልጋል።'
          : 'Booking ID is required for a Booking Dispute.',
      );
      return;
    }

    if (trimmedDesc.length < 5 || trimmedDesc.length > 4000) {
      setCaseValidationError(
        isAm
          ? 'እባክዎ ከ5 እስከ 4,000 ቁምፊ መግለጫ ያስገቡ።'
          : 'Please enter a case description (5–4,000 characters).',
      );
      return;
    }

    setIsSubmittingCase(true);
    try {
      const created = await service.createSupportCase({
        type: caseType,
        description: trimmedDesc,
        ...(trimmedBooking ? { bookingId: trimmedBooking } : {}),
        ...(trimmedRequest ? { requestId: trimmedRequest } : {}),
      });
      setCases((prev) => [created, ...prev]);
      setCaseBookingId('');
      setCaseRequestId('');
      setCaseDescription('');
      setSubmitNotice(
        caseType === 'BOOKING_DISPUTE'
          ? isAm
            ? 'የክርክር ጉዳይዎ ቀርቧል። ብቁ ቀጠሮ ለመድረክ ግምገማ ወደ UNDER_REVIEW ይሸጋገራል።'
            : 'Dispute case submitted. Eligible booking moved to UNDER_REVIEW for platform review.'
          : isAm
            ? 'የድጋፍ ጥያቄዎ ቀርቧል።'
            : 'Support request submitted.',
      );
    } catch (err) {
      setSubmitError(err);
    } finally {
      setIsSubmittingCase(false);
    }
  };

  const handleSubmitReport = async (event: FormEvent) => {
    event.preventDefault();
    if (!isAuthenticatedParticipant || isSubmittingReport) return;
    setReportValidationError(null);
    setSubmitError(null);
    setSubmitNotice(null);

    const trimmedAcc = reportedAccountId.trim();
    const trimmedDesc = reportDescription.trim();
    const trimmedEntityId = reportEntityId.trim();

    if (trimmedAcc.length === 0) {
      setReportValidationError(
        isAm ? 'የተጠሪው መለያ (Account ID) ያስፈልጋል።' : 'Reported Account ID is required.',
      );
      return;
    }
    if (trimmedDesc.length < 5 || trimmedDesc.length > 2000) {
      setReportValidationError(
        isAm
          ? 'እባክዎ ከ5 እስከ 2,000 ቁምፊ የሪፖርት መግለጫ ያስገቡ።'
          : 'Please provide a report description (5–2,000 characters).',
      );
      return;
    }

    setIsSubmittingReport(true);
    try {
      const created = await service.createReport({
        reportedAccountId: trimmedAcc,
        category: reportCategory,
        description: trimmedDesc,
        ...(reportEntityType ? { relatedEntityType: reportEntityType } : {}),
        ...(trimmedEntityId ? { relatedEntityId: trimmedEntityId } : {}),
      });
      setReports((prev) => [created, ...prev]);
      setReportedAccountId('');
      setReportEntityType('');
      setReportEntityId('');
      setReportDescription('');
      setSubmitNotice(
        isAm ? 'ሪፖርትዎ ለግምገማ ቀርቧል።' : 'Moderation report submitted.',
      );
    } catch (err) {
      setSubmitError(err);
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) return false;
      if (!q) return true;
      const hay = `${item.questionEn} ${item.answerEn} ${item.questionAm} ${item.answerAm}`.toLowerCase();
      return hay.includes(q);
    });
  }, [searchQuery, selectedCategory]);

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link to="/" className={styles.breadcrumbLink}>
            {isAm ? 'መነሻ' : 'Home'}
          </Link>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>
            {isAm ? 'እርዳታ እና ድጋፍ' : 'Help & Support'}
          </span>
        </nav>

        <header className={styles.heroHeader}>
          <div className={styles.titleRow}>
            <h1 className={styles.pageTitle}>{isAm ? 'እርዳታ እና ድጋፍ' : 'Help & Support'}</h1>
            <Badge tone="brand">
              {isAm ? 'አዲስ አበባ የድጋፍ ማዕከል' : 'Addis Ababa Support Desk'}
            </Badge>
          </div>
          <p className={styles.pageSubtitle}>
            {isAm
              ? 'መልሶችን ያግኙ፣ የመድረክ ደንቦችን ይመልከቱ እና የድጋፍ ወይም የክርክር ጉዳዮችን ይከታተሉ።'
              : 'Find answers to Addis Ababa marketplace questions and manage your support cases or moderation reports.'}
          </p>

          <Card padding="md">
            <div className={styles.searchCard}>
              <input
                type="search"
                className={styles.searchInput}
                aria-label={isAm ? 'የእርዳታ ፍለጋ' : 'Search help knowledge base'}
                placeholder={
                  isAm
                    ? "እርዳታ ይፈልጉ... (ለምሳሌ 'posting fee', 'verification')"
                    : "Search for help... (e.g. 'posting fee', 'verification', 'booking')"
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <div className={styles.categoryStrip}>
                {FAQ_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`${styles.catPill} ${
                      selectedCategory === cat ? styles.catPillActive : ''
                    }`.trim()}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    {cat === 'ALL' ? (isAm ? 'ሁሉም ምድቦች' : 'All Categories') : cat}
                  </button>
                ))}
              </div>
            </div>
          </Card>
        </header>

        <div className={styles.grid70_30}>
          {/* Left 70%: FAQ + My Support Cases + My Reports */}
          <div className={styles.mainCol}>
            <section aria-labelledby="faq-heading">
              <div className={styles.sectionHeader}>
                <h2 id="faq-heading" className={styles.sectionTitle}>
                  {isAm ? 'ተደጋጋሚ ጥያቄዎች' : 'Browse Knowledge Base'}
                </h2>
                <Badge tone="neutral">{filteredFaqs.length} articles</Badge>
              </div>

              {filteredFaqs.length === 0 ? (
                <Card padding="md">
                  <EmptyState
                    title={isAm ? 'ተዛማጅ ጥያቄ አልተገኘም' : 'No matching FAQ articles'}
                    description={
                      isAm
                        ? 'የፍለጋ ቃሉን ይቀይሩ ወይም ሁሉንም ምድቦች ይምረጡ።'
                        : 'Try a different keyword or reset the category filter.'
                    }
                  />
                </Card>
              ) : (
                <div className={styles.faqList}>
                  {filteredFaqs.map((item) => {
                    const isOpen = expandedFaqId === item.id;
                    return (
                      <div key={item.id} className={styles.faqItem}>
                        <button
                          type="button"
                          className={styles.faqTrigger}
                          aria-expanded={isOpen}
                          onClick={() => setExpandedFaqId(isOpen ? null : item.id)}
                        >
                          <span>{isAm ? item.questionAm : item.questionEn}</span>
                          <span aria-hidden="true">{isOpen ? '−' : '+'}</span>
                        </button>
                        {isOpen ? (
                          <div className={styles.faqAnswer}>
                            {isAm ? item.answerAm : item.answerEn}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Authenticated Support Cases & Reports */}
            <section aria-labelledby="my-cases-heading">
              <div className={styles.sectionHeader}>
                <h2 id="my-cases-heading" className={styles.sectionTitle}>
                  {isAm ? 'የእኔ የድጋፍ ጉዳዮች' : 'My Support Cases'}
                </h2>
                {isAuthenticatedParticipant ? (
                  <Badge tone="brand">
                    {casesPageMeta?.totalItems ?? cases.length} {isAm ? 'ጉዳዮች' : 'Cases'}
                  </Badge>
                ) : null}
              </div>

              {!isAuthenticatedParticipant ? (
                <Card padding="lg">
                  <EmptyState
                    title={isAm ? 'የድጋፍ ጉዳዮችን ለማየት ይግቡ' : 'Sign in to view or open support cases'}
                    description={
                      isAm
                        ? 'የግል የድጋፍ ጉዳዮች፣ የቀጠሮ ክርክሮች እና የሪፖርት ታሪኮች ለተረጋገጡ ተሳታፊዎች ብቻ ይገኛሉ።'
                        : 'Support cases, booking disputes, and moderation reports require an active participant session.'
                    }
                    action={
                      <Link
                        to="/auth/login?next=%2Fsupport"
                        className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                      >
                        {isAm ? 'ጉዳዮችን ለማየት ይግቡ' : 'Log In to View Cases'}
                      </Link>
                    }
                  />
                </Card>
              ) : isLoadingPrivate ? (
                <Skeleton width="100%" height="180px" radius="lg" />
              ) : privateLoadError ? (
                <ProblemAlert
                  error={privateLoadError}
                  action={
                    <Button size="sm" variant="secondary" onClick={() => void loadPrivateData()}>
                      {isAm ? 'እንደገና ሞክር' : 'Retry'}
                    </Button>
                  }
                />
              ) : (
                <div className={styles.stack} style={{ gap: 'var(--space-6)' }}>
                  <Card padding="md">
                    {cases.length === 0 ? (
                      <EmptyState
                        title={isAm ? 'ምንም የድጋፍ ጉዳይ የለም' : 'No support cases submitted'}
                        description={
                          isAm
                            ? 'በቀኝ በኩል ያለውን ቅጽ በመጠቀም አዲስ የድጋፍ ወይም የክርክር ጉዳይ መክፈት ይችላሉ።'
                            : 'Use the form on the right to open a support inquiry or booking dispute.'
                        }
                      />
                    ) : (
                      <div className={styles.tableScroll}>
                        <table className={styles.table}>
                          <thead>
                            <tr>
                              <th>{isAm ? 'መለያ' : 'Case Ref'}</th>
                              <th>{isAm ? 'አይነት' : 'Type'}</th>
                              <th>{isAm ? 'መግለጫ' : 'Description'}</th>
                              <th>{isAm ? 'ሁኔታ' : 'Status'}</th>
                              <th>{isAm ? 'እርምጃ' : 'Action'}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {cases.map((c) => (
                              <tr key={c.id}>
                                <td className="lenny-tabular-nums">{c.id}</td>
                                <td>{c.type}</td>
                                <td>{c.description}</td>
                                <td>
                                  <Badge tone={getCaseTone(c.status)}>{c.status}</Badge>
                                </td>
                                <td>
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => void handleOpenCaseDrawer(c.id)}
                                  >
                                    {isAm ? 'ዝርዝር ይመልከቱ' : 'View Details'}
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Card>

                  <div>
                    <div className={styles.sectionHeader}>
                      <h2 className={styles.sectionTitle}>
                        {isAm ? 'የእኔ ሪፖርቶች' : 'My Reports'}
                      </h2>
                      <Badge tone="neutral">{reports.length}</Badge>
                    </div>
                    <Card padding="md">
                      {reports.length === 0 ? (
                        <EmptyState
                          title={isAm ? 'ምንም ሪፖርት አልቀረበም' : 'No moderation reports submitted'}
                          description={
                            isAm
                              ? 'የተላኩ የደህንነት ወይም የስነምግባር ሪፖርቶች ሁኔታ እዚህ ይታያል።'
                              : 'Moderation reports you submit appear here with their current review status.'
                          }
                        />
                      ) : (
                        <div className={styles.tableScroll}>
                          <table className={styles.table}>
                            <thead>
                              <tr>
                                <th>{isAm ? 'ምድብ' : 'Category'}</th>
                                <th>{isAm ? 'ዝርዝር' : 'Description'}</th>
                                <th>{isAm ? 'ሁኔታ' : 'Status'}</th>
                                <th>{isAm ? 'ቀን' : 'Submitted'}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {reports.map((r) => (
                                <tr key={r.id}>
                                  <td>{r.category}</td>
                                  <td>{r.description}</td>
                                  <td>
                                    <Badge tone={getCaseTone(r.status)}>{r.status}</Badge>
                                  </td>
                                  <td>{formatDateTime(r.createdAt, isAm)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </Card>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Right 30% Sticky Sidebar */}
          <aside className={styles.sidebarCol}>
            <Card padding="lg">
              {isAuthenticatedParticipant ? (
                <>
                  <div
                    className={styles.sidebarTabs}
                    role="tablist"
                    aria-label={isAm ? 'የድጋፍ ቅጾች' : 'Support submission forms'}
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={formTab === 'support'}
                      className={`${styles.sidebarTab} ${
                        formTab === 'support' ? styles.sidebarTabActive : ''
                      }`.trim()}
                      onClick={() => setFormTab('support')}
                    >
                      {isAm ? 'ድጋፍ / ክርክር' : 'Support / Dispute'}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={formTab === 'report'}
                      className={`${styles.sidebarTab} ${
                        formTab === 'report' ? styles.sidebarTabActive : ''
                      }`.trim()}
                      onClick={() => setFormTab('report')}
                    >
                      {isAm ? 'ሪፖርት ላክ' : 'Submit Report'}
                    </button>
                  </div>

                  {submitError ? <ProblemAlert error={submitError} /> : null}
                  {submitNotice ? (
                    <div className={styles.successBanner} role="status">
                      {submitNotice}
                    </div>
                  ) : null}

                  {formTab === 'support' ? (
                    <form
                      onSubmit={(e) => void handleSubmitSupportCase(e)}
                      className={styles.stack}
                      noValidate
                    >
                      <label htmlFor={caseTypeId} className={styles.fieldLabel}>
                        {isAm ? 'የጉዳይ አይነት' : 'Case Type'}
                      </label>
                      <select
                        id={caseTypeId}
                        className={styles.select}
                        value={caseType}
                        onChange={(e) => {
                          setCaseType(e.target.value as SupportCaseType);
                          setCaseValidationError(null);
                        }}
                      >
                        <option value="SUPPORT">SUPPORT</option>
                        <option value="BOOKING_DISPUTE">BOOKING_DISPUTE</option>
                      </select>

                      {caseType === 'BOOKING_DISPUTE' ? (
                        <div className={styles.disputeNotice}>
                          {isAm
                            ? 'BOOKING_DISPUTE ብቁ ቀጠሮን ለመድረክ ቡድን ግምገማ ወደ UNDER_REVIEW ያሸጋግራል።'
                            : 'Submitting a BOOKING_DISPUTE moves an eligible Booking to UNDER_REVIEW for platform review without promising refunds or a specific post-resolution state.'}
                        </div>
                      ) : null}

                      <label htmlFor={caseBookingInputId} className={styles.fieldLabel}>
                        {caseType === 'BOOKING_DISPUTE'
                          ? isAm
                            ? 'የቀጠሮ መለያ (Booking ID — አስፈላጊ)'
                            : 'Booking ID (Required)'
                          : isAm
                            ? 'የቀጠሮ መለያ (አማራጭ)'
                            : 'Booking ID (Optional)'}
                      </label>
                      <input
                        id={caseBookingInputId}
                        type="text"
                        className={styles.input}
                        value={caseBookingId}
                        onChange={(e) => setCaseBookingId(e.target.value)}
                        placeholder="UUID of the booking"
                      />

                      {caseType === 'SUPPORT' ? (
                        <>
                          <label htmlFor={caseRequestInputId} className={styles.fieldLabel}>
                            {isAm ? 'የጥያቄ መለያ (አማራጭ)' : 'Request ID (Optional)'}
                          </label>
                          <input
                            id={caseRequestInputId}
                            type="text"
                            className={styles.input}
                            value={caseRequestId}
                            onChange={(e) => setCaseRequestId(e.target.value)}
                            placeholder="UUID of the request"
                          />
                        </>
                      ) : null}

                      <label htmlFor={caseDescId} className={styles.fieldLabel}>
                        {isAm ? 'የጉዳዩ መግለጫ' : 'Case Description'}
                      </label>
                      <textarea
                        id={caseDescId}
                        className={styles.textarea}
                        rows={4}
                        maxLength={4000}
                        value={caseDescription}
                        onChange={(e) => setCaseDescription(e.target.value)}
                        placeholder={
                          isAm
                            ? 'ጉዳዩን በግልጽ ይግለጹ...'
                            : 'Describe how the LENNY support team can assist...'
                        }
                      />

                      {caseValidationError ? (
                        <span className={styles.fieldError} role="alert">
                          {caseValidationError}
                        </span>
                      ) : null}

                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        fullWidth
                        isLoading={isSubmittingCase}
                      >
                        {isAm ? 'የድጋፍ ጥያቄ ላክ' : 'Submit Support Request'}
                      </Button>
                    </form>
                  ) : (
                    <form
                      onSubmit={(e) => void handleSubmitReport(e)}
                      className={styles.stack}
                      noValidate
                    >
                      <label htmlFor={repAccId} className={styles.fieldLabel}>
                        {isAm ? 'ተጠሪ መለያ (Reported Account ID)' : 'Reported Account ID'}
                      </label>
                      <input
                        id={repAccId}
                        type="text"
                        className={styles.input}
                        value={reportedAccountId}
                        onChange={(e) => setReportedAccountId(e.target.value)}
                        placeholder="Account UUID"
                      />

                      <label htmlFor={repCatId} className={styles.fieldLabel}>
                        {isAm ? 'የሪፖርት ምድብ' : 'Report Category'}
                      </label>
                      <select
                        id={repCatId}
                        className={styles.select}
                        value={reportCategory}
                        onChange={(e) => setReportCategory(e.target.value as ReportCategory)}
                      >
                        {REPORT_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>

                      <label htmlFor={repEntTypeId} className={styles.fieldLabel}>
                        {isAm ? 'ተዛማጅ አይነት (አማራጭ)' : 'Related Entity Type (Optional)'}
                      </label>
                      <select
                        id={repEntTypeId}
                        className={styles.select}
                        value={reportEntityType}
                        onChange={(e) =>
                          setReportEntityType(e.target.value as '' | ReportEntityType)
                        }
                      >
                        <option value="">{isAm ? 'የለም' : 'None'}</option>
                        <option value="USER">USER</option>
                        <option value="REQUEST">REQUEST</option>
                        <option value="BOOKING">BOOKING</option>
                        <option value="CONVERSATION">CONVERSATION</option>
                      </select>

                      {reportEntityType ? (
                        <>
                          <label htmlFor={repEntId} className={styles.fieldLabel}>
                            {isAm ? 'ተዛማጅ መለያ' : 'Related Entity ID'}
                          </label>
                          <input
                            id={repEntId}
                            type="text"
                            className={styles.input}
                            value={reportEntityId}
                            onChange={(e) => setReportEntityId(e.target.value)}
                            placeholder="Entity UUID"
                          />
                        </>
                      ) : null}

                      <label htmlFor={repDescId} className={styles.fieldLabel}>
                        {isAm ? 'የሪፖርት መግለጫ' : 'Report Description'}
                      </label>
                      <textarea
                        id={repDescId}
                        className={styles.textarea}
                        rows={4}
                        maxLength={2000}
                        value={reportDescription}
                        onChange={(e) => setReportDescription(e.target.value)}
                        placeholder={
                          isAm
                            ? 'ስለ ሪፖርቱ ዝርዝር መረጃ ይጻፉ...'
                            : 'Provide clear context for platform moderators...'
                        }
                      />

                      {reportValidationError ? (
                        <span className={styles.fieldError} role="alert">
                          {reportValidationError}
                        </span>
                      ) : null}

                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        fullWidth
                        isLoading={isSubmittingReport}
                      >
                        {isAm ? 'የስነምግባር ሪፖርት ላክ' : 'Submit Moderation Report'}
                      </Button>
                    </form>
                  )}
                </>
              ) : (
                <div className={styles.stack}>
                  <h2 className={styles.sectionTitle} style={{ fontSize: 'var(--text-h3-size)' }}>
                    {isAm ? 'ተጨማሪ እርዳታ ይፈልጋሉ?' : 'Need Direct Assistance?'}
                  </h2>
                  <p className={styles.pageSubtitle}>
                    {isAm
                      ? 'የድጋፍ ጉዳይ ወይም የቀጠሮ ክርክር ለመክፈት ወደ መለያዎ ይግቡ።'
                      : 'Sign in to submit a support request, booking dispute, or moderation report.'}
                  </p>
                  <Link
                    to="/auth/login?next=%2Fsupport"
                    className={getButtonClassName({ variant: 'primary', size: 'md', fullWidth: true })}
                  >
                    {isAm ? 'ይግቡ እና ድጋፍ ያግኙ' : 'Log In to Contact Support'}
                  </Link>
                </div>
              )}
            </Card>

            <div className={styles.emergencyCard}>
              <h2 className={styles.emergencyTitle}>
                {isAm ? 'በአዲስ አበባ የአደጋ ጊዜ ስልኮች' : 'Safety First in Addis Ababa'}
              </h2>
              <p className={styles.pageSubtitle}>
                {isAm
                  ? 'ለአፋጣኝ የአካል፣ የእሳት ወይም የኤሌክትሪክ አደጋ ወዲያውኑ የአካባቢ የአደጋ ጊዜ አገልግሎቶችን ያነጋግሩ፡'
                  : 'For immediate physical danger, medical emergencies, or severe electrical hazards, contact local emergency services directly:'}
              </p>
              <div className={styles.emergencyRow}>
                <span>{isAm ? 'አዲስ አበባ ፖሊስ' : 'Addis Ababa Police'}</span>
                <span className={styles.emergencyNum}>991</span>
              </div>
              <div className={styles.emergencyRow}>
                <span>{isAm ? 'እሳት እና አደጋ ጊዜ' : 'Addis Fire & Emergency'}</span>
                <span className={styles.emergencyNum}>939</span>
              </div>
              <div className={styles.emergencyRow}>
                <span>{isAm ? 'የኢትዮጵያ ኤሌክትሪክ አገልግሎት' : 'Ethiopian Electric Utility'}</span>
                <span className={styles.emergencyNum}>905</span>
              </div>
            </div>
          </aside>
        </div>

        {/* Support Case Detail Drawer (Strictly excludes internalNote!) */}
        {drawerCase || isLoadingCaseDetail || drawerError ? (
          <div className={styles.drawerBackdrop}>
            <div
              className={styles.drawerPanel}
              role="dialog"
              aria-modal="true"
              aria-label={isAm ? 'የድጋፍ ጉዳይ ዝርዝር' : 'Support case details'}
            >
              <div className={styles.drawerHeader}>
                <h2 className={styles.sectionTitle} style={{ fontSize: 'var(--text-h3-size)' }}>
                  {isAm ? 'የድጋፍ ጉዳይ ዝርዝር' : 'Support Case Details'}
                </h2>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setDrawerCase(null);
                    setDrawerError(null);
                  }}
                >
                  {isAm ? 'ዝጋ' : 'Close Details'}
                </Button>
              </div>

              {isLoadingCaseDetail ? (
                <Skeleton width="100%" height="220px" radius="md" />
              ) : drawerError ? (
                <ProblemAlert error={drawerError} />
              ) : drawerCase ? (
                <div className={styles.stack}>
                  <div className={styles.metaRow}>
                    <span className={styles.metaKey}>{isAm ? 'የጉዳይ መለያ' : 'Case ID'}</span>
                    <span className={`${styles.metaVal} lenny-tabular-nums`}>{drawerCase.id}</span>
                  </div>
                  <div className={styles.metaRow}>
                    <span className={styles.metaKey}>{isAm ? 'ሁኔታ እና አይነት' : 'Status & Type'}</span>
                    <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: '4px' }}>
                      <Badge tone={getCaseTone(drawerCase.status)}>{drawerCase.status}</Badge>
                      <Badge tone="neutral">{drawerCase.type}</Badge>
                    </div>
                  </div>
                  <div className={styles.metaRow}>
                    <span className={styles.metaKey}>{isAm ? 'መግለጫ' : 'Description'}</span>
                    <span className={styles.metaVal}>{drawerCase.description}</span>
                  </div>
                  {drawerCase.bookingId ? (
                    <div className={styles.metaRow}>
                      <span className={styles.metaKey}>{isAm ? 'ተዛማጅ ቀጠሮ' : 'Booking Reference'}</span>
                      <span className={`${styles.metaVal} lenny-tabular-nums`}>
                        {drawerCase.bookingId}
                      </span>
                    </div>
                  ) : null}
                  {drawerCase.requestId ? (
                    <div className={styles.metaRow}>
                      <span className={styles.metaKey}>{isAm ? 'ተዛማጅ ጥያቄ' : 'Request Reference'}</span>
                      <span className={`${styles.metaVal} lenny-tabular-nums`}>
                        {drawerCase.requestId}
                      </span>
                    </div>
                  ) : null}
                  <div className={styles.metaRow}>
                    <span className={styles.metaKey}>{isAm ? 'የመጨረሻ ውጤት' : 'Resolution Outcome'}</span>
                    <span className={styles.metaVal}>
                      {drawerCase.resolutionOutcome ??
                        (isAm ? 'በግምገማ ላይ ነው (ገና ውጤት የለም)' : 'Pending platform review')}
                    </span>
                  </div>
                  <div className={styles.metaRow}>
                    <span className={styles.metaKey}>{isAm ? 'የተፈጠረበት ቀን' : 'Created'}</span>
                    <span className={styles.metaVal}>
                      {formatDateTime(drawerCase.createdAt, isAm)}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
