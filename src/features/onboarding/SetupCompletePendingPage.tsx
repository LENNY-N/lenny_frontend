import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  CustomerOnboardingStatusResponse,
  ProviderOnboardingStatusResponse,
  VerificationResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  Button,
  Card,
  getButtonClassName,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { ProviderOnboardingStepper } from './components/ProviderOnboardingStepper';
import { createProviderOnboardingService } from './providerOnboardingService';
import styles from './ProviderOnboarding.module.css';

function formatTimestamp(iso: string | null | undefined, isAm: boolean): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

/**
 * Step 4 of 4 — Setup Complete & Pending Verification (`/onboarding/complete`)
 * shared across `SERVICE_PROVIDER` and `CUSTOMER` roles, matching Figma `2130:8940`
 * while strictly separating `setupComplete` from `marketplaceEligible` and excluding all
 * escrow or unverified dispatch claims.
 */
export function SetupCompletePendingPage() {
  const { language } = useLanguage();
  const { session, httpClient } = useAuthSession();
  const isAm = language === 'AM';

  const service = useMemo(() => createProviderOnboardingService(httpClient), [httpClient]);
  const isProvider = Boolean(session.user?.roles.includes('SERVICE_PROVIDER'));
  const role: 'SERVICE_PROVIDER' | 'CUSTOMER' = isProvider ? 'SERVICE_PROVIDER' : 'CUSTOMER';

  const [onboarding, setOnboarding] = useState<
    ProviderOnboardingStatusResponse | CustomerOnboardingStatusResponse | null
  >(null);
  const [verification, setVerification] = useState<VerificationResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        if (isProvider) {
          const [onboardingRes, verificationRes] = await Promise.all([
            service.getProviderOnboardingStatus(signal),
            service.getProviderVerification(signal),
          ]);
          if (signal?.aborted) return;
          setOnboarding(onboardingRes);
          setVerification(verificationRes);
        } else {
          const [onboardingRes, verificationRes] = await Promise.all([
            service.getCustomerOnboardingStatus(signal),
            service.getCustomerVerification(signal),
          ]);
          if (signal?.aborted) return;
          setOnboarding(onboardingRes);
          setVerification(verificationRes);
        }
        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(err);
        setIsLoading(false);
      }
    },
    [isProvider, service],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const setupComplete = onboarding?.setupComplete ?? false;
  const setupStatus = onboarding?.setupStatus ?? 'NOT_STARTED';
  const verificationStatus = verification?.status ?? onboarding?.verificationStatus ?? 'PENDING';
  const marketplaceEligible = onboarding?.marketplaceEligible ?? false;
  const submittedAt = verification?.submittedAt ?? onboarding?.verificationSubmittedAt ?? null;
  const evidenceCount =
    verification?.submissions.reduce((sum, sub) => sum + sub.evidence.length, 0) ?? 0;

  const dashboardPath = isProvider ? '/provider' : '/customer';
  const verificationPath = isProvider
    ? '/provider/onboarding/verification'
    : '/customer/onboarding/verification';
  const profilePath = isProvider ? '/provider/onboarding/profile' : '/customer/onboarding/profile';

  const emailVerified = onboarding?.contactVerification.emailVerified ?? false;
  const phoneVerified = onboarding?.contactVerification.phoneVerified ?? false;

  const eligibilityTone = marketplaceEligible
    ? 'success'
    : verificationStatus === 'REJECTED'
      ? 'danger'
      : 'warning';

  const eligibilityLabel = marketplaceEligible
    ? isAm
      ? 'የገበያ ብቁነት: ጸድቋል'
      : 'Marketplace Eligibility: Approved'
    : verificationStatus === 'REJECTED'
      ? isAm
        ? 'የገበያ ብቁነት: ተመልሷል'
        : 'Marketplace Eligibility: Rejected'
      : isAm
        ? 'የገበያ ብቁነት: በግምገማ ላይ'
        : 'Marketplace Eligibility: Pending Review';

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper960}`}>
        <ProviderOnboardingStepper
          activeStep={4}
          role={role}
          setupComplete={setupComplete}
          verificationStatus={verificationStatus}
          marketplaceEligible={marketplaceEligible}
          isAm={isAm}
          title={
            setupComplete
              ? isAm
                ? 'የመገለጫ ዝግጅትዎ ተጠናቋል'
                : 'Your Profile Setup Is Complete'
              : isAm
                ? 'የመገለጫ ዝግጅት ሁኔታ'
                : 'Onboarding Status & Verification'
          }
          subtitle={
            isProvider
              ? isAm
                ? 'የባለሙያ መገለጫዎ ተቀምጧል። የገበያ ማረጋገጫዎ በLENNY አስተዳዳሪ ግምገማ ላይ ነው።'
                : 'Your professional profile details are saved. Administrative verification controls public marketplace discovery.'
              : isAm
                ? 'የመገለጫ መረጃዎ ተቀምጧል። የማረጋገጫ ሁኔታዎን ከታች ይመልከቱ።'
                : 'Your customer profile is saved. Review your setup and marketplace verification status below.'
          }
        />

        {isLoading ? (
          <Card padding="lg">
            <div
              className={styles.skeletonStack}
              role="status"
              aria-label="Loading completion summary"
            >
              <Skeleton width="55%" height="32px" radius="sm" />
              <div className={styles.skeletonGrid}>
                <Skeleton width="100%" height="110px" radius="lg" />
                <Skeleton width="100%" height="110px" radius="lg" />
              </div>
            </div>
          </Card>
        ) : loadError ? (
          <ProblemAlert
            error={loadError}
            fallbackTitle={
              isAm ? 'የዝግጅት ማጠቃለያን መጫን አልተቻለም' : 'Unable to load onboarding completion status'
            }
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadData()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        ) : (
          <div className={styles.sectionStack}>
            <Card padding="lg" className={styles.sectionStack}>
              <div className={styles.completionHero}>
                <div
                  className={`${styles.completionIconCircle} ${
                    !setupComplete || verificationStatus === 'REJECTED'
                      ? styles.completionIconCircleWarn
                      : ''
                  }`.trim()}
                  aria-hidden="true"
                >
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M5 12.5L9.5 17L19 7.5"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <div>
                  <h2 className={styles.completionHeading}>
                    {setupComplete
                      ? isAm
                        ? 'የመገለጫ ዝግጅትዎ ተጠናቋል'
                        : 'Profile Setup Complete'
                      : isAm
                        ? 'የመገለጫ ዝግጅት በሂደት ላይ'
                        : 'Profile Setup In Progress'}
                  </h2>
                  <p className={styles.completionSub}>
                    {isProvider
                      ? isAm
                        ? 'መገለጫዎን በማጠናቀቅዎ እናመሰግናለን። ከገበያው ጋር ከመገናኘትዎ በፊት አስተዳዳሪ የማረጋገጫ ሰነዶችዎን ይገመግማል።'
                        : 'Your onboarding details have been saved. Marketplace discovery and invitations depend on separate administrator verification review.'
                      : isAm
                        ? 'የመለያ ዝግጅትዎ ተቀምጧል። የገበያ ብቁነትዎ ከታች በግልጽ ተለይቶ ቀርቧል።'
                        : 'Your account setup details are saved. Review your setup state and verification review status below.'}
                  </p>
                </div>

                {/* Two Distinct Status Pills */}
                <div className={styles.dualStatusPills}>
                  <Badge tone={setupComplete ? 'success' : 'warning'}>
                    {setupComplete
                      ? isAm
                        ? 'የመገለጫ ዝግጅት: ተጠናቋል'
                        : 'Profile Setup: Complete'
                      : isAm
                        ? `የመገለጫ ዝግጅት: ${setupStatus}`
                        : 'Profile Setup: In Progress'}
                  </Badge>

                  <Badge tone={eligibilityTone}>{eligibilityLabel}</Badge>
                </div>
              </div>

              {/* Explicit Eligibility / Non-Discoverability Banner */}
              {verificationStatus === 'REJECTED' ? (
                <div className={`${styles.statusBanner} ${styles.statusDanger}`} role="alert">
                  <p className={styles.statusBannerTitle}>
                    {isAm ? 'ማረጋገጫ አልጸደቀም — ዳግም መላክ ያስፈልጋል' : 'Verification Rejected — Action Required'}
                  </p>
                  <p className={styles.statusBannerBody}>
                    {verification?.decisionReason ??
                      (isAm
                        ? 'እባክዎ የማረጋገጫ ሰነዶችዎን አስተካክለው እንደገና ይላኩ።'
                        : 'Please review the feedback and resubmit updated verification evidence.')}
                  </p>
                </div>
              ) : !marketplaceEligible ? (
                <div className={`${styles.statusBanner} ${styles.statusWarning}`} role="status">
                  <p className={styles.statusBannerTitle}>
                    {isAm
                      ? 'የአስተዳዳሪ ማረጋገጫ ግምገማ በመጠባበቅ ላይ'
                      : 'Awaiting Administrator Verification Review'}
                  </p>
                  <p className={styles.statusBannerBody}>
                    {isAm
                      ? 'የመገለጫ ዝግጅትዎን ማጠናቀቅ ብቻ መገለጫዎን ለደንበኞች በይፋ አያሳይም። ደንበኞች እርስዎን ማግኘት ወይም መጋበዝ ከመቻላቸው በፊት አስተዳዳሪ የማረጋገጫ ሰነዶችዎን መገምገም እና ማጽደቅ አለበት።'
                      : 'Completing your profile setup does not make your profile publicly discoverable yet. An administrator must review and approve your verification submission before customers can discover or invite you.'}
                  </p>
                </div>
              ) : (
                <div className={`${styles.statusBanner} ${styles.statusSuccess}`} role="status">
                  <p className={styles.statusBannerTitle}>
                    {isAm ? 'ለገበያ ተሳትፎ ብቁ ሆነዋል' : 'Marketplace Eligible'}
                  </p>
                  <p className={styles.statusBannerBody}>
                    {isProvider
                      ? isAm
                        ? 'መገለጫዎ ተገምግሞ ጸድቋል። በአዲስ አበባ ውስጥ ያሉ ደንበኞች እርስዎን ማግኘት እና መጋበዝ ይችላሉ።'
                        : 'Your verification is complete and your profile is eligible for customer discovery across Addis Ababa.'
                      : isAm
                        ? 'የደንበኛ መለያዎ ለገበያ ጥያቄዎች ዝግጁ ነው።'
                        : 'Your customer account is eligible to publish job postings and send direct invitations.'}
                  </p>
                </div>
              )}

              {/* 3-Column Setup Summary Grid */}
              <div className={styles.summaryGrid3}>
                <div className={styles.summaryBox}>
                  <span className={styles.summaryBoxEyebrow}>
                    {isAm ? 'መገለጫ' : 'Setup Checklist'}
                  </span>
                  <span className={styles.summaryBoxTitle}>
                    {setupComplete
                      ? isAm
                        ? 'ሙሉ መረጃ ተቀምጧል'
                        : 'Requirements Complete'
                      : isAm
                        ? 'ተጨማሪ መረጃ ያስፈልጋል'
                        : 'Action Remaining'}
                  </span>
                  <span className={styles.summaryBoxMeta}>
                    {isAm
                      ? `ሙሉ ስም: ${onboarding?.requirements.fullNameProvided ? 'አለ' : 'ጎድሏል'}`
                      : `Full name: ${onboarding?.requirements.fullNameProvided ? 'Provided' : 'Missing'}`}
                    {' · '}
                    {isProvider
                      ? isAm
                        ? `የሙያ መገለጫ: ${(onboarding as ProviderOnboardingStatusResponse | null)?.requirements.professionalProfileProvided ? 'አለ' : 'ጎድሏል'}`
                        : `Professional profile: ${(onboarding as ProviderOnboardingStatusResponse | null)?.requirements.professionalProfileProvided ? 'Saved' : 'Missing'}`
                      : isAm
                        ? 'ክፍለ ከተማ እና ቋንቋ ተመርጧል'
                        : 'District & language configured'}
                  </span>
                </div>

                <div className={styles.summaryBox}>
                  <span className={styles.summaryBoxEyebrow}>
                    {isAm ? 'የማረጋገጫ ሰነዶች' : 'Verification Evidence'}
                  </span>
                  <span className={styles.summaryBoxTitle}>
                    {evidenceCount > 0
                      ? isAm
                        ? `${evidenceCount} ሰነዶች ቀርበዋል`
                        : `${evidenceCount} File${evidenceCount === 1 ? '' : 's'} Submitted`
                      : isAm
                        ? 'ምንም ሰነድ አልቀረበም'
                        : 'Not Yet Submitted'}
                  </span>
                  <span className={styles.summaryBoxMeta}>
                    {submittedAt
                      ? isAm
                        ? `የቀረበበት ጊዜ: ${formatTimestamp(submittedAt, isAm)}`
                        : `Submitted: ${formatTimestamp(submittedAt, isAm)}`
                      : isAm
                        ? 'ለመድረክ ግምገማ ሰነዶችን ያቅርቡ።'
                        : 'Upload supporting documents for platform administrator review.'}
                  </span>
                </div>

                <div className={styles.summaryBox}>
                  <span className={styles.summaryBoxEyebrow}>
                    {isAm ? 'መገናኛ እና ብቁነት' : 'Contact & Eligibility'}
                  </span>
                  <span className={styles.summaryBoxTitle}>
                    {emailVerified || phoneVerified
                      ? isAm
                        ? 'መገናኛ ተረጋግጧል'
                        : 'Contact Verified'
                      : isAm
                        ? 'መገናኛ አልተረጋገጠም'
                        : 'Contact Unverified'}
                  </span>
                  <span className={styles.summaryBoxMeta}>
                    {isAm ? 'ኢሜይል' : 'Email'}: {emailVerified ? (isAm ? 'ተረጋግጧል' : 'Verified') : (isAm ? 'አልተረጋገጠም' : 'Unverified')}
                    {' · '}
                    {isAm ? 'ስልክ' : 'Phone'}: {phoneVerified ? (isAm ? 'ተረጋግጧል' : 'Verified') : (isAm ? 'አልተረጋገጠም' : 'Unverified')}
                  </span>
                </div>
              </div>

              <div className={styles.centerCtaRow}>
                <Link
                  to={dashboardPath}
                  className={getButtonClassName({ variant: 'primary', size: 'md' })}
                >
                  {isAm ? 'ወደ ዳሽቦርድ ሂድ →' : 'Go to Dashboard →'}
                </Link>

                <Link
                  to={verificationPath}
                  className={getButtonClassName({
                    variant: verificationStatus === 'REJECTED' ? 'danger' : 'secondary',
                    size: 'md',
                  })}
                >
                  {verificationStatus === 'REJECTED'
                    ? isAm
                      ? 'ማረጋገጫን እንደገና ላክ'
                      : 'Resubmit Verification'
                    : isAm
                      ? 'የማረጋገጫ ማቅረቢያን ይገምግሙ'
                      : 'Review Verification Submission'}
                </Link>

                {!setupComplete ? (
                  <Link
                    to={profilePath}
                    className={getButtonClassName({ variant: 'ghost', size: 'md' })}
                  >
                    {isAm ? 'መገለጫን ያጠናቅቁ' : 'Finish Profile Setup'}
                  </Link>
                ) : null}
              </div>
            </Card>

            {/* What Happens Next — Strictly Non-Escrow Marketplace Guide */}
            <Card padding="lg">
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>
                    {isAm ? 'ቀጥሎ እንዴት ይሰራል?' : 'What Happens Next on LENNY'}
                  </h2>
                  <p className={styles.sectionSubtitle}>
                    {isAm
                      ? 'የአዲስ አበባ የአገልግሎት ገበያ ሂደት በሁለት ግልጽ ደረጃዎች ይሰራል።'
                      : 'How work moves from verified discovery to confirmed appointments in Addis Ababa.'}
                  </p>
                </div>
              </div>

              <div className={styles.twoCardInfoGrid}>
                <Card padding="md" elevated={false}>
                  <h3 className={styles.sidebarHeading}>
                    {isAm ? '1. ቀጥተኛ የደንበኛ ግብዣዎች' : '1. Direct Invitations'}
                  </h3>
                  <p className={styles.infoText}>
                    {isProvider
                      ? isAm
                        ? 'የማረጋገጫ ግምገማዎ ሲጠናቀቅ ደንበኞች በአካባቢዎ ፈልገው ቀጥተኛ ግብዣ ሊልኩልዎ ይችላሉ (ያለ ምንም የማስታወቂያ ክፍያ)። ግብዣውን ከተቀበሉ በኋላ ግልጽ የETB ሀሳብ ያቀርባሉ።'
                        : 'Once your account is eligible, customers can invite you directly with zero posting fee. Accepting marks your interest so you can send a separate ETB proposal.'
                      : isAm
                        ? 'የተመረጡ ባለሙያዎችን ያለ ምንም የማስታወቂያ ክፍያ በቀጥታ ይጋብዙ እና ከተቀበሉ በኋላ የቀረቡ ሀሳቦችን ይገምግሙ።'
                        : 'Invite eligible service professionals directly with zero posting fee, then review their transparent ETB proposals before confirming a booking.'}
                  </p>
                </Card>

                <Card padding="md" elevated={false}>
                  <h3 className={styles.sidebarHeading}>
                    {isAm ? '2. ክፍት የስራ ማስታወቂያዎች እና ሀሳቦች' : '2. Open Job Postings & Proposals'}
                  </h3>
                  <p className={styles.infoText}>
                    {isProvider
                      ? isAm
                        ? 'ከተመዘገቡባቸው ንቁ ዘርፎች ጋር የሚዛመዱ ክፍት ስራዎችን ይመልከቱ፣ የETB ዋጋ እና የጊዜ ሰሌዳ ሀሳብዎን ያቅርቡ፣ እና ደንበኛው ቀጠሮውን ሲያረጋግጥ ይጀምሩ።'
                        : 'Browse open job postings matching your active categories and area, submit transparent ETB proposals with your expected timeline, and confirm appointments cleanly.'
                      : isAm
                        ? 'የስራ ጥያቄዎን ያትሙ፣ ከብቁ ባለሙያዎች የሚቀርቡ የETB ሀሳቦችን ያወዳድሩ፣ እና የሚመርጡትን ሰዓት በማረጋገጥ ቀጠሮ ያስይዙ።'
                        : 'Publish open job postings across Addis Ababa, compare transparent ETB proposals from eligible providers, and confirm your preferred schedule.'}
                  </p>
                </Card>
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
