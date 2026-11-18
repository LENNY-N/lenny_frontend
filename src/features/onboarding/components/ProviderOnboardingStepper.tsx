import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card } from '@/design-system/components';
import styles from './ProviderOnboardingStepper.module.css';

export interface ProviderOnboardingStepperProps {
  activeStep: 1 | 2 | 3 | 4;
  role?: 'SERVICE_PROVIDER' | 'CUSTOMER';
  setupComplete: boolean;
  verificationStatus: string;
  marketplaceEligible: boolean;
  isAm: boolean;
  title: string;
  subtitle: string;
  headerAction?: ReactNode;
}

interface StepItem {
  number: 1 | 2 | 3 | 4;
  to: string;
  labelEn: string;
  labelAm: string;
}

const PROVIDER_STEPS: readonly StepItem[] = [
  {
    number: 1,
    to: '/provider/onboarding/profile',
    labelEn: '1. Professional Profile',
    labelAm: '1. የባለሙያ መገለጫ',
  },
  {
    number: 2,
    to: '/provider/onboarding/verification',
    labelEn: '2. Verification',
    labelAm: '2. ማረጋገጫ',
  },
  {
    number: 3,
    to: '/provider/onboarding/availability',
    labelEn: '3. Availability',
    labelAm: '3. የስራ ሰዓት',
  },
  {
    number: 4,
    to: '/onboarding/complete',
    labelEn: '4. Complete',
    labelAm: '4. ተጠናቋል',
  },
];

const CUSTOMER_STEPS: readonly StepItem[] = [
  {
    number: 1,
    to: '/customer/onboarding/profile',
    labelEn: '1. Profile & Contact',
    labelAm: '1. መገለጫ እና መገናኛ',
  },
  {
    number: 2,
    to: '/customer/onboarding/verification',
    labelEn: '2. Identity Review',
    labelAm: '2. የማንነት ግምገማ',
  },
  {
    number: 4,
    to: '/onboarding/complete',
    labelEn: '3. Setup Status',
    labelAm: '3. የዝግጅት ሁኔታ',
  },
];

function CheckIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M2.5 6.2L4.8 8.5L9.5 3.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Shared 4-step onboarding progression header across Provider Steps 1–4 (and Customer Step 4).
 */
export function ProviderOnboardingStepper({
  activeStep,
  role = 'SERVICE_PROVIDER',
  setupComplete,
  verificationStatus,
  marketplaceEligible,
  isAm,
  title,
  subtitle,
  headerAction,
}: ProviderOnboardingStepperProps) {
  const isCustomer = role === 'CUSTOMER';
  const steps = isCustomer ? CUSTOMER_STEPS : PROVIDER_STEPS;
  const totalSteps = isCustomer ? 3 : 4;
  const displayStepNumber = isCustomer && activeStep === 4 ? 3 : activeStep;
  const percent = activeStep === 4 ? 100 : activeStep * 25;
  const exitPath = isCustomer ? '/customer' : '/provider';

  return (
    <Card padding="lg" className={styles.stepperCard}>
      <div className={styles.topRow}>
        <div className={styles.stepCounterGroup}>
          <span className={styles.stepCounterText}>
            {isAm
              ? `ደረጃ ${displayStepNumber} ከ ${totalSteps}`
              : `Step ${displayStepNumber} of ${totalSteps}`}
          </span>
          {activeStep !== 4 ? (
            <>
              <Badge tone={setupComplete ? 'success' : 'warning'}>
                {setupComplete
                  ? isAm
                    ? 'መገለጫ: ተጠናቋል'
                    : 'Setup: Complete'
                  : isAm
                    ? 'መገለጫ: በሂደት ላይ'
                    : 'Setup: In Progress'}
              </Badge>
              <Badge
                tone={
                  marketplaceEligible
                    ? 'success'
                    : verificationStatus === 'REJECTED'
                      ? 'danger'
                      : 'info'
                }
              >
                {marketplaceEligible
                  ? isAm
                    ? 'የገበያ ብቁነት: ጸድቋል'
                    : 'Verification: Eligible'
                  : verificationStatus === 'REJECTED'
                    ? isAm
                      ? 'ማረጋገጫ: ተመልሷል'
                      : 'Verification: Rejected'
                    : isAm
                      ? 'ማረጋገጫ: በመጠባበቅ ላይ'
                      : 'Verification: Pending Review'}
              </Badge>
            </>
          ) : null}
        </div>

        <div className={styles.metaActions}>
          <span className={styles.completionPct}>
            {isAm ? `${percent}% ተጠናቋል` : `${percent}% Complete`}
          </span>
          <Link to={exitPath} className={styles.saveExitLink}>
            {isAm ? 'አስቀምጥ እና ውጣ' : 'Save & Exit'}
          </Link>
        </div>
      </div>

      <nav
        className={isCustomer ? styles.stepsGridCustomer : styles.stepsGrid}
        aria-label={isCustomer ? 'Customer onboarding steps' : 'Provider onboarding steps'}
      >
        {steps.map((step) => {
          const isCurrent = step.number === activeStep;
          const isDone =
            step.number < activeStep || (activeStep === 4 && setupComplete && step.number === 4);

          return (
            <Link
              key={step.to}
              to={step.to}
              aria-current={isCurrent ? 'step' : undefined}
              className={`${styles.stepLink} ${isCurrent ? styles.stepLinkCurrent : ''} ${
                isDone ? styles.stepLinkDone : ''
              }`.trim()}
            >
              <span
                className={`${styles.stepBar} ${isCurrent ? styles.stepBarActive : ''} ${
                  isDone ? styles.stepBarDone : ''
                }`.trim()}
              />
              <span className={styles.stepLabelRow}>
                <span className={styles.stepTitle}>
                  {isAm ? step.labelAm : step.labelEn}
                </span>
                {isDone ? (
                  <span className={styles.stepCheck}>
                    <CheckIcon />
                  </span>
                ) : isCurrent ? (
                  <span className={styles.stepActiveDot} aria-hidden="true" />
                ) : null}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className={styles.headingRow}>
        <div>
          <h1 className={styles.pageTitle}>{title}</h1>
          <p className={styles.pageSubtitle}>{subtitle}</p>
        </div>
        {headerAction ? <div className={styles.headingExtras}>{headerAction}</div> : null}
      </div>
    </Card>
  );
}
