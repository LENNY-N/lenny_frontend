import { Link } from 'react-router-dom';
import type { ProviderOnboardingStatusResponse } from '@/api/types';
import { Badge, Card, EmptyState, getButtonClassName } from '@/design-system/components';
import styles from '../ProviderWorkspace.module.css';

export interface ProviderReadinessBannerProps {
  onboarding: ProviderOnboardingStatusResponse;
  isAm: boolean;
}

/**
 * Renders onboarding vs. marketplace eligibility banner using strictly
 * `GET /api/v1/providers/me/onboarding`. Never equates `setupComplete` with `marketplaceEligible`.
 */
export function ProviderReadinessBanner({ onboarding, isAm }: ProviderReadinessBannerProps) {
  if (onboarding.setupComplete && onboarding.marketplaceEligible) {
    return null;
  }

  const isIncomplete = !onboarding.setupComplete;
  const isRejected = onboarding.verificationStatus === 'REJECTED';
  const bannerVariantClass = isIncomplete
    ? styles.readinessWarning
    : isRejected
      ? styles.readinessDanger
      : styles.readinessInfo;

  return (
    <section
      aria-label={isAm ? 'የገበያ ዝግጁነት' : 'Marketplace readiness'}
      className={`${styles.readinessBanner} ${bannerVariantClass}`.trim()}
    >
      <div className={styles.readinessBody}>
        <div className={styles.readinessBadges}>
          <Badge tone={onboarding.setupComplete ? 'success' : 'warning'}>
            {onboarding.setupComplete
              ? isAm
                ? 'ዝግጅት ተጠናቋል'
                : 'Setup Complete'
              : isAm
                ? 'ዝግጅት አልተጠናቀቀም'
                : 'Setup Incomplete'}
          </Badge>
          <Badge tone={isRejected ? 'danger' : 'info'}>
            {isAm
              ? `የገበያ ብቁነት: ${onboarding.verificationStatus}`
              : `Marketplace Eligibility: ${onboarding.verificationStatus}`}
          </Badge>
        </div>

        <h2 className={styles.readinessTitle}>
          {isIncomplete
            ? isAm
              ? 'የባለሙያ መገለጫ ዝግጅትዎን ያጠናቅቁ'
              : 'Complete your provider profile setup'
            : isRejected
              ? isAm
                ? 'የገበያ ማረጋገጫ ሰነድዎ ተመልሷል'
                : 'Marketplace verification needs resubmission'
              : isAm
                ? 'የገበያ ማረጋገጫ በመጠባበቅ ላይ ነው'
                : 'Marketplace verification pending platform review'}
        </h2>

        <p className={styles.readinessDesc}>
          {isIncomplete
            ? isAm
              ? 'ክፍት የስራ ማስታወቂያዎችን እና የደንበኛ ግብዣዎችን ከመቀበልዎ በፊት የግል መገለጫዎን፣ አገልግሎቶችዎን እና የመገናኛ ማረጋገጫዎን ያጠናቅቁ።'
              : 'Finish your profile, service categories, and contact verification. Profile completion is separate from platform verification review.'
            : isRejected
              ? isAm
                ? 'የተላከው ሰነድ ውድቅ ተደርጓል። የአስተዳዳሪ ማረጋገጫ እስኪጸድቅ ድረስ ለህዝብ ፍለጋ እና ለገበያ ስራዎች ብቁ አይደሉም። ማረጋገጫ የቀረቡ ሰነዶችን የመድረክ ግምገማ ብቻ ያመለክታል።'
                : 'Your profile is not yet eligible for public discovery or marketplace jobs until admin approval. Platform review evaluates submitted verification information only.'
              : isAm
                ? 'የመገለጫ ዝግጅትዎ ተጠናቋል፤ ሆኖም የአስተዳዳሪ ማረጋገጫ እስኪጸድቅ ድረስ ለህዝብ ፍለጋ እና ለገበያ ስራዎች ብቁ አይደሉም። ማረጋገጫ የቀረቡ ሰነዶችን የመድረክ ግምገማ ብቻ ያመለክታል።'
                : 'Your profile setup is complete, but you are not yet eligible for public discovery or marketplace jobs until admin approval. Verification reflects platform review of submitted information only.'}
        </p>
      </div>

      <div className={styles.readinessActions}>
        {isIncomplete ? (
          <Link
            to="/provider/onboarding/profile"
            className={getButtonClassName({ variant: 'primary', size: 'md' })}
          >
            {isAm ? 'የመገለጫ ዝግጅት ያጠናቅቁ' : 'Complete Profile Setup'}
          </Link>
        ) : isRejected ? (
          <Link
            to="/provider/onboarding/verification"
            className={getButtonClassName({ variant: 'primary', size: 'md' })}
          >
            {isAm ? 'ማረጋገጫ ዳግም ላክ' : 'Resubmit Verification'}
          </Link>
        ) : (
          <Link
            to="/onboarding/complete"
            className={getButtonClassName({ variant: 'primary', size: 'md' })}
          >
            {isAm ? 'የማረጋገጫ ሁኔታን ይመልከቱ' : 'View Verification Status'}
          </Link>
        )}
      </div>
    </section>
  );
}

/**
 * Full-page eligibility lock shown on `/provider/jobs` and `/provider/jobs/:requestId`
 * when `marketplaceEligible === false`.
 */
export function MarketplaceEligibilityLock({
  onboarding,
  isAm,
}: {
  onboarding: ProviderOnboardingStatusResponse;
  isAm: boolean;
}) {
  const isRejected = onboarding.verificationStatus === 'REJECTED';
  return (
    <Card padding="lg">
      <EmptyState
        title={isAm ? 'የገበያ ብቁነት ያስፈልጋል' : 'Marketplace Eligibility Required'}
        description={
          isAm
            ? 'ክፍት የስራ ማስታወቂያዎችን ለማየት እና የዋጋ ሀሳብ ለማቅረብ መገለጫዎ መጠናቀቅ እና የመድረክ ማረጋገጫ ማግኘት አለበት። ማረጋገጫ የቀረቡ ሰነዶችን የመድረክ ግምገማ ብቻ ያመለክታል።'
            : 'Access to open job postings requires an active account, complete setup, configured categories, and platform verification approval. Verification reflects platform review of submitted information only.'
        }
        action={
          <div className={styles.cardActions}>
            <Link
              to={!onboarding.setupComplete ? '/provider/onboarding/profile' : '/onboarding/complete'}
              className={getButtonClassName({ variant: 'primary', size: 'md' })}
            >
              {!onboarding.setupComplete
                ? isAm
                  ? 'መገለጫ ያጠናቅቁ'
                  : 'Complete Profile Setup'
                : isAm
                  ? 'የዝግጁነት ሁኔታን ይመልከቱ'
                  : 'View Onboarding Status'}
            </Link>
            {isRejected ? (
              <Link
                to="/provider/onboarding/verification"
                className={getButtonClassName({ variant: 'secondary', size: 'md' })}
              >
                {isAm ? 'ሰነድ ዳግም ላክ' : 'Resubmit Verification'}
              </Link>
            ) : null}
            <Link
              to="/provider"
              className={getButtonClassName({ variant: 'ghost', size: 'md' })}
            >
              {isAm ? 'ወደ መነሻ ተመለስ' : 'Back to Dashboard'}
            </Link>
          </div>
        }
      />
    </Card>
  );
}
