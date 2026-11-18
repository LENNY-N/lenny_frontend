import { Link } from 'react-router-dom';
import type { CustomerOnboardingStatusResponse, PreferredLanguage } from '@/api/types';
import { Badge, getButtonClassName } from '@/design-system/components';
import styles from './CustomerReadinessBanner.module.css';

export interface CustomerReadinessBannerProps {
  onboarding: CustomerOnboardingStatusResponse | null;
  language: PreferredLanguage;
}

/**
 * Displays customer onboarding & marketplace-eligibility readiness without blocking
 * server-authoritative request submission checks (`CUSTOMER_NOT_MARKETPLACE_ELIGIBLE`).
 */
export function CustomerReadinessBanner({ onboarding, language }: CustomerReadinessBannerProps) {
  if (!onboarding) return null;

  const isAm = language === 'AM';
  const needsSetup = !onboarding.setupComplete;
  const needsVerification =
    onboarding.setupComplete &&
    (!onboarding.marketplaceEligible || onboarding.verificationStatus !== 'APPROVED');

  if (!needsSetup && !needsVerification) {
    return null;
  }

  return (
    <section
      aria-label="Account readiness"
      className={`${styles.banner} ${needsSetup ? styles.warning : styles.info}`.trim()}
    >
      <div className={styles.body}>
        <div className={styles.badges}>
          <Badge tone={onboarding.setupComplete ? 'success' : 'warning'}>
            {onboarding.setupComplete
              ? isAm
                ? 'መገለጫ ተጠናቋል'
                : 'Setup Complete'
              : isAm
                ? 'ዝግጅት በሂደት ላይ'
                : 'Setup Incomplete'}
          </Badge>
          <Badge tone={onboarding.verificationStatus === 'REJECTED' ? 'danger' : 'info'}>
            {onboarding.verificationStatus === 'REJECTED'
              ? isAm
                ? 'ማረጋገጫ ተመልሷል'
                : 'Verification Rejected'
              : isAm
                ? 'ማረጋገጫ በመጠባበቅ ላይ'
                : 'Marketplace Eligibility: Pending'}
          </Badge>
        </div>

        {needsSetup ? (
          <>
            <h2 className={styles.title}>
              {isAm
                ? 'የደንበኛ መገለጫ ዝግጅት ያስፈልጋል'
                : 'Complete your profile setup for marketplace eligibility'}
            </h2>
            <p className={styles.description}>
              {isAm
                ? 'የመገለጫ ዝግጅትዎን እና የመገናኛ ማረጋገጫዎን ያጠናቅቁ። ከገበያ ሰነድ ግምገማ የተለየ ነው፤ ጥያቄዎ በአገልጋዩ የብቁነት ቁጥጥር ይረጋገጣል።'
                : 'Finish your full name, Addis Ababa district, and contact verification. Contact verification is separate from platform document review; submitting still verifies eligibility on the server.'}
            </p>
          </>
        ) : (
          <>
            <h2 className={styles.title}>
              {onboarding.verificationStatus === 'REJECTED'
                ? isAm
                  ? 'የማረጋገጫ ሰነድዎ እንደገና መቅረብ አለበት'
                  : 'Marketplace verification needs resubmission'
                : isAm
                  ? 'የገበያ ብቁነት ማረጋገጫ በመጠባበቅ ላይ ነው'
                  : 'Marketplace verification pending'}
            </h2>
            <p className={styles.description}>
              {isAm
                ? 'ማረጋገጫ ማለት የቀረቡትን ሰነዶች በመድረኩ መገምገም ብቻ ነው። የመገለጫ ዝግጅትዎ ቢጠናቀቅም ለገበያ ብቁነት የሰነድ ግምገማ ያስፈልጋል።'
                : 'Platform verification reflects review of submitted information only. Even with setup complete, marketplace requests require platform approval.'}
            </p>
          </>
        )}
      </div>

      <div className={styles.actions}>
        <Link
          to={needsSetup ? '/customer/onboarding/profile' : '/customer/onboarding/verification'}
          className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
        >
          {needsSetup
            ? isAm
              ? 'መገለጫ ያጠናቅቁ'
              : 'Complete Profile'
            : isAm
              ? 'ማረጋገጫን ይመልከቱ'
              : 'Review Verification'}
        </Link>
      </div>
    </section>
  );
}
