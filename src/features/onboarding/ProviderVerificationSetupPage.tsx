import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { fetchProtectedMediaBlobUrl, type ProtectedMediaHandle } from '@/api/mediaLoader';
import type {
  ProviderOnboardingStatusResponse,
  VerificationEvidenceResponse,
  VerificationResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  getButtonClassName,
  Input,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import type { VerificationEvidenceUploadItem } from './customerOnboardingService';
import { ProviderOnboardingStepper } from './components/ProviderOnboardingStepper';
import { createProviderOnboardingService } from './providerOnboardingService';
import styles from './ProviderOnboarding.module.css';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const DEFAULT_EVIDENCE_TYPES = [
  'Identity evidence',
  'Professional qualification',
  'Trade license',
];

function deriveIdentifier(filename: string, index: number): string {
  const stem = filename
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return stem || `evidence-${index + 1}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTimestamp(iso: string | null | undefined, isAm: boolean): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

interface ActiveEvidencePreview {
  evidenceId: string;
  filename: string;
  objectUrl: string;
  contentType: string;
}

/**
 * Step 2 of 4 — Provider Verification Setup (`/provider/onboarding/verification`)
 * matching Figma `2130:8230` (`Page 21: Provider Verification Setup — LENNY Web`) with strict
 * platform-review-only copy reconciliation.
 */
export function ProviderVerificationSetupPage() {
  const { language } = useLanguage();
  const { sessionStore, httpClient } = useAuthSession();
  const isAm = language === 'AM';

  const service = useMemo(() => createProviderOnboardingService(httpClient), [httpClient]);
  const getAccessToken = useCallback(
    () => sessionStore.getSnapshot().accessToken,
    [sessionStore],
  );

  const [onboarding, setOnboarding] = useState<ProviderOnboardingStatusResponse | null>(null);
  const [verification, setVerification] = useState<VerificationResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const [selectedDocs, setSelectedDocs] = useState<VerificationEvidenceUploadItem[]>([]);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [previewError, setPreviewError] = useState<unknown>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
  const [activePreview, setActivePreview] = useState<ActiveEvidencePreview | null>(null);
  const previewHandleRef = useRef<ProtectedMediaHandle | null>(null);

  const docsInputId = useId();

  const revokeActivePreview = useCallback(() => {
    if (previewHandleRef.current) {
      previewHandleRef.current.revoke();
      previewHandleRef.current = null;
    }
    setActivePreview(null);
  }, []);

  useEffect(() => {
    return () => {
      if (previewHandleRef.current) {
        previewHandleRef.current.revoke();
        previewHandleRef.current = null;
      }
    };
  }, []);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [onboardingRes, verificationRes] = await Promise.all([
          service.getProviderOnboardingStatus(signal),
          service.getProviderVerification(signal),
        ]);
        if (signal?.aborted) return;

        setOnboarding(onboardingRes);
        setVerification(verificationRes);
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

  const handleSelectDocs = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    setSubmitError(null);
    setSubmitNotice(null);

    setSelectedDocs((prev) => {
      const next = [...prev];
      files.forEach((file, idx) => {
        if (next.length >= 10) return;
        const position = next.length + idx;
        next.push({
          file,
          identifier: deriveIdentifier(file.name, position),
          type: position === 0 ? 'Identity evidence' : 'Professional qualification',
        });
      });
      return next;
    });
  };

  const handleUpdateDoc = (index: number, field: 'identifier' | 'type', value: string) => {
    setSelectedDocs((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)),
    );
  };

  const handleRemoveDoc = (index: number) => {
    setSelectedDocs((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (selectedDocs.length === 0) return;

    setSubmitError(null);
    setSubmitNotice(null);

    for (const item of selectedDocs) {
      if (item.identifier.trim().length === 0 || item.type.trim().length < 2) {
        setSubmitError(
          new Error(
            isAm
              ? 'ለእያንዳንዱ ሰነድ መለያ እና የሰነድ አይነት (ቢያንስ 2 ቁምፊ) ያስገቡ።'
              : 'Each evidence item must include an identifier and type (at least 2 characters).',
          ),
        );
        return;
      }
      if (item.file.size > MAX_UPLOAD_BYTES) {
        setSubmitError(
          new Error(
            isAm
              ? 'እያንዳንዱ ሰነድ ከ10 MiB መብለጥ የለበትም።'
              : `File "${item.file.name}" exceeds the 10 MiB limit.`,
          ),
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const updatedVerification = await service.submitProviderVerification(selectedDocs);
      const updatedOnboarding = await service.getProviderOnboardingStatus();
      setVerification(updatedVerification);
      setOnboarding(updatedOnboarding);
      setSelectedDocs([]);
      setSubmitNotice(
        isAm
          ? 'የማረጋገጫ ሰነዶችዎ ለመድረክ አስተዳዳሪ ግምገማ ቀርበዋል።'
          : 'Verification evidence submitted for administrator review.',
      );
    } catch (err) {
      setSubmitError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePreviewEvidence = async (ev: VerificationEvidenceResponse) => {
    setPreviewError(null);
    if (activePreview?.evidenceId === ev.id) {
      revokeActivePreview();
      return;
    }

    revokeActivePreview();
    setLoadingPreviewId(ev.id);
    try {
      const handle = await fetchProtectedMediaBlobUrl(ev.downloadPath, getAccessToken);
      previewHandleRef.current = handle;
      setActivePreview({
        evidenceId: ev.id,
        filename: ev.originalFilename,
        objectUrl: handle.objectUrl,
        contentType: handle.contentType,
      });
    } catch (err) {
      setPreviewError(err);
    } finally {
      setLoadingPreviewId(null);
    }
  };

  const verificationStatus = verification?.status ?? onboarding?.verificationStatus ?? 'PENDING';
  const submittedAt = verification?.submittedAt ?? onboarding?.verificationSubmittedAt ?? null;
  const isPendingLocked = verificationStatus === 'PENDING' && submittedAt !== null;

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper1160}`}>
        <ProviderOnboardingStepper
          activeStep={2}
          setupComplete={onboarding?.setupComplete ?? false}
          verificationStatus={verificationStatus}
          marketplaceEligible={onboarding?.marketplaceEligible ?? false}
          isAm={isAm}
          title={isAm ? 'የባለሙያ መገለጫዎን ያረጋግጡ' : 'Verify Your Professional Profile'}
          subtitle={
            isAm
              ? 'በአዲስ አበባ የLENNY አስተዳዳሪ ግምገማ ለማግኘት የማንነት እና የሙያ ሰነዶችን ያቅርቡ።'
              : 'Submit supporting identity and qualification documents for review by a LENNY platform administrator.'
          }
        />

        {isLoading ? (
          <Card padding="lg">
            <div
              className={styles.skeletonStack}
              role="status"
              aria-label="Loading verification status"
            >
              <Skeleton width="38%" height="28px" radius="sm" />
              <Skeleton width="100%" height="96px" radius="lg" />
              <Skeleton width="100%" height="180px" radius="lg" />
            </div>
          </Card>
        ) : loadError ? (
          <ProblemAlert
            error={loadError}
            fallbackTitle={
              isAm ? 'የማረጋገጫ ሁኔታን መጫን አልተቻለም' : 'Unable to load verification details'
            }
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadData()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        ) : (
          <div className={styles.verifSplit}>
            {/* Left 8-col Main Form */}
            <div className={styles.verifMain}>
              <Card padding="lg">
                <div className={styles.sectionHeader}>
                  <div>
                    <h2 className={styles.sectionTitle}>
                      {isAm ? '1. የማረጋገጫ ሁኔታ እና ታሪክ' : '1. Verification Status & History'}
                    </h2>
                    <p className={styles.sectionSubtitle}>
                      {submittedAt
                        ? isAm
                          ? `የቀረበበት ቀን: ${formatTimestamp(submittedAt, isAm)}`
                          : `Last submitted: ${formatTimestamp(submittedAt, isAm)}`
                        : isAm
                          ? 'እስካሁን ሰነድ አልቀረበም።'
                          : 'No verification documents submitted yet.'}
                    </p>
                  </div>
                  <Badge
                    tone={
                      verificationStatus === 'APPROVED'
                        ? 'success'
                        : verificationStatus === 'REJECTED'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {verificationStatus}
                  </Badge>
                </div>

                {isPendingLocked ? (
                  <div className={`${styles.statusBanner} ${styles.statusWarning}`} role="status">
                    <p className={styles.statusBannerTitle}>
                      {isAm ? 'በመድረክ ግምገማ ላይ (Pending Platform Review)' : 'Pending Platform Review'}
                    </p>
                    <p className={styles.statusBannerBody}>
                      {isAm
                        ? 'የማረጋገጫ ሰነዶችዎ በአስተዳዳሪ ግምገማ ወረፋ ውስጥ ናቸው። ግምገማው እስኪጠናቀቅ ድረስ ዳግም መላክ አይቻልም።'
                        : 'Your submitted evidence is currently awaiting review by a LENNY administrator. Resubmission is locked while this submission is pending.'}
                    </p>
                  </div>
                ) : null}

                {verificationStatus === 'REJECTED' ? (
                  <div className={`${styles.statusBanner} ${styles.statusDanger}`} role="alert">
                    <p className={styles.statusBannerTitle}>
                      {isAm ? 'የማረጋገጫ ጥያቄ ተመልሷል' : 'Verification Submission Rejected'}
                    </p>
                    <p className={styles.statusBannerBody}>
                      {verification?.decisionReason ??
                        (isAm
                          ? 'እባክዎ ግልጽ እና የተሟሉ ሰነዶችን እንደገና ያቅርቡ።'
                          : 'Please upload updated, legible verification documents and resubmit.')}
                    </p>
                  </div>
                ) : null}

                {verificationStatus === 'APPROVED' ? (
                  <div className={`${styles.statusBanner} ${styles.statusSuccess}`} role="status">
                    <p className={styles.statusBannerTitle}>
                      {isAm ? 'የባለሙያ ማረጋገጫ ጸድቋል' : 'Verification Approved'}
                    </p>
                    <p className={styles.statusBannerBody}>
                      {isAm
                        ? 'የገበያ መለያዎ በአስተዳዳሪ ግምገማ ጸድቋል።'
                        : 'Your verification submission has been approved by a platform administrator.'}
                    </p>
                  </div>
                ) : null}

                {verification && verification.decisions.length > 0 ? (
                  <div style={{ marginTop: 'var(--space-4)' }}>
                    <h3 className={styles.sidebarHeading}>
                      {isAm ? 'የውሳኔ ታሪክ' : 'Review Decision History'}
                    </h3>
                    <ul className={styles.historyList}>
                      {verification.decisions.map((decision, idx) => (
                        <li key={`${decision.decidedAt}-${idx}`} className={styles.historyRow}>
                          <div className={styles.historyRowTop}>
                            <span className={styles.historyTitle}>{decision.resultingStatus}</span>
                            <span className={styles.historySub}>
                              {formatTimestamp(decision.decidedAt, isAm)}
                            </span>
                          </div>
                          <p className={styles.infoText}>{decision.reason}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </Card>

              <Card padding="lg">
                <form onSubmit={(e) => void handleSubmit(e)} className={styles.sectionStack}>
                  <div className={styles.sectionHeader} style={{ marginBottom: 0 }}>
                    <div>
                      <h2 className={styles.sectionTitle}>
                        {isAm ? '2. የማረጋገጫ ሰነዶችን ይላኩ' : '2. Upload Verification Evidence'}
                      </h2>
                      <p className={styles.sectionSubtitle}>
                        {isAm
                          ? '1–10 ፋይሎች (PDF፣ JPEG ወይም PNG፤ እያንዳንዱ ከፍተኛው 10 MiB)።'
                          : 'Attach 1–10 files (PDF, JPEG, or PNG, max 10 MiB per file) and label each item.'}
                      </p>
                    </div>
                  </div>

                  {submitError ? <ProblemAlert error={submitError} /> : null}
                  {submitNotice ? (
                    <div className={styles.successInlineBanner} role="status">
                      <span>{submitNotice}</span>
                      <Link
                        to="/provider/onboarding/availability"
                        className={styles.inlineStepLink}
                      >
                        {isAm ? 'ወደ የስራ ሰዓት ቀጥል →' : 'Continue to Availability →'}
                      </Link>
                    </div>
                  ) : null}

                  <div className={styles.uploadDropzone}>
                    <input
                      id={docsInputId}
                      type="file"
                      multiple
                      accept=".pdf,application/pdf,image/jpeg,image/png"
                      className="lenny-sr-only"
                      disabled={isPendingLocked || isSubmitting}
                      onChange={handleSelectDocs}
                    />
                    <label
                      htmlFor={docsInputId}
                      className={getButtonClassName({
                        variant: 'secondary',
                        size: 'md',
                        className: isPendingLocked ? styles.disabledLabel : undefined,
                      })}
                    >
                      {isAm ? 'የማረጋገጫ ሰነዶችን ይምረጡ' : 'Select Verification Documents'}
                    </label>
                    <p className={styles.uploadHint}>
                      {isAm
                        ? 'የማንነት መታወቂያ፣ የሙያ ብቃት ማረጋገጫ ወይም የንግድ ፈቃድ (PDF, JPEG, PNG)'
                        : 'National ID, trade qualification certificate, or business license (PDF, JPEG, PNG)'}
                    </p>
                  </div>

                  {selectedDocs.length > 0 ? (
                    <ul className={styles.docList}>
                      {selectedDocs.map((item, idx) => (
                        <li key={`${item.file.name}-${idx}`} className={styles.docItem}>
                          <div className={styles.docMetaHeader}>
                            <span className={styles.docFileName}>{item.file.name}</span>
                            <span className={styles.docFileSize}>
                              {formatFileSize(item.file.size)}
                            </span>
                          </div>
                          <div className={styles.docInputsGrid}>
                            <Input
                              label={isAm ? 'የሰነድ መለያ' : 'Document Identifier'}
                              value={item.identifier}
                              onChange={(e) => handleUpdateDoc(idx, 'identifier', e.target.value)}
                              maxLength={100}
                              required
                            />
                            <Input
                              label={isAm ? 'የሰነድ አይነት' : 'Document Type'}
                              value={item.type}
                              onChange={(e) => handleUpdateDoc(idx, 'type', e.target.value)}
                              minLength={2}
                              maxLength={100}
                              required
                            />
                          </div>
                          <div className={styles.presetPills}>
                            {DEFAULT_EVIDENCE_TYPES.map((presetType) => (
                              <button
                                key={presetType}
                                type="button"
                                className={styles.presetMiniBtn}
                                onClick={() => handleUpdateDoc(idx, 'type', presetType)}
                              >
                                {presetType}
                              </button>
                            ))}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleRemoveDoc(idx)}
                            >
                              {isAm ? 'አስወግድ' : 'Remove'}
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState
                      title={isAm ? 'ምንም አዲስ ሰነድ አልተመረጠም' : 'No new documents queued'}
                      description={
                        isPendingLocked
                          ? isAm
                            ? 'የቀረበው ሰነድ በመድረክ ግምገማ ላይ ነው።'
                            : 'Your current submission is locked for administrator review.'
                          : isAm
                            ? 'ፋይሎችን ከመረጡ በኋላ መለያ እና አይነት በማረጋገጥ ይላኩ።'
                            : 'Select PDF, JPEG, or PNG files above to pair metadata descriptors and submit.'
                      }
                    />
                  )}

                  {verification && verification.submissions.length > 0 ? (
                    <div className={styles.sectionStack}>
                      <h3 className={styles.sidebarHeading}>
                        {isAm ? 'ቀደም ሲል የቀረቡ ሰነዶች' : 'Previously Uploaded Evidence'}
                      </h3>
                      {previewError ? <ProblemAlert error={previewError} /> : null}
                      <ul className={styles.historyList}>
                        {verification.submissions.flatMap((sub) =>
                          sub.evidence.map((ev) => {
                            const isPreviewOpen = activePreview?.evidenceId === ev.id;
                            return (
                              <li key={ev.id} className={styles.historyRow}>
                                <div className={styles.historyRowTop}>
                                  <div>
                                    <span className={styles.historyTitle}>
                                      {ev.originalFilename} ({ev.identifier})
                                    </span>
                                    <span className={styles.historySub}>
                                      {ev.type} · {formatFileSize(ev.sizeBytes)} ·{' '}
                                      {formatTimestamp(ev.uploadedAt, isAm)}
                                    </span>
                                  </div>
                                  <div className={styles.historyActions}>
                                    <Badge tone="neutral">{ev.contentType}</Badge>
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      isLoading={loadingPreviewId === ev.id}
                                      onClick={() => void handlePreviewEvidence(ev)}
                                    >
                                      {isPreviewOpen
                                        ? isAm
                                          ? 'ዝጋ'
                                          : 'Close Preview'
                                        : isAm
                                          ? 'እይታ / አውርድ'
                                          : 'Preview / Download'}
                                    </Button>
                                  </div>
                                </div>

                                {isPreviewOpen && activePreview ? (
                                  <div className={styles.previewBox}>
                                    <div className={styles.previewHeader}>
                                      <span className={styles.historyTitle}>
                                        {activePreview.filename}
                                      </span>
                                      <a
                                        href={activePreview.objectUrl}
                                        download={activePreview.filename}
                                        className={getButtonClassName({
                                          variant: 'ghost',
                                          size: 'sm',
                                        })}
                                      >
                                        {isAm ? 'ፋይል አውርድ' : 'Download File'}
                                      </a>
                                    </div>
                                    {activePreview.contentType.startsWith('image/') ? (
                                      <img
                                        src={activePreview.objectUrl}
                                        alt={activePreview.filename}
                                        className={styles.previewImage}
                                      />
                                    ) : (
                                      <p className={styles.infoText}>
                                        {isAm
                                          ? 'የተጠበቀ ሰነድ ተዘጋጅቷል። ለመክፈት "ፋይል አውርድ" የሚለውን ይጫኑ።'
                                          : 'Protected document loaded via authenticated download. Use Download File above to open.'}
                                      </p>
                                    )}
                                  </div>
                                ) : null}
                              </li>
                            );
                          }),
                        )}
                      </ul>
                    </div>
                  ) : null}

                  <div className={styles.footerActions}>
                    <Link
                      to="/provider/onboarding/profile"
                      className={getButtonClassName({ variant: 'ghost', size: 'md' })}
                    >
                      {isAm ? '← ወደ መገለጫ ተመለስ' : '← Back to Profile'}
                    </Link>

                    <div className={styles.footerRightGroup}>
                      <Link
                        to="/provider/onboarding/availability"
                        className={getButtonClassName({ variant: 'secondary', size: 'md' })}
                      >
                        {isPendingLocked
                          ? isAm
                            ? 'ወደ የስራ ሰዓት ቀጥል →'
                            : 'Continue to Availability →'
                          : isAm
                            ? 'ለአሁኑ ዝለል / ወደ የስራ ሰዓት ቀጥል'
                            : 'Skip for Now / Continue to Availability'}
                      </Link>
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        isLoading={isSubmitting}
                        disabled={isPendingLocked || selectedDocs.length === 0}
                      >
                        {isAm ? 'የማረጋገጫ ሰነዶችን ላክ' : 'Submit Verification Evidence'}
                      </Button>
                    </div>
                  </div>
                </form>
              </Card>

              <div className={styles.twoCardInfoGrid}>
                <Card padding="md" elevated={false}>
                  <h3 className={styles.sidebarHeading}>
                    {isAm ? 'የግል ሰነድ ጥበቃ' : 'Private Compliance Storage'}
                  </h3>
                  <p className={styles.infoText}>
                    {isAm
                      ? 'የማንነት እና የሙያ ሰነዶችዎ በተጠበቀ ሁኔታ ለአስተዳዳሪ ግምገማ ብቻ ይቀመጣሉ፤ ለደንበኞች በይፋ አይታዩም።'
                      : 'Your identification and qualification files are stored privately for administrative review and are never shown to customers or displayed on your public profile.'}
                  </p>
                </Card>

                <Card padding="md" elevated={false}>
                  <h3 className={styles.sidebarHeading}>
                    {isAm ? 'የግምገማ ሂደት' : 'Pending Review Workflow'}
                  </h3>
                  <p className={styles.infoText}>
                    {isAm
                      ? 'ሰነዶችዎን ካስገቡ በኋላ ወደ "Pending" ሁኔታ ይገባሉ፤ ግምገማው በሂደት ላይ እያለ የስራ ሰዓትዎን ማዋቀር መቀጠል ይችላሉ።'
                      : 'Your submission enters Pending status upon upload. You can continue configuring your weekly availability while an administrator reviews your submission.'}
                  </p>
                </Card>
              </div>
            </div>

            {/* Right 4-col Sidebar (renders above dropzone on <1024px) */}
            <aside className={styles.verifSidebar} aria-label="Platform verification disclosure">
              <Card padding="lg">
                <h2 className={styles.sidebarHeading}>
                  {isAm ? 'የመድረክ ግምገማ ወሰን' : 'Platform Review Scope'}
                </h2>
                <div className={styles.sidebarList}>
                  <p>
                    {isAm
                      ? 'ማረጋገጫ የሚያመለክተው በLENNY አስተዳዳሪ የቀረቡ ሰነዶችን እና መረጃዎችን መገምገም ብቻ ነው፤ ውጫዊ ማጣሪያ ወይም የአገልግሎት ዋስትና አይሰጥም።'
                      : 'Verification reflects platform review of submitted information by a LENNY administrator only; it provides no external registry lookup, background screening, or service guarantee.'}
                  </p>
                  <p>
                    {isAm
                      ? 'መገለጫዎን በይፋ ለደንበኞች ለማሳየት እና ግብዣዎችን ለመቀበል የአስተዳዳሪ ማረጋገጫ ፍቃድ ያስፈልጋል።'
                      : 'Public marketplace discovery and client invitations require administrator approval of your verification submission.'}
                  </p>
                </div>
              </Card>

              <Card padding="lg" elevated={false}>
                <h2 className={styles.sidebarHeading}>
                  {isAm ? 'ቀጥሎ ምን ይሆናል?' : 'After Approval'}
                </h2>
                <ul className={styles.sidebarList}>
                  <li>
                    <strong>{isAm ? 'ይፋዊ የገበያ መገኘት' : 'Marketplace Discovery'}:</strong>{' '}
                    {isAm
                      ? 'ከጸደቀ በኋላ ደንበኞች በአዲስ አበባ የአገልግሎት ክፍለ ከተማዎ ሊያገኙዎት ይችላሉ።'
                      : 'Eligible profiles appear in Addis Ababa search results for active categories.'}
                  </li>
                  <li>
                    <strong>{isAm ? 'ቀጥተኛ ግብዣዎች እና ክፍት ስራዎች' : 'Invitations & Open Jobs'}:</strong>{' '}
                    {isAm
                      ? 'የደንበኛ ግብዣዎችን መቀበል እና የETB ሀሳቦችን ማቅረብ ይችላሉ።'
                      : 'Respond to direct customer invitations and submit transparent ETB proposals on open jobs.'}
                  </li>
                </ul>
              </Card>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
