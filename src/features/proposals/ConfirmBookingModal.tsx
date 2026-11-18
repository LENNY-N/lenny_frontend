import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { formatEtb } from '@/api/money';
import type {
  CustomerProposalResponse,
  CustomerServiceRequestResponse,
  PreferredLanguage,
} from '@/api/types';
import { Button, ProblemAlert } from '@/design-system/components';
import { getProviderShortCode } from '@/features/marketplace/utils';
import { buildAddisScheduledWindow } from '@/features/requests/formValidation';
import type { CustomerProposalsService } from './customerProposalsService';
import styles from './CustomerJobsProposals.module.css';

export interface ConfirmBookingModalProps {
  proposalItem: CustomerProposalResponse;
  request: CustomerServiceRequestResponse;
  service: CustomerProposalsService;
  language: PreferredLanguage;
  onClose: () => void;
  onConfirmed: (bookingId: string) => void;
}

/**
 * Scheduling confirmation modal for accepting a PENDING proposal.
 * Sends strictly `{ scheduledStart, scheduledEnd }` with Addis Ababa (`+03:00`) offset,
 * enforces a synchronous double-submit lock, and renders backend conflicts inline via `ProblemAlert`.
 */
export function ConfirmBookingModal({
  proposalItem,
  request,
  service,
  language,
  onClose,
  onConfirmed,
}: ConfirmBookingModalProps) {
  const isAm = language === 'AM';
  const titleId = useId();
  const dateId = useId();
  const startId = useId();
  const endId = useId();

  const [serviceDate, setServiceDate] = useState(request.preferredDate || '2026-11-28');
  const [startTime, setStartTime] = useState(
    request.preferredStartTime ? request.preferredStartTime.slice(0, 5) : '09:00',
  );
  const [endTime, setEndTime] = useState(
    request.preferredEndTime ? request.preferredEndTime.slice(0, 5) : '12:00',
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<unknown>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Synchronous ref guard prevents duplicate POSTs on rapid double-click before React re-renders.
  const inFlightRef = useRef(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !inFlightRef.current) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlightRef.current || isSubmitting) {
      return;
    }

    setValidationError(null);
    setApiError(null);

    if (!serviceDate.trim()) {
      setValidationError(isAm ? 'የአገልግሎት ቀን ያስፈልጋል።' : 'Select a service date.');
      return;
    }
    if (!startTime.trim() || !endTime.trim()) {
      setValidationError(
        isAm ? 'የመጀመሪያ እና የመጨረሻ ሰዓት ያስገቡ።' : 'Enter both start time and end time.',
      );
      return;
    }
    if (startTime >= endTime) {
      setValidationError(
        isAm ? 'የመጀመሪያ ሰዓት ከመጨረሻ ሰዓት በፊት መሆን አለበት።' : 'Start time must be earlier than end time.',
      );
      return;
    }

    inFlightRef.current = true;
    setIsSubmitting(true);

    try {
      const { scheduledStart, scheduledEnd } = buildAddisScheduledWindow(
        serviceDate.trim(),
        startTime.trim(),
        endTime.trim(),
      );
      const booking = await service.acceptProposal(
        proposalItem.proposal.id,
        scheduledStart,
        scheduledEnd,
      );
      onConfirmed(booking.id);
    } catch (err) {
      setApiError(err);
      inFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  const shortCode = getProviderShortCode(proposalItem.provider.providerId);

  return (
    <div
      className={styles.modalBackdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget && !inFlightRef.current) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.modalPanel}
      >
        <div className={styles.modalHeader}>
          <div>
            <h2 id={titleId} className={styles.modalTitle}>
              {isAm ? 'ቀጠሮውን ያረጋግጡ' : 'Confirm Booking Schedule'}
            </h2>
            <p className={styles.modalSub}>
              {isAm
                ? `ባለሙያ ${shortCode} · የተስማሙበት ዋጋ ${formatEtb(proposalItem.proposal.proposedPrice)}`
                : `Provider ${shortCode} · Proposed Price ${formatEtb(proposalItem.proposal.proposedPrice)}`}
            </p>
          </div>
          <button
            type="button"
            className={styles.closeIconBtn}
            aria-label={isAm ? 'ዝጋ' : 'Close dialog'}
            disabled={isSubmitting}
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <p className={styles.privacyHint}>
          {isAm
            ? 'ሁሉም ሰዓቶች በአዲስ አበባ ሰዓት አቆጣጠር (UTC+03:00) ይላካሉ። ቀጠሮው ሲረጋገጥ ትክክለኛ አድራሻዎ ለተመረጠው ባለሙያ ይታያል።'
            : 'Times use Addis Ababa local time (UTC+03:00). Confirming creates a CONFIRMED booking and reveals your exact location to this selected provider only.'}
        </p>

        {apiError ? (
          <ProblemAlert
            error={apiError}
            fallbackTitle={
              isAm ? 'ቀጠሮውን ማረጋገጥ አልተቻለም' : 'Unable to confirm booking for this schedule'
            }
          />
        ) : null}

        <form className={styles.modalFields} onSubmit={(e) => void handleSubmit(e)} noValidate>
          <div className={styles.field}>
            <label htmlFor={dateId} className={styles.label}>
              {isAm ? 'የአገልግሎት ቀን *' : 'Service Date *'}
            </label>
            <input
              id={dateId}
              type="date"
              className={styles.input}
              value={serviceDate}
              disabled={isSubmitting}
              onChange={(e) => {
                setServiceDate(e.target.value);
                setValidationError(null);
              }}
            />
          </div>

          <div className={styles.timePairGrid}>
            <div className={styles.field}>
              <label htmlFor={startId} className={styles.label}>
                {isAm ? 'መጀመሪያ ሰዓት (EAT) *' : 'Start Time (EAT) *'}
              </label>
              <input
                id={startId}
                type="time"
                className={styles.input}
                value={startTime}
                disabled={isSubmitting}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setValidationError(null);
                }}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor={endId} className={styles.label}>
                {isAm ? 'መጨረሻ ሰዓት (EAT) *' : 'End Time (EAT) *'}
              </label>
              <input
                id={endId}
                type="time"
                className={styles.input}
                value={endTime}
                disabled={isSubmitting}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  setValidationError(null);
                }}
              />
            </div>
          </div>

          {validationError ? (
            <p className={styles.fieldError} role="alert">
              {validationError}
            </p>
          ) : null}

          <div className={styles.modalActions}>
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={isSubmitting}
              onClick={onClose}
            >
              {isAm ? 'ተመለስ' : 'Cancel'}
            </Button>
            <Button type="submit" variant="primary" size="md" isLoading={isSubmitting}>
              {isAm ? 'ቀጠሮ አረጋግጥ' : 'Confirm Booking'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
