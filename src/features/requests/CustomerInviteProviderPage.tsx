import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { formatEtb } from '@/api/money';
import type {
  CategoryResponse,
  CustomerOnboardingStatusResponse,
  CustomerServiceRequestResponse,
  DistrictResponse,
  PublicProviderResponse,
  ServiceUrgency,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  Button,
  Card,
  getButtonClassName,
  Input,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { ProviderAvatar } from '@/features/marketplace/components/ProviderAvatar';
import {
  formatPricingSummaryDisplay,
  getLocalizedCategoryName,
  getProviderShortCode,
  getProviderTradeHeadline,
  isUnratedProvider,
} from '@/features/marketplace/utils';
import { AdvisoryCategoryPanel } from './components/AdvisoryCategoryPanel';
import { CustomerReadinessBanner } from './components/CustomerReadinessBanner';
import {
  RequestAttachmentUploader,
  type QueuedAttachment,
} from './components/RequestAttachmentUploader';
import { createCustomerRequestsService } from './customerRequestsService';
import {
  resolveCategoryHierarchy,
  validateEtbBudgetRange,
  validatePairedTimeWindow,
} from './formValidation';
import styles from './RequestPages.module.css';

interface InviteFieldErrors {
  categoryId?: string;
  description?: string;
  preferredDate?: string;
  timeWindow?: string;
  budgetMin?: string;
  budgetMax?: string;
  generalArea?: string;
  exactLocation?: string;
}

/**
 * Direct Invitation form (`/customer/requests/invite/:providerId`) matching Figma Page 6 (`2130:2113`).
 * Creates a `DIRECT_INVITATION` request with zero Posting Fee and uploads diagnostic files via Bearer FormData.
 */
export function CustomerInviteProviderPage() {
  const { providerId = '' } = useParams<{ providerId: string }>();
  const { language } = useLanguage();
  const { httpClient } = useAuthSession();
  const navigate = useNavigate();
  const service = useMemo(() => createCustomerRequestsService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const [provider, setProvider] = useState<PublicProviderResponse | null>(null);
  const [onboarding, setOnboarding] = useState<CustomerOnboardingStatusResponse | null>(null);
  const [allCategories, setAllCategories] = useState<CategoryResponse[]>([]);
  const [districts, setDistricts] = useState<DistrictResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  // Form fields
  const [selectedRootId, setSelectedRootId] = useState('');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState('');
  const [summaryTitle, setSummaryTitle] = useState('');
  const [description, setDescription] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredStartTime, setPreferredStartTime] = useState('');
  const [preferredEndTime, setPreferredEndTime] = useState('');
  const [urgency, setUrgency] = useState<ServiceUrgency>('NORMAL');
  const [budgetMinRaw, setBudgetMinRaw] = useState('');
  const [budgetMaxRaw, setBudgetMaxRaw] = useState('');
  const [generalArea, setGeneralArea] = useState('');
  const [exactLocation, setExactLocation] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [queuedFiles, setQueuedFiles] = useState<QueuedAttachment[]>([]);

  // Submission & partial upload recovery state
  const [fieldErrors, setFieldErrors] = useState<InviteFieldErrors>({});
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdRequest, setCreatedRequest] = useState<CustomerServiceRequestResponse | null>(null);
  const [uploadError, setUploadError] = useState<unknown>(null);
  const [isRetryingUploads, setIsRetryingUploads] = useState(false);

  const rootCatId = useId();
  const subCatId = useId();
  const scopeId = useId();
  const dateId = useId();
  const startTimeId = useId();
  const endTimeId = useId();
  const districtId = useId();
  const exactLocId = useId();
  const notesId = useId();

  const loadInitialData = useCallback(
    async (signal?: AbortSignal) => {
      if (!providerId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setLoadError(null);
      try {
        const [providerRes, categoriesRes, districtsRes, onboardingRes] = await Promise.all([
          service.getPublicProvider(providerId, signal),
          service.getCategories(signal),
          service.getDistricts(signal),
          service.getOnboarding(signal),
        ]);
        if (signal?.aborted) return;

        const activeCategories = categoriesRes.filter((c) => c.active);
        setProvider(providerRes);
        setAllCategories(activeCategories);
        setDistricts(districtsRes);
        setOnboarding(onboardingRes);

        const defaultCatId =
          providerRes.categories.find((c) => c.active)?.id ?? activeCategories[0]?.id ?? '';
        if (defaultCatId) {
          const resolved = resolveCategoryHierarchy(activeCategories, defaultCatId);
          setSelectedRootId(resolved.rootId || activeCategories[0]?.id || '');
          setSelectedSubcategoryId(resolved.subcategoryId);
        }

        const matchedDistrict = districtsRes.find(
          (d) => d.name.toLowerCase() === providerRes.serviceArea.toLowerCase(),
        );
        if (matchedDistrict) {
          setGeneralArea(matchedDistrict.name);
        }

        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(err);
        setIsLoading(false);
      }
    },
    [providerId, service],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadInitialData(controller.signal);
    return () => controller.abort();
  }, [loadInitialData]);

  // Constrain root categories to provider's active categories when present, keeping active taxonomy consistent.
  const selectableCategories = useMemo(() => {
    if (!provider || provider.categories.length === 0) {
      return allCategories;
    }
    const providerCategoryIds = new Set<string>();
    for (const c of provider.categories) {
      providerCategoryIds.add(c.id);
      if (c.parentId) providerCategoryIds.add(c.parentId);
    }
    const matched = allCategories.filter(
      (root) =>
        providerCategoryIds.has(root.id) ||
        root.subcategories.some((sub) => providerCategoryIds.has(sub.id)),
    );
    return matched.length > 0 ? matched : allCategories;
  }, [allCategories, provider]);

  const currentRoot = useMemo(
    () => selectableCategories.find((c) => c.id === selectedRootId) ?? selectableCategories[0] ?? null,
    [selectableCategories, selectedRootId],
  );

  const activeSubcategories = useMemo(
    () => (currentRoot ? currentRoot.subcategories.filter((s) => s.active) : []),
    [currentRoot],
  );

  const effectiveCategoryId = selectedSubcategoryId || currentRoot?.id || '';

  const handleAcceptAiSuggestion = (suggestedCategoryId: string) => {
    const resolved = resolveCategoryHierarchy(allCategories, suggestedCategoryId);
    if (resolved.rootId) {
      setSelectedRootId(resolved.rootId);
      setSelectedSubcategoryId(resolved.subcategoryId);
    }
  };

  const uploadRemainingFiles = async (
    targetRequest: CustomerServiceRequestResponse,
    files: QueuedAttachment[],
  ): Promise<{ succeededAll: boolean; latestRequest: CustomerServiceRequestResponse }> => {
    let latest = targetRequest;
    const remaining = [...files];

    while (remaining.length > 0) {
      const nextItem = remaining[0]!;
      try {
        const uploaded = await service.uploadAttachment(latest.id, nextItem.file);
        latest = {
          ...latest,
          attachments: [...latest.attachments, uploaded],
        };
        remaining.shift();
        setCreatedRequest(latest);
        setQueuedFiles([...remaining]);
      } catch (err) {
        setCreatedRequest(latest);
        setQueuedFiles([...remaining]);
        setUploadError(err);
        return { succeededAll: false, latestRequest: latest };
      }
    }

    return { succeededAll: true, latestRequest: latest };
  };

  const handleRetryUploads = async () => {
    if (!createdRequest || queuedFiles.length === 0) return;
    setIsRetryingUploads(true);
    setUploadError(null);
    const result = await uploadRemainingFiles(createdRequest, queuedFiles);
    setIsRetryingUploads(false);
    if (result.succeededAll) {
      navigate(`/customer/requests/${encodeURIComponent(result.latestRequest.id)}`);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    setSubmitError(null);
    setUploadError(null);

    const errors: InviteFieldErrors = {};
    if (!effectiveCategoryId) {
      errors.categoryId = isAm ? 'እባክዎ የአገልግሎት ምድብ ይምረጡ።' : 'Select a service category.';
    }

    const composedDescription = summaryTitle.trim()
      ? `${summaryTitle.trim()} — ${description.trim()}`
      : description.trim();
    if (description.trim().length < 10) {
      errors.description = isAm
        ? 'ዝርዝር መግለጫ ቢያንስ 10 ፊደላት መሆን አለበት።'
        : 'Detailed scope of work must be at least 10 characters.';
    }

    if (!preferredDate) {
      errors.preferredDate = isAm ? 'የተመረጠ ቀን ያስፈልጋል።' : 'Preferred service date is required.';
    }

    const timeCheck = validatePairedTimeWindow(preferredStartTime, preferredEndTime, isAm);
    if (!timeCheck.valid) {
      errors.timeWindow = timeCheck.error;
    }

    const budgetCheck = validateEtbBudgetRange(budgetMinRaw, budgetMaxRaw, isAm);
    if (!budgetCheck.valid) {
      errors.budgetMin = budgetCheck.minError;
      errors.budgetMax = budgetCheck.maxError;
    }

    if (!generalArea.trim()) {
      errors.generalArea = isAm ? 'ክፍለ ከተማ ይምረጡ።' : 'Select an Addis Ababa district.';
    }

    if (exactLocation.trim().length < 5) {
      errors.exactLocation = isAm
        ? 'ትክክለኛ የመንገድ እና የቤት አድራሻ ቢያንስ 5 ፊደላት ይሁን።'
        : 'Exact street and building address must be at least 5 characters.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const request =
        createdRequest ??
        (await service.createRequest({
          type: 'DIRECT_INVITATION',
          providerId,
          categoryId: effectiveCategoryId,
          description: composedDescription,
          generalArea: generalArea.trim(),
          exactLocation: exactLocation.trim(),
          preferredDate,
          preferredStartTime: timeCheck.startTime,
          preferredEndTime: timeCheck.endTime,
          budgetMin: budgetCheck.budgetMin,
          budgetMax: budgetCheck.budgetMax,
          urgency,
          specialInstructions: specialInstructions.trim() || null,
        }));

      setCreatedRequest(request);

      if (queuedFiles.length > 0) {
        const uploadResult = await uploadRemainingFiles(request, queuedFiles);
        if (!uploadResult.succeededAll) {
          setIsSubmitting(false);
          return;
        }
      }

      navigate(`/customer/requests/${encodeURIComponent(request.id)}`);
    } catch (err) {
      setSubmitError(err);
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div
          className={`lenny-container ${styles.wrapper}`}
          role="status"
          aria-label="Loading direct invitation form"
        >
          <Skeleton width="280px" height="20px" radius="sm" />
          <Skeleton width="320px" height="40px" radius="md" />
          <div className={styles.workspaceGrid}>
            <Skeleton width="100%" height="540px" radius="lg" />
            <Skeleton width="100%" height="420px" radius="lg" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !provider) {
    return (
      <div className={styles.page}>
        <div className={`lenny-container ${styles.wrapper}`}>
          <ProblemAlert
            error={loadError ?? new Error('Provider not available.')}
            fallbackTitle={
              isAm ? 'የባለሙያ መገለጫን መጫን አልተቻለም' : 'Unable to load selected provider'
            }
            action={
              <div className={styles.feeActionRow}>
                <Button size="sm" variant="secondary" onClick={() => void loadInitialData()}>
                  {isAm ? 'እንደገና ሞክር' : 'Retry'}
                </Button>
                <Link
                  to="/providers"
                  className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                >
                  {isAm ? 'ወደ ማውጫ ተመለስ' : 'Back to Directory'}
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const headline = getProviderTradeHeadline(provider, language);
  const shortCode = getProviderShortCode(provider.providerId);
  const unrated = isUnratedProvider(provider);

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link to="/customer" className={styles.breadcrumbLink}>
            {isAm ? 'መነሻ' : 'Home'}
          </Link>
          <span aria-hidden="true">/</span>
          <Link to="/providers" className={styles.breadcrumbLink}>
            {isAm ? 'ባለሙያዎችን ያግኙ' : 'Find Providers'}
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            to={`/providers/${encodeURIComponent(provider.providerId)}`}
            className={styles.breadcrumbLink}
          >
            {headline} ({shortCode})
          </Link>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>
            {isAm ? 'ባለሙያ ይጋብዙ' : 'Invite Provider'}
          </span>
        </nav>

        <header className={styles.pageHeader}>
          <div className={styles.headerCopy}>
            <div className={styles.titleRow}>
              <h1 className={styles.pageTitle}>
                {isAm ? 'ባለሙያ ይጋብዙ' : 'Invite Provider'}
              </h1>
              <Badge tone="success">
                {isAm ? 'ቀጥታ ግብዣ — የማስታወቂያ ክፍያ የለም' : 'Direct Invitation · No Posting Fee'}
              </Badge>
            </div>
            <p className={styles.pageSubtitle}>
              {isAm
                ? 'የስራዎን ዝርዝር ለዚህ ባለሙያ በቀጥታ ያጋሩ እና የዋጋ ሀሳብ ይጠይቁ። ይህ ሀሳብ እንዲቀርብ ጥያቄ እንጂ ፈጣን ቀጠሮ አይደለም።'
                : 'Share your job specifications directly with this specialist and request a formal proposal. This sends an inquiry for quote review with no posting fee.'}
            </p>
          </div>
        </header>

        <CustomerReadinessBanner onboarding={onboarding} language={language} />

        <div className={styles.workspaceGrid}>
          <div className={styles.mainCol}>
            <Card padding="lg">
              <form className={styles.formStack} onSubmit={(e) => void handleSubmit(e)} noValidate>
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>
                    {isAm ? 'የስራ ዝርዝሮች' : 'Job Specifications'}
                  </h2>
                  <span className={styles.sectionSubtitle}>
                    {isAm ? '* የግዴታ መረጃዎች' : '* Required fields'}
                  </span>
                </div>

                {submitError ? (
                  <ProblemAlert
                    error={submitError}
                    fallbackTitle={
                      isAm ? 'ግብዣውን መላክ አልተቻለም' : 'Could not send direct invitation'
                    }
                  />
                ) : null}

                {createdRequest && uploadError ? (
                  <div className={styles.partialRecoveryBox}>
                    <ProblemAlert
                      error={uploadError}
                      fallbackTitle={
                        isAm
                          ? 'ግብዣው ተፈጥሯል ነገር ግን አንዳንድ ፋይሎች አልተጫኑም'
                          : 'Invitation saved, but attachment upload failed'
                      }
                    />
                    <p className={styles.warningDesc}>
                      {isAm
                        ? 'የስራ ግብዣዎ ተቀምጧል። ድጋሚ ጥያቄ ሳይፈጥሩ የቀሩትን ፋይሎች ብቻ ይጫኑ ወይም ወደ ጥያቄው ዝርዝር ይቀጥሉ።'
                        : 'Your invitation request has already been created. Retry uploading the remaining attachments without creating a duplicate request, or continue to your request.'}
                    </p>
                    <div className={styles.partialRecoveryActions}>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        isLoading={isRetryingUploads}
                        onClick={() => void handleRetryUploads()}
                      >
                        {isAm ? 'ያልተጫኑ ፋይሎችን ድጋሚ ጫን' : 'Retry Failed Uploads'}
                      </Button>
                      <Link
                        to={`/customer/requests/${encodeURIComponent(createdRequest.id)}`}
                        className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                      >
                        {isAm ? 'ወደ ጥያቄው ዝርዝር ይቀጥሉ' : 'Continue to Request Details'}
                      </Link>
                    </div>
                  </div>
                ) : null}

                <Input
                  label={isAm ? 'የስራ ርዕስ ማጠቃለያ (አማራጭ)' : 'Job Summary (Optional)'}
                  placeholder={
                    isAm
                      ? 'ለምሳሌ፡ የኩሽና ማጠቢያ ቧንቧ ጥገና'
                      : 'e.g. Kitchen Sink Pipe Leak Repair'
                  }
                  value={summaryTitle}
                  onChange={(e) => setSummaryTitle(e.target.value)}
                  disabled={Boolean(createdRequest)}
                />

                <div className={styles.twoColFields}>
                  <div className={styles.field}>
                    <label htmlFor={rootCatId} className={styles.label}>
                      {isAm ? 'የአገልግሎት ምድብ *' : 'Service Category *'}
                    </label>
                    <select
                      id={rootCatId}
                      className={`${styles.select} ${
                        fieldErrors.categoryId ? styles.invalidControl : ''
                      }`.trim()}
                      value={currentRoot?.id ?? ''}
                      disabled={Boolean(createdRequest)}
                      onChange={(e) => {
                        setSelectedRootId(e.target.value);
                        setSelectedSubcategoryId('');
                        setFieldErrors((prev) => ({ ...prev, categoryId: undefined }));
                      }}
                    >
                      {selectableCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {getLocalizedCategoryName(cat, language)}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.categoryId ? (
                      <p className={styles.fieldError} role="alert">
                        {fieldErrors.categoryId}
                      </p>
                    ) : null}
                  </div>

                  <div className={styles.field}>
                    <label htmlFor={subCatId} className={styles.label}>
                      {isAm ? 'ንዑስ ምድብ (አማራጭ)' : 'Subcategory'}
                    </label>
                    <select
                      id={subCatId}
                      className={styles.select}
                      value={selectedSubcategoryId}
                      disabled={Boolean(createdRequest) || activeSubcategories.length === 0}
                      onChange={(e) => setSelectedSubcategoryId(e.target.value)}
                    >
                      <option value="">
                        {activeSubcategories.length === 0
                          ? isAm
                            ? 'ንዑስ ምድብ የለም'
                            : 'General category'
                          : isAm
                            ? 'ሁሉም / ዋና ምድብ'
                            : 'Select subcategory (optional)'}
                      </option>
                      {activeSubcategories.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {getLocalizedCategoryName(sub, language)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={styles.field}>
                  <div className={styles.labelRow}>
                    <label htmlFor={scopeId} className={styles.label}>
                      {isAm ? 'ዝርዝር የስራ መግለጫ *' : 'Detailed Scope of Work *'}
                    </label>
                    <span className={`${styles.labelMeta} lenny-tabular-nums`}>
                      {description.trim().length}/4000 ({isAm ? 'ቢያንስ 10' : 'Min 10 chars'})
                    </span>
                  </div>
                  <textarea
                    id={scopeId}
                    className={`${styles.textarea} ${
                      fieldErrors.description ? styles.invalidControl : ''
                    }`.trim()}
                    value={description}
                    disabled={Boolean(createdRequest)}
                    maxLength={4000}
                    placeholder={
                      isAm
                        ? 'የሚሰራውን ስራ፣ የተበላሸውን ክፍል እና የችግሩን መጠን በዝርዝር ይግለጹ...'
                        : 'Describe the issue, affected parts, and work needed so the provider can prepare an accurate proposal...'
                    }
                    onChange={(e) => {
                      setDescription(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, description: undefined }));
                    }}
                    aria-invalid={Boolean(fieldErrors.description) || undefined}
                  />
                  {fieldErrors.description ? (
                    <p className={styles.fieldError} role="alert">
                      {fieldErrors.description}
                    </p>
                  ) : null}
                </div>

                {!createdRequest ? (
                  <AdvisoryCategoryPanel
                    service={service}
                    categories={selectableCategories}
                    language={language}
                    promptValue={description}
                    showPromptInput={false}
                    onAcceptSuggestion={(catId) => handleAcceptAiSuggestion(catId)}
                  />
                ) : null}

                <div className={styles.threeColFields}>
                  <div className={styles.field}>
                    <label htmlFor={dateId} className={styles.label}>
                      {isAm ? 'የተመረጠ የአገልግሎት ቀን *' : 'Preferred Service Date *'}
                    </label>
                    <input
                      id={dateId}
                      type="date"
                      className={`${styles.select} ${
                        fieldErrors.preferredDate ? styles.invalidControl : ''
                      }`.trim()}
                      value={preferredDate}
                      disabled={Boolean(createdRequest)}
                      onChange={(e) => {
                        setPreferredDate(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, preferredDate: undefined }));
                      }}
                    />
                    {fieldErrors.preferredDate ? (
                      <p className={styles.fieldError} role="alert">
                        {fieldErrors.preferredDate}
                      </p>
                    ) : null}
                  </div>

                  <div className={styles.field}>
                    <label htmlFor={startTimeId} className={styles.label}>
                      {isAm ? 'የመጀመሪያ ሰዓት (አማራጭ)' : 'Preferred Start Time'}
                    </label>
                    <input
                      id={startTimeId}
                      type="time"
                      className={`${styles.select} ${
                        fieldErrors.timeWindow ? styles.invalidControl : ''
                      }`.trim()}
                      value={preferredStartTime}
                      disabled={Boolean(createdRequest)}
                      onChange={(e) => {
                        setPreferredStartTime(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, timeWindow: undefined }));
                      }}
                    />
                  </div>

                  <div className={styles.field}>
                    <label htmlFor={endTimeId} className={styles.label}>
                      {isAm ? 'የመጨረሻ ሰዓት (አማራጭ)' : 'Preferred End Time'}
                    </label>
                    <input
                      id={endTimeId}
                      type="time"
                      className={`${styles.select} ${
                        fieldErrors.timeWindow ? styles.invalidControl : ''
                      }`.trim()}
                      value={preferredEndTime}
                      disabled={Boolean(createdRequest)}
                      onChange={(e) => {
                        setPreferredEndTime(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, timeWindow: undefined }));
                      }}
                    />
                  </div>
                </div>
                {fieldErrors.timeWindow ? (
                  <p className={styles.fieldError} role="alert">
                    {fieldErrors.timeWindow}
                  </p>
                ) : null}

                <div className={styles.field}>
                  <span className={styles.label}>
                    {isAm ? 'የችኮላ ደረጃ' : 'Urgency'}
                  </span>
                  <div className={styles.urgencyGrid} role="radiogroup" aria-label="Urgency">
                    {(
                      [
                        {
                          value: 'FLEXIBLE',
                          title: isAm ? 'ተለዋዋጭ' : 'Flexible',
                          sub: isAm ? 'በ3–5 ቀናት ውስጥ' : 'Within 3–5 days',
                        },
                        {
                          value: 'NORMAL',
                          title: isAm ? 'መደበኛ' : 'Normal',
                          sub: isAm ? 'በመደበኛ የስራ ሰዓት' : 'Standard scheduling',
                        },
                        {
                          value: 'URGENT',
                          title: isAm ? 'አስቸኳይ' : 'Urgent',
                          sub: isAm ? 'በ24 ሰዓት ውስጥ' : 'Priority response',
                        },
                      ] as const
                    ).map((opt) => (
                      <label
                        key={opt.value}
                        className={`${styles.urgencyOption} ${
                          urgency === opt.value ? styles.urgencyOptionActive : ''
                        }`.trim()}
                      >
                        <input
                          type="radio"
                          name="invite-urgency"
                          value={opt.value}
                          checked={urgency === opt.value}
                          disabled={Boolean(createdRequest)}
                          onChange={() => setUrgency(opt.value)}
                        />
                        <span className={styles.urgencyText}>
                          <span className={styles.urgencyTitle}>{opt.title}</span>
                          <span className={styles.urgencySub}>{opt.sub}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className={styles.twoColFields}>
                  <Input
                    label={isAm ? 'ዝቅተኛ በጀት (ETB)' : 'Minimum Budget (ETB)'}
                    inputMode="decimal"
                    placeholder="e.g. 500"
                    value={budgetMinRaw}
                    disabled={Boolean(createdRequest)}
                    error={fieldErrors.budgetMin}
                    hint={isAm ? 'አማራጭ ግምት በETB' : 'Indicative estimate only'}
                    onChange={(e) => {
                      setBudgetMinRaw(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, budgetMin: undefined }));
                    }}
                  />
                  <Input
                    label={isAm ? 'ከፍተኛ በጀት (ETB)' : 'Maximum Budget (ETB)'}
                    inputMode="decimal"
                    placeholder="e.g. 900.00"
                    value={budgetMaxRaw}
                    disabled={Boolean(createdRequest)}
                    error={fieldErrors.budgetMax}
                    hint={
                      isAm
                        ? 'ባለሙያው የመጨረሻ ዋጋውን በሀሳብ ይልካል'
                        : 'Provider submits final binding proposal price'
                    }
                    onChange={(e) => {
                      setBudgetMaxRaw(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, budgetMax: undefined }));
                    }}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor={districtId} className={styles.label}>
                    {isAm ? 'የአገልግሎት አካባቢ (ክፍለ ከተማ) *' : 'Service Area (Sub-City) *'}
                  </label>
                  <select
                    id={districtId}
                    className={`${styles.select} ${
                      fieldErrors.generalArea ? styles.invalidControl : ''
                    }`.trim()}
                    value={generalArea}
                    disabled={Boolean(createdRequest)}
                    onChange={(e) => {
                      setGeneralArea(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, generalArea: undefined }));
                    }}
                  >
                    <option value="">
                      {isAm ? 'ክፍለ ከተማ ይምረጡ...' : 'Select Addis Ababa district...'}
                    </option>
                    {districts.map((dist) => (
                      <option key={dist.id} value={dist.name}>
                        {dist.name}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.generalArea ? (
                    <p className={styles.fieldError} role="alert">
                      {fieldErrors.generalArea}
                    </p>
                  ) : null}
                </div>

                <div className={styles.privacyBox}>
                  <div className={styles.field}>
                    <label htmlFor={exactLocId} className={styles.label}>
                      {isAm
                        ? 'ትክክለኛ የመንገድ እና የህንፃ አድራሻ *'
                        : 'Exact Street & Building Address *'}
                    </label>
                    <input
                      id={exactLocId}
                      type="text"
                      className={`${styles.select} ${
                        fieldErrors.exactLocation ? styles.invalidControl : ''
                      }`.trim()}
                      value={exactLocation}
                      disabled={Boolean(createdRequest)}
                      maxLength={1000}
                      placeholder={
                        isAm
                          ? 'ለምሳሌ፡ ካሜሩን መንገድ፣ ቦሌ መድኃኒዓለም አጠገብ፣ ቤት ቁ. 412'
                          : 'e.g. Cameroon St., near Bole Medhanialem, House 412'
                      }
                      onChange={(e) => {
                        setExactLocation(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, exactLocation: undefined }));
                      }}
                    />
                    {fieldErrors.exactLocation ? (
                      <p className={styles.fieldError} role="alert">
                        {fieldErrors.exactLocation}
                      </p>
                    ) : null}
                  </div>

                  <div className={styles.privacyNotice}>
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      className={styles.privacyIcon}
                      aria-hidden="true"
                    >
                      <path
                        d="M8 1.5L13 3.5V7.5C13 10.9 10.9 13.7 8 14.5C5.1 13.7 3 10.9 3 7.5V3.5L8 1.5Z"
                        stroke="currentColor"
                        strokeWidth="1.4"
                      />
                      <path
                        d="M5.75 8L7.25 9.5L10.5 6.25"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>
                      {isAm
                        ? 'ግላዊነት የተጠበቀ ነው፡ የመኖሪያ ቤትዎ ትክክለኛ አድራሻ እና ስልክ ቁጥር ቀጠሮው እስኪረጋገጥ ድረስ ለባለሙያው አይታይም።'
                        : 'Privacy Guaranteed: Your exact street address and contact number stay hidden from the provider until you accept a formal proposal and confirm the booking.'}
                    </span>
                  </div>
                </div>

                <div className={styles.field}>
                  <label htmlFor={notesId} className={styles.label}>
                    {isAm
                      ? 'ተጨማሪ መመሪያዎች / የመግቢያ ማስታወሻዎች (አማራጭ)'
                      : 'Additional Instructions / Access Notes (Optional)'}
                  </label>
                  <textarea
                    id={notesId}
                    className={styles.textarea}
                    value={specialInstructions}
                    disabled={Boolean(createdRequest)}
                    maxLength={4000}
                    placeholder={
                      isAm
                        ? 'የግቢ መግቢያ ወይም የመሳሪያ ሁኔታ ማስታወሻ...'
                        : 'e.g. Compound gate is brown metal. Security guard at entrance.'
                    }
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                  />
                </div>

                <RequestAttachmentUploader
                  queuedFiles={queuedFiles}
                  uploadedAttachments={createdRequest?.attachments ?? []}
                  language={language}
                  disabled={isSubmitting || isRetryingUploads}
                  onAddFiles={(files) => setQueuedFiles((prev) => [...prev, ...files])}
                  onRemoveQueuedFile={(id) =>
                    setQueuedFiles((prev) => prev.filter((item) => item.localId !== id))
                  }
                />

                <div className={styles.mobileSummaryStrip}>
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryKey}>
                      {isAm ? 'የተመረጠ ባለሙያ' : 'Selected Provider'}
                    </span>
                    <span className={styles.summaryVal}>
                      {headline} ({shortCode})
                    </span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryKey}>
                      {isAm ? 'የማስታወቂያ ክፍያ' : 'Posting Fee'}
                    </span>
                    <span className={styles.summaryVal}>
                      {isAm ? 'የለም (ETB 0)' : 'None (Free Direct Inquiry)'}
                    </span>
                  </div>
                </div>

                <div className={styles.formActions}>
                  <Link
                    to={`/providers/${encodeURIComponent(provider.providerId)}`}
                    className={getButtonClassName({ variant: 'secondary', size: 'md' })}
                  >
                    {isAm ? 'ተመለስ' : 'Cancel'}
                  </Link>
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={isSubmitting}
                    disabled={Boolean(createdRequest)}
                  >
                    {isAm ? 'ግብዣ ላክ' : 'Send Invitation'}
                  </Button>
                </div>
              </form>
            </Card>
          </div>

          <aside className={styles.sideCol} aria-label="Selected provider and invitation flow">
            <Card padding="md">
              <h2 className={styles.sidebarTitle}>
                {isAm ? 'የተመረጠው ባለሙያ' : 'Selected Provider'}
              </h2>
              <div className={styles.providerHeader}>
                <ProviderAvatar
                  provider={provider}
                  language={language}
                  size="md"
                  alt={`${headline} ${shortCode}`}
                />
                <div className={styles.providerMeta}>
                  <p className={styles.providerName}>
                    {headline} <span className="lenny-tabular-nums">{shortCode}</span>
                  </p>
                  <p className={styles.providerSub}>
                    {provider.serviceArea}, {isAm ? 'አዲስ አበባ' : 'Addis Ababa'}
                  </p>
                  <div className={styles.headerMeta}>
                    {provider.verificationApproved ? (
                      <Badge tone="success">
                        {isAm ? 'ሰነድ የተገመገመ' : 'Platform Verified'}
                      </Badge>
                    ) : null}
                    <Badge tone={provider.available ? 'brand' : 'neutral'}>
                      {provider.available
                        ? isAm
                          ? 'ዝግጁ (ምልክት)'
                          : 'Available'
                        : isAm
                          ? 'ውስን'
                          : 'Limited'}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className={styles.statsGrid}>
                <div className={styles.statItem}>
                  <span className={`${styles.statValue} lenny-tabular-nums`}>
                    {unrated
                      ? isAm
                        ? 'አዲስ'
                        : 'Unrated / New'
                      : `${provider.averageRating!.toFixed(1)} ★`}
                  </span>
                  <span className={styles.statLabel}>
                    {unrated
                      ? isAm
                        ? 'ገና አልተገመገመም'
                        : 'No ratings yet'
                      : `${provider.ratingCount} ${isAm ? 'ግምገማዎች' : 'Reviews'}`}
                  </span>
                </div>
                <div className={styles.statItem}>
                  <span className={`${styles.statValue} lenny-tabular-nums`}>
                    {provider.experienceYears} {isAm ? 'ዓመት' : 'Yrs'}
                  </span>
                  <span className={styles.statLabel}>{isAm ? 'ልምድ' : 'Experience'}</span>
                </div>
                <div className={styles.statItem}>
                  <span className={`${styles.statValue} lenny-tabular-nums`}>
                    {formatEtb(0)}
                  </span>
                  <span className={styles.statLabel}>
                    {isAm ? 'የማስታወቂያ ክፍያ' : 'Posting Fee'}
                  </span>
                </div>
              </div>

              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>{isAm ? 'የመነሻ ዋጋ' : 'Pricing Summary'}</span>
                <span className={`${styles.summaryVal} lenny-tabular-nums`}>
                  {formatPricingSummaryDisplay(provider.pricingSummary)}
                </span>
              </div>

              <div className={styles.sidebarDivider} />
              <Link
                to={`/providers/${encodeURIComponent(provider.providerId)}`}
                className={getButtonClassName({
                  variant: 'ghost',
                  size: 'sm',
                  fullWidth: true,
                })}
              >
                {isAm ? 'ሙሉ የባለሙያ መገለጫን ይመልከቱ' : 'View Full Provider Profile'}
              </Link>
            </Card>

            <Card padding="md">
              <h2 className={styles.sidebarTitle}>
                {isAm ? 'ቀጥታ ግብዣ እንዴት ይሰራል?' : 'How Direct Invitation Works'}
              </h2>
              <ol className={styles.stepList}>
                <li className={styles.stepItem}>
                  <span className={styles.stepNumber}>1</span>
                  <div>
                    <p className={styles.stepTitle}>
                      {isAm ? 'የማስታወቂያ ክፍያ የለም' : 'No Posting Fee'}
                    </p>
                    <p className={styles.stepDesc}>
                      {isAm
                        ? 'ቀጥታ ግብዣዎች በነፃ ይላካሉ እና ትክክለኛ አድራሻዎን ደብቀው ይይዛሉ።'
                        : 'Direct invitations carry zero posting fee and keep your exact street address private.'}
                    </p>
                  </div>
                </li>
                <li className={styles.stepItem}>
                  <span className={styles.stepNumber}>2</span>
                  <div>
                    <p className={styles.stepTitle}>
                      {isAm ? 'ባለሙያው ጥያቄውን ይገመግማል' : 'Provider Reviews Interest'}
                    </p>
                    <p className={styles.stepDesc}>
                      {isAm
                        ? 'ባለሙያው ክፍለ ከተማውን እና መግለጫውን አይቶ ፍላጎቱን ያሳውቃል።'
                        : 'The provider reviews your general area, attachments, and scope before accepting or declining.'}
                    </p>
                  </div>
                </li>
                <li className={styles.stepItem}>
                  <span className={styles.stepNumber}>3</span>
                  <div>
                    <p className={styles.stepTitle}>
                      {isAm ? 'መደበኛ የዋጋ ሀሳብ' : 'Formal Proposal Submitted'}
                    </p>
                    <p className={styles.stepDesc}>
                      {isAm
                        ? 'ፍላጎት ካሳየ በኋላ ባለሙያው ትክክለኛ የETB ዋጋ እና ጊዜ ያቀርባል።'
                        : 'Acceptance marks interest only; the provider then sends a formal Proposal with final ETB pricing.'}
                    </p>
                  </div>
                </li>
                <li className={styles.stepItem}>
                  <span className={styles.stepNumber}>4</span>
                  <div>
                    <p className={styles.stepTitle}>
                      {isAm ? 'ቀጠሮ ማረጋገጥ' : 'Review & Confirm Booking'}
                    </p>
                    <p className={styles.stepDesc}>
                      {isAm
                        ? 'ሀሳቡን ተቀብለው ሰዓት ሲመርጡ ብቻ ቀጠሮው ይረጋገጣል።'
                        : 'Only after you accept a proposal with a time window is the booking confirmed and exact address shared.'}
                    </p>
                  </div>
                </li>
              </ol>

              <p className={styles.guaranteePill}>
                {isAm
                  ? 'ማረጋገጫ የቀረቡ ሰነዶችን በመድረኩ መገምገምን ብቻ ያሳያል፤ ግልጽ ቀጥታ የዋጋ ሀሳቦች።'
                  : 'Verification reflects platform review of submitted information only. Transparent direct proposals with no upfront booking fee.'}
              </p>
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}
