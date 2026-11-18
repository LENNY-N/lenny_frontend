import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { formatEtb, parseEtbToSantim, santimToEtbNumber } from '@/api/money';
import type { ProposalResponse } from '@/api/types';
import {
  Badge,
  Button,
  Card,
  Input,
  ProblemAlert,
  getButtonClassName,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { getProviderStatusTone } from '../providerFormatters';
import { saveTrackedProposal } from '../providerProposalStore';
import type { ProviderWorkspaceService } from '../providerWorkspaceService';
import styles from '../ProviderWorkspace.module.css';

export interface ProposalSubmissionFormProps {
  requestId: string;
  existingProposal: ProposalResponse | null;
  service: ProviderWorkspaceService;
  isAm: boolean;
  disabled?: boolean;
  onProposalUpdated?: (proposal: ProposalResponse) => void;
}

interface ProposalFieldErrors {
  proposedPrice?: string;
  expectedTimeline?: string;
  providerMessage?: string;
  conditions?: string;
}

/**
 * Shared formal Proposal submission and pending-proposal withdrawal card used on
 * `/provider/jobs/:requestId` and unlocked on `/provider/invitations/:invitationId`
 * after invitation acceptance.
 */
export function ProposalSubmissionForm({
  requestId,
  existingProposal,
  service,
  isAm,
  disabled = false,
  onProposalUpdated,
}: ProposalSubmissionFormProps) {
  const { session } = useAuthSession();
  const accountId = session.user?.id;

  const [proposedPriceRaw, setProposedPriceRaw] = useState('');
  const [expectedTimeline, setExpectedTimeline] = useState('');
  const [providerMessage, setProviderMessage] = useState('');
  const [conditions, setConditions] = useState('');

  const [fieldErrors, setFieldErrors] = useState<ProposalFieldErrors>({});
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [confirmingWithdraw, setConfirmingWithdraw] = useState(false);
  const [withdrawError, setWithdrawError] = useState<unknown>(null);
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  const timelineId = useId();
  const messageId = useId();
  const conditionsId = useId();

  const validate = (): number | null => {
    const errors: ProposalFieldErrors = {};
    const santim = parseEtbToSantim(proposedPriceRaw);
    if (santim === null || santim <= 0) {
      errors.proposedPrice = isAm
        ? 'የዋጋ ሀሳብ ከ0 በላይ ትክክለኛ ETB መጠን መሆን አለበት።'
        : 'Proposed price must be greater than 0 ETB.';
    }

    const trimmedTimeline = expectedTimeline.trim();
    if (trimmedTimeline.length < 2 || trimmedTimeline.length > 500) {
      errors.expectedTimeline = isAm
        ? 'የሚጠበቀው ጊዜ ከ2 እስከ 500 ቁምፊዎች መሆን አለበት።'
        : 'Expected timeline must be between 2 and 500 characters.';
    }

    const trimmedMsg = providerMessage.trim();
    if (trimmedMsg.length < 10 || trimmedMsg.length > 4000) {
      errors.providerMessage = isAm
        ? 'የሀሳብ መልዕክት ቢያንስ 10 ቁምፊዎች (ከፍተኛው 4,000) መሆን አለበት።'
        : 'Proposal message must be at least 10 characters (max 4,000).';
    }

    if (conditions.trim().length > 2000) {
      errors.conditions = isAm
        ? 'ተጨማሪ ሁኔታዎች ከ2,000 ቁምፊዎች መብለጥ የለባቸውም።'
        : 'Conditions must not exceed 2,000 characters.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || santim === null) {
      return null;
    }
    return santimToEtbNumber(santim);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (disabled || isSubmitting) return;
    setSubmitError(null);

    const parsedPrice = validate();
    if (parsedPrice === null) return;

    setIsSubmitting(true);
    try {
      const created = await service.submitProposal(requestId, {
        proposedPrice: parsedPrice,
        expectedTimeline: expectedTimeline.trim(),
        providerMessage: providerMessage.trim(),
        conditions: conditions.trim() || null,
      });
      saveTrackedProposal(accountId, created);
      onProposalUpdated?.(created);
    } catch (err) {
      setSubmitError(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWithdraw = async () => {
    if (!existingProposal || isWithdrawing) return;
    setWithdrawError(null);
    setIsWithdrawing(true);
    try {
      const updated = await service.withdrawProposal(existingProposal.id);
      saveTrackedProposal(accountId, updated);
      setConfirmingWithdraw(false);
      onProposalUpdated?.(updated);
    } catch (err) {
      setWithdrawError(err);
    } finally {
      setIsWithdrawing(false);
    }
  };

  if (existingProposal) {
    return (
      <Card padding="lg">
        <div className={styles.formStack}>
          <div className={styles.cardTopRow}>
            <h2 className={styles.cardTitle}>
              {isAm ? 'የቀረበ የዋጋ ሀሳብ' : 'Proposal Submitted'}
            </h2>
            <Badge tone={getProviderStatusTone(existingProposal.status)}>
              {existingProposal.status}
            </Badge>
          </div>

          <div className={styles.infoWell}>
            <span className={styles.wellLabel}>{isAm ? 'የቀረበ ዋጋ' : 'Proposed Rate'}</span>
            <span className={styles.wellPrice}>{formatEtb(existingProposal.proposedPrice)}</span>
            <span className={styles.wellHint}>{existingProposal.expectedTimeline}</span>
          </div>

          <p className={styles.cardBodyText}>{existingProposal.providerMessage}</p>
          {existingProposal.conditions ? (
            <p className={styles.fieldHint}>
              {isAm ? 'ሁኔታዎች: ' : 'Conditions: '}
              {existingProposal.conditions}
            </p>
          ) : null}

          {withdrawError ? <ProblemAlert error={withdrawError} /> : null}

          {existingProposal.status === 'PENDING' ? (
            confirmingWithdraw ? (
              <div className={styles.withdrawConfirmBox} role="region" aria-label="Withdraw confirmation">
                <p className={styles.withdrawConfirmText}>
                  {isAm
                    ? 'ይህንን ሀሳብ መሰረዝ አይመለስም፤ ከተሰረዘ በኋላ እንደገና ማቅረብ አይቻልም።'
                    : 'Withdrawing this pending proposal is final. Resubmission after withdrawal is not available.'}
                </p>
                <div className={styles.cardActions}>
                  <Button
                    size="sm"
                    variant="danger"
                    isLoading={isWithdrawing}
                    onClick={() => void handleWithdraw()}
                  >
                    {isAm ? 'መሰረዝን አረጋግጥ' : 'Confirm Withdraw'}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={isWithdrawing}
                    onClick={() => setConfirmingWithdraw(false)}
                  >
                    {isAm ? 'ተመለስ' : 'Keep Proposal'}
                  </Button>
                </div>
              </div>
            ) : (
              <div className={styles.cardActions}>
                <Link
                  to="/provider/proposals"
                  className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                >
                  {isAm ? 'በሀሳቦቼ ውስጥ ይመልከቱ' : 'View in My Proposals'}
                </Link>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirmingWithdraw(true)}
                >
                  {isAm ? 'ሀሳብ ሰርዝ' : 'Withdraw Proposal'}
                </Button>
              </div>
            )
          ) : (
            <Link
              to="/provider/proposals"
              className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
            >
              {isAm ? 'ወደ የእኔ ሀሳቦች ይሂዱ' : 'View in My Proposals'}
            </Link>
          )}
        </div>
      </Card>
    );
  }

  return (
    <Card padding="lg">
      <form onSubmit={(e) => void handleSubmit(e)} className={styles.formStack} noValidate>
        <div>
          <h2 className={styles.cardTitle}>
            {isAm ? 'መደበኛ የዋጋ ሀሳብ ያቅርቡ' : 'Submit Formal Proposal'}
          </h2>
          <p className={styles.sectionSubtext}>
            {isAm
              ? 'ደንበኛው ሀሳብዎን እስኪቀበል ድረስ ቀጠሮ አይያዝም።'
              : 'Submitting a proposal quotes your terms; a booking is confirmed only if the customer accepts.'}
          </p>
        </div>

        {submitError ? <ProblemAlert error={submitError} /> : null}

        <Input
          label={isAm ? 'የሚጠይቁት ዋጋ (ETB)' : 'Proposed Price (ETB)'}
          type="text"
          inputMode="decimal"
          placeholder="1400.00"
          value={proposedPriceRaw}
          onChange={(e) => {
            setProposedPriceRaw(e.target.value);
            if (fieldErrors.proposedPrice) {
              setFieldErrors((prev) => ({ ...prev, proposedPrice: undefined }));
            }
          }}
          error={fieldErrors.proposedPrice}
          disabled={disabled || isSubmitting}
          required
        />

        <div className={styles.fieldGroup}>
          <label htmlFor={timelineId} className={styles.fieldLabel}>
            {isAm ? 'የሚፈጀው ጊዜ (Expected Timeline)' : 'Expected Timeline'}
          </label>
          <input
            id={timelineId}
            type="text"
            className={styles.searchControl}
            placeholder={isAm ? 'ምሳሌ: ነገ ጠዋት (3 ሰዓታት)' : 'e.g. 3 hours tomorrow morning'}
            value={expectedTimeline}
            onChange={(e) => {
              setExpectedTimeline(e.target.value);
              if (fieldErrors.expectedTimeline) {
                setFieldErrors((prev) => ({ ...prev, expectedTimeline: undefined }));
              }
            }}
            disabled={disabled || isSubmitting}
            maxLength={500}
            required
          />
          {fieldErrors.expectedTimeline ? (
            <span className={styles.fieldError} role="alert">
              {fieldErrors.expectedTimeline}
            </span>
          ) : null}
        </div>

        <div className={styles.fieldGroup}>
          <div className={styles.fieldLabelRow}>
            <label htmlFor={messageId} className={styles.fieldLabel}>
              {isAm ? 'የሀሳብ መልዕክት' : 'Proposal Message'}
            </label>
            <span className={`${styles.fieldHint} lenny-tabular-nums`}>
              {providerMessage.trim().length}/4000
            </span>
          </div>
          <textarea
            id={messageId}
            className={styles.textareaControl}
            placeholder={
              isAm
                ? 'ስራውን እንዴት እንደሚሰሩ እና ምን እንደሚያካትት ይግለጹ...'
                : 'Describe your repair plan, included inspection, and material details...'
            }
            value={providerMessage}
            onChange={(e) => {
              setProviderMessage(e.target.value);
              if (fieldErrors.providerMessage) {
                setFieldErrors((prev) => ({ ...prev, providerMessage: undefined }));
              }
            }}
            disabled={disabled || isSubmitting}
            maxLength={4000}
            required
          />
          {fieldErrors.providerMessage ? (
            <span className={styles.fieldError} role="alert">
              {fieldErrors.providerMessage}
            </span>
          ) : null}
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor={conditionsId} className={styles.fieldLabel}>
            {isAm ? 'ተጨማሪ ሁኔታዎች (አማራጭ)' : 'Conditions (Optional)'}
          </label>
          <textarea
            id={conditionsId}
            className={styles.textareaControl}
            placeholder={
              isAm
                ? 'ለምሳሌ: የመለዋወጫ እቃዎች በደንበኛው ይቀርባሉ...'
                : 'e.g. Replacement pipes beyond standard fittings billed separately on site.'
            }
            value={conditions}
            onChange={(e) => {
              setConditions(e.target.value);
              if (fieldErrors.conditions) {
                setFieldErrors((prev) => ({ ...prev, conditions: undefined }));
              }
            }}
            disabled={disabled || isSubmitting}
            maxLength={2000}
          />
          {fieldErrors.conditions ? (
            <span className={styles.fieldError} role="alert">
              {fieldErrors.conditions}
            </span>
          ) : null}
        </div>

        <Button type="submit" variant="primary" size="md" fullWidth isLoading={isSubmitting} disabled={disabled}>
          {isAm ? 'የዋጋ ሀሳብ አቅርብ' : 'Submit Proposal'}
        </Button>
      </form>
    </Card>
  );
}
