import { useId, useState } from 'react';
import type {
  CategoryResponse,
  CategorySuggestionResponse,
  PreferredLanguage,
} from '@/api/types';
import { Badge, Button, ProblemAlert } from '@/design-system/components';
import { getLocalizedCategoryName } from '@/features/marketplace/utils';
import type { CustomerRequestsService } from '../customerRequestsService';
import { formatCategoryPath } from '../formValidation';
import styles from './AdvisoryCategoryPanel.module.css';

export interface AdvisoryCategoryPanelProps {
  service: CustomerRequestsService;
  categories: CategoryResponse[];
  language: PreferredLanguage;
  /** Controlled text when inline, or standalone detector prompt on Post a Job. */
  promptValue: string;
  onPromptChange?: (value: string) => void;
  showPromptInput?: boolean;
  onAcceptSuggestion: (categoryId: string, suggestionText: string) => void;
  onRejectSuggestion?: () => void;
}

/**
 * Advisory AI category detector (`POST /api/v1/customers/me/category-suggestions`).
 * Enforces the `>=10` char minimum before requesting, marks output strictly advisory
 * (`advisory: true`), and degrades cleanly to manual category selection on error.
 */
export function AdvisoryCategoryPanel({
  service,
  categories,
  language,
  promptValue,
  onPromptChange,
  showPromptInput = true,
  onAcceptSuggestion,
  onRejectSuggestion,
}: AdvisoryCategoryPanelProps) {
  const inputId = useId();
  const isAm = language === 'AM';
  const [isLoading, setIsLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<unknown>(null);
  const [suggestion, setSuggestion] = useState<CategorySuggestionResponse | null>(null);
  const [appliedCategoryId, setAppliedCategoryId] = useState<string | null>(null);

  const trimmedLength = promptValue.trim().length;

  const handleSuggest = async () => {
    setLocalError(null);
    setApiError(null);

    if (trimmedLength < 10) {
      setLocalError(
        isAm
          ? 'የምድብ ጥቆማ ለማግኘት ቢያንስ 10 ፊደላት ያስገቡ።'
          : 'Enter at least 10 characters to request an advisory category suggestion.',
      );
      return;
    }

    setIsLoading(true);
    try {
      const response = await service.suggestCategory(promptValue.trim());
      setSuggestion(response);
      setAppliedCategoryId(null);
    } catch (err) {
      setApiError(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAccept = () => {
    if (!suggestion) return;
    setAppliedCategoryId(suggestion.suggestedCategoryId);
    onAcceptSuggestion(suggestion.suggestedCategoryId, promptValue.trim());
  };

  const handleManualOverride = () => {
    setAppliedCategoryId(null);
    setSuggestion(null);
    onRejectSuggestion?.();
  };

  const suggestedDisplayName = suggestion
    ? isAm && suggestion.name.am
      ? suggestion.name.am
      : suggestion.name.en
    : '';
  const secondaryName = suggestion
    ? isAm
      ? suggestion.name.en
      : suggestion.name.am
    : '';
  const resolvedPath =
    suggestion && categories.length > 0
      ? formatCategoryPath(categories, suggestion.suggestedCategoryId, language)
      : suggestedDisplayName;

  const confidencePercent =
    suggestion?.confidence !== null && suggestion?.confidence !== undefined
      ? Math.round(suggestion.confidence <= 1 ? suggestion.confidence * 100 : suggestion.confidence)
      : null;

  return (
    <div className={styles.detectorBox}>
      <div className={styles.detectorHeader}>
        <label htmlFor={showPromptInput ? inputId : undefined} className={styles.detectorLabel}>
          {showPromptInput
            ? isAm
              ? 'ለምድብ ጥቆማ ችግርዎን ይግለጹ (Describe your problem for category suggestion)'
              : 'Describe your problem for category suggestion'
            : isAm
              ? 'አማራጭ የAI ምድብ ጥቆማ'
              : 'Optional AI Category Assistant'}
        </label>
        <span className={styles.detectorMeta}>
          {isAm ? 'EN / አማርኛ ይደግፋል' : 'Bilingual context supported'}
        </span>
      </div>

      {showPromptInput ? (
        <textarea
          id={inputId}
          className={styles.textarea}
          value={promptValue}
          onChange={(e) => {
            setLocalError(null);
            onPromptChange?.(e.target.value);
          }}
          placeholder={
            isAm
              ? 'ለምሳሌ፡ በኩሽና ማጠቢያ ስር ያለው ቧንቧ ውሃ እያፈሰሰ ነው...'
              : 'e.g. Water is leaking from the pipe under my kitchen sink and pooling in the cabinet.'
          }
          rows={3}
        />
      ) : null}

      <div className={styles.actionRow}>
        <span className={`${styles.charHint} lenny-tabular-nums`}>
          {trimmedLength < 10
            ? isAm
              ? `ቢያንስ 10 ፊደላት ያስፈልጋሉ (${trimmedLength}/10)`
              : `Minimum 10 characters required (${trimmedLength}/10)`
            : isAm
              ? 'ለጥቆማ ዝግጁ ነው — ዋናው ምርጫዎ የእርስዎ ነው።'
              : 'Ready to check — your manual category choice remains authoritative.'}
        </span>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          isLoading={isLoading}
          onClick={() => void handleSuggest()}
        >
          {isAm ? 'ምድብ ጠቁም' : 'Suggest Category'}
        </Button>
      </div>

      {localError ? (
        <p className={styles.errorText} role="alert">
          {localError}
        </p>
      ) : null}

      {apiError ? (
        <ProblemAlert
          error={apiError}
          fallbackTitle={
            isAm
              ? 'የምድብ ጥቆማ አሁን አይሰራም፤ እባክዎ በእጅ ይምረጡ።'
              : 'Category suggestion unavailable — select a category manually below'
          }
        />
      ) : null}

      {suggestion ? (
        <div className={styles.suggestionCard} aria-live="polite">
          <div className={styles.suggestionTop}>
            <div className={styles.suggestionBadges}>
              <Badge tone="brand">
                {suggestion.advisory !== false
                  ? isAm
                    ? 'አማካሪ ጥቆማ (Advisory Suggestion)'
                    : 'Advisory Suggestion'
                  : isAm
                    ? 'የተጠቆመ ምድብ'
                    : 'Suggested Match'}
              </Badge>
              {confidencePercent !== null ? (
                <Badge tone="info" className="lenny-tabular-nums">
                  {confidencePercent}% {isAm ? 'መተማመኛ' : 'Confidence'}
                </Badge>
              ) : null}
              {appliedCategoryId === suggestion.suggestedCategoryId ? (
                <Badge tone="success">
                  {isAm ? 'ምድብ ተተግብሯል' : 'Suggestion Applied'}
                </Badge>
              ) : null}
            </div>
          </div>

          <div>
            <p className={styles.suggestionName}>{resolvedPath}</p>
            {secondaryName && secondaryName !== suggestedDisplayName ? (
              <p className={styles.suggestionBilingual}>
                {suggestedDisplayName} · {secondaryName}
              </p>
            ) : null}
          </div>

          {suggestion.explanation ? (
            <p className={styles.suggestionExplanation}>{suggestion.explanation}</p>
          ) : null}

          <div className={styles.suggestionActions}>
            <Button type="button" variant="primary" size="sm" onClick={handleAccept}>
              {isAm ? 'ጥቆማውን ተቀበል' : 'Accept Suggestion'}
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={handleManualOverride}>
              {isAm ? 'ሌላ ምድብ ይምረጡ' : 'Choose Another Category'}
            </Button>
          </div>
        </div>
      ) : null}

      <p className={styles.disclaimer}>
        {isAm
          ? 'AI ምድብን ለመጠቆም ብቻ ያግዛል። መጨረሻ ላይ የመረጡት ምድብ እና መግለጫ ዋናው ይሆናል።'
          : 'AI assists categorization for visibility only. Your manually selected category and scope remain authoritative.'}
      </p>
    </div>
  );
}

/** Resolves a localized fallback label for a selected category ID. */
export function getCategoryOptionLabel(
  cat: CategoryResponse,
  language: PreferredLanguage,
): string {
  return getLocalizedCategoryName(cat, language);
}
