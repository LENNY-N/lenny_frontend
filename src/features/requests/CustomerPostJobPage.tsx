import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { formatEtb } from '@/api/money';
import type {
  CategoryResponse,
  CustomerOnboardingStatusResponse,
  CustomerServiceRequestResponse,
  DistrictResponse,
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
import { getLocalizedCategoryName } from '@/features/marketplace/utils';
import { AdvisoryCategoryPanel } from './components/AdvisoryCategoryPanel';
import { CustomerReadinessBanner } from './components/CustomerReadinessBanner';
import {
  RequestAttachmentUploader,
  type QueuedAttachment,
} from './components/RequestAttachmentUploader';
import { createCustomerRequestsService } from './customerRequestsService';
import {
  formatCategoryPath,
  resolveCategoryHierarchy,
  validateEtbBudgetRange,
  validatePairedTimeWindow,
} from './formValidation';
import styles from './RequestPages.module.css';

export interface CustomerPostJobPageProps {
  mode: 'create' | 'edit';
}

interface PostJobFieldErrors {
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
 * Post a Job (`create`) & Edit Job Request (`edit`) matching Figma Page 7 (`2130:2504`).
 * Keeps AI category suggestions strictly advisory, omits `providerId` on `JOB_POSTING`,
 * and warns before editing requests in `AWAITING_POSTING_FEE`.
 */
export function CustomerPostJobPage({ mode }: CustomerPostJobPageProps) {
  const { requestId = '' } = useParams<{ requestId: string }>();
  const { language } = useLanguage();
  const { httpClient } = useAuthSession();
  const navigate = useNavigate();
  const service = useMemo(() => createCustomerRequestsService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const [onboarding, setOnboarding] = useState<CustomerOnboardingStatusResponse | null>(null);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [districts, setDistricts] = useState<DistrictResponse[]>([]);
  const [existingRequest, setExistingRequest] = useState<CustomerServiceRequestResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  // Starting method (AI helper vs manual)
  const [startMethod, setStartMethod] = useState<'ai' | 'manual'>('ai');
  const [aiPrompt, setAiPrompt] = useState('');

  // Form fields
  const [selectedRootId, setSelectedRootId] = useState('');
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState('');
  const [summaryTitle, setSummaryTitle] = useState('');
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState<ServiceUrgency>('NORMAL');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredStartTime, setPreferredStartTime] = useState('');
  const [preferredEndTime, setPreferredEndTime] = useState('');
  const [budgetMinRaw, setBudgetMinRaw] = useState('');
  const [budgetMaxRaw, setBudgetMaxRaw] = useState('');
  const [generalArea, setGeneralArea] = useState('');
  const [exactLocation, setExactLocation] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [queuedFiles, setQueuedFiles] = useState<QueuedAttachment[]>([]);

  // Submission & partial attachment recovery state
  const [fieldErrors, setFieldErrors] = useState<PostJobFieldErrors>({});
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savedRequest, setSavedRequest] = useState<CustomerServiceRequestResponse | null>(null);
  const [pendingNextRoute, setPendingNextRoute] = useState<'posting-fee' | 'detail' | null>(null);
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

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [categoriesRes, districtsRes, onboardingRes, reqRes] = await Promise.all([
          service.getCategories(signal),
          service.getDistricts(signal),
          service.getOnboarding(signal),
          mode === 'edit' && requestId
            ? service.getRequest(requestId, signal)
            : Promise.resolve(null),
        ]);
        if (signal?.aborted) return;

        const activeCats = categoriesRes.filter((c) => c.active);
        setCategories(activeCats);
        setDistricts(districtsRes);
        setOnboarding(onboardingRes);

        if (reqRes) {
          setExistingRequest(reqRes);
          const resolved = resolveCategoryHierarchy(activeCats, reqRes.categoryId);
          setSelectedRootId(resolved.rootId || activeCats[0]?.id || '');
          setSelectedSubcategoryId(resolved.subcategoryId);
          setDescription(reqRes.description);
          setUrgency(reqRes.urgency ?? 'NORMAL');
          setPreferredDate(reqRes.preferredDate);
          setPreferredStartTime(reqRes.preferredStartTime ?? '');
          setPreferredEndTime(reqRes.preferredEndTime ?? '');
          setBudgetMinRaw(reqRes.budgetMin !== null ? String(reqRes.budgetMin) : '');
          setBudgetMaxRaw(reqRes.budgetMax !== null ? String(reqRes.budgetMax) : '');
          setGeneralArea(reqRes.generalArea);
          setExactLocation(reqRes.exactLocation);
          setSpecialInstructions(reqRes.specialInstructions ?? '');
        } else {
          setSelectedRootId(activeCats[0]?.id ?? '');
          setSelectedSubcategoryId('');
        }

        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(err);
        setIsLoading(false);
      }
    },
    [mode, requestId, service],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const currentRoot = useMemo(
    () => categories.find((c) => c.id === selectedRootId) ?? categories[0] ?? null,
    [categories, selectedRootId],
  );

  const activeSubcategories = useMemo(
    () => (currentRoot ? currentRoot.subcategories.filter((s) => s.active) : []),
    [currentRoot],
  );

  const effectiveCategoryId =
    mode === 'edit' && existingRequest
      ? existingRequest.categoryId
      : selectedSubcategoryId || currentRoot?.id || '';

  const handleAcceptAiSuggestion = (suggestedCategoryId: string) => {
    const resolved = resolveCategoryHierarchy(categories, suggestedCategoryId);
    if (resolved.rootId) {
      setSelectedRootId(resolved.rootId);
      setSelectedSubcategoryId(resolved.subcategoryId);
      setFieldErrors((prev) => ({ ...prev, categoryId: undefined }));
    }
  };

  const uploadRemainingFiles = async (
    target: CustomerServiceRequestResponse,
    files: QueuedAttachment[],
  ): Promise<{ succeededAll: boolean; latestRequest: CustomerServiceRequestResponse }> => {
    let latest = target;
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
        setSavedRequest(latest);
        setQueuedFiles([...remaining]);
      } catch (err) {
        setSavedRequest(latest);
        setQueuedFiles([...remaining]);
        setUploadError(err);
        return { succeededAll: false, latestRequest: latest };
      }
    }

    return { succeededAll: true, latestRequest: latest };
  };

  const finalizeAfterUploads = async (
    requestObj: CustomerServiceRequestResponse,
    intent: 'posting-fee' | 'detail',
  ) => {
    if (intent === 'posting-fee') {
      await service.requestPublication(requestObj.id);
      navigate(`/customer/requests/${encodeURIComponent(requestObj.id)}/posting-fee`);
    } else {
      navigate(`/customer/requests/${encodeURIComponent(requestObj.id)}`);
    }
  };

  const handleRetryUploads = async () => {
    if (!savedRequest) return;
    setIsRetryingUploads(true);
    setUploadError(null);
    const result = await uploadRemainingFiles(savedRequest, queuedFiles);
    if (!result.succeededAll) {
      setIsRetryingUploads(false);
      return;
    }
    try {
      await finalizeAfterUploads(result.latestRequest, pendingNextRoute ?? 'detail');
    } catch (err) {
      setSubmitError(err);
      setIsRetryingUploads(false);
    }
  };

  const submitJobForm = async (intent: 'posting-fee' | 'detail') => {
    if (isSubmitting) return;
    setSubmitError(null);
    setUploadError(null);

    const errors: PostJobFieldErrors = {};
    if (!effectiveCategoryId) {
      errors.categoryId = isAm ? 'እባክዎ የአገልግሎት ምድብ ይምረጡ።' : 'Select a service category.';
    }

    const composedDescription = summaryTitle.trim()
      ? `${summaryTitle.trim()} — ${description.trim()}`
      : description.trim();
    if (description.trim().length < 10) {
      errors.description = isAm
        ? 'የስራ መግለጫ ቢያንስ 10 ፊደላት መሆን አለበት።'
        : 'Scope of work description must be at least 10 characters.';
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
        ? 'ትክክለኛ የመንገድ አድራሻ ቢያንስ 5 ፊደላት መሆን አለበት።'
        : 'Exact street address or landmark must be at least 5 characters.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    setPendingNextRoute(intent);

    try {
      let targetRequest: CustomerServiceRequestResponse;
      if (mode === 'edit' && existingRequest) {
        targetRequest = await service.updateRequest(existingRequest.id, {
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
        });
      } else {
        targetRequest =
          savedRequest ??
          (await service.createRequest({
            type: 'JOB_POSTING',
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
      }

      setSavedRequest(targetRequest);

      if (queuedFiles.length > 0) {
        const uploadResult = await uploadRemainingFiles(targetRequest, queuedFiles);
        if (!uploadResult.succeededAll) {
          setIsSubmitting(false);
          return;
        }
        targetRequest = uploadResult.latestRequest;
      }

      await finalizeAfterUploads(targetRequest, intent);
    } catch (err) {
      setSubmitError(err);
      setIsSubmitting(false);
    }
  };

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submitJobForm(mode === 'edit' ? 'detail' : 'posting-fee');
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div
          className={`lenny-container ${styles.wrapper}`}
          role="status"
          aria-label="Loading job posting form"
        >
          <Skeleton width="260px" height="20px" radius="sm" />
          <Skeleton width="300px" height="40px" radius="md" />
          <div className={styles.workspaceGrid}>
            <Skeleton width="100%" height="580px" radius="lg" />
            <Skeleton width="100%" height="440px" radius="lg" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className={styles.page}>
        <div className={`lenny-container ${styles.wrapper}`}>
          <ProblemAlert
            error={loadError}
            fallbackTitle={
              isAm ? 'የስራ መለጠፊያ ቅጹን መጫን አልተቻለም' : 'Unable to load job posting form'
            }
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadData()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  const categoryDisplay = effectiveCategoryId
    ? formatCategoryPath(categories, effectiveCategoryId, language)
    : isAm
      ? 'ምድብ አልተመረጠም'
      : 'No category selected';

  const parsedBudgetPreview = validateEtbBudgetRange(budgetMinRaw, budgetMaxRaw, isAm);
  const budgetSummaryText =
    parsedBudgetPreview.valid &&
    (parsedBudgetPreview.budgetMin !== null || parsedBudgetPreview.budgetMax !== null)
      ? parsedBudgetPreview.budgetMin !== null && parsedBudgetPreview.budgetMax !== null
        ? `${formatEtb(parsedBudgetPreview.budgetMin)} – ${formatEtb(parsedBudgetPreview.budgetMax)}`
        : parsedBudgetPreview.budgetMin !== null
          ? `${isAm ? 'ከ' : 'From'} ${formatEtb(parsedBudgetPreview.budgetMin)}`
          : `${isAm ? 'እስከ' : 'Up to'} ${formatEtb(parsedBudgetPreview.budgetMax)}`
      : isAm
        ? 'ገና አልተገለጸም'
        : 'Not specified';

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link to="/customer" className={styles.breadcrumbLink}>
            {isAm ? 'መነሻ' : 'Home'}
          </Link>
          <span aria-hidden="true">/</span>
          <Link to="/customer/jobs" className={styles.breadcrumbLink}>
            {isAm ? 'የእኔ ስራዎች' : 'My Jobs'}
          </Link>
          <span aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>
            {mode === 'edit'
              ? isAm
                ? 'የስራ ጥያቄ ያርሙ'
                : 'Edit Job Request'
              : isAm
                ? 'ስራ ይለጥፉ'
                : 'Post a Job'}
          </span>
        </nav>

        <header className={styles.pageHeader}>
          <div className={styles.headerCopy}>
            <div className={styles.titleRow}>
              <h1 className={styles.pageTitle}>
                {mode === 'edit'
                  ? isAm
                    ? 'የስራ ጥያቄ ያርሙ'
                    : 'Edit Job Request'
                  : isAm
                    ? 'ስራ ይለጥፉ'
                    : 'Post a Job'}
              </h1>
              <Badge tone="info">
                {isAm ? 'የግላዊነት ጥበቃ ንቁ ነው' : 'Privacy Guard Active'}
              </Badge>
            </div>
            <p className={styles.pageSubtitle}>
              {mode === 'edit'
                ? isAm
                  ? 'የስራ ዝርዝርዎን፣ ቀኑን እና የበጀት ግምትዎን ያሻሽሉ።'
                  : 'Update your job scope, schedule preference, or budget estimate.'
                : isAm
                  ? 'የሚፈልጉትን አገልግሎት ይግለጹ እና በአዲስ አበባ ካሉ ብቁ ባለሙያዎች ተወዳዳሪ የዋጋ ሀሳቦችን ይቀበሉ።'
                  : 'Tell us what you need and receive competitive proposals from eligible Addis Ababa service providers.'}
            </p>
          </div>
        </header>

        <CustomerReadinessBanner onboarding={onboarding} language={language} />

        {mode === 'edit' && existingRequest?.status === 'AWAITING_POSTING_FEE' ? (
          <div className={styles.warningCallout} role="status">
            <p className={styles.warningTitle}>
              {isAm
                ? 'ማስጠንቀቂያ፡ የማስታወቂያ ክፍያ በመጠባበቅ ላይ ያለን ጥያቄ ማሻሻል'
                : 'Editing this request while awaiting posting fee returns it to DRAFT'}
            </p>
            <p className={styles.warningDesc}>
              {isAm
                ? 'ይህንን ጥያቄ ካሻሻሉ በኋላ እንደገና ለማተም መጠየቅ እና የማስታወቂያ ክፍያውን መቀጠል ያስፈልግዎታል።'
                : 'Saving changes to material job details moves the request back to DRAFT so providers always review accurate specifications before publication.'}
            </p>
          </div>
        ) : null}

        <div className={styles.workspaceGrid}>
          <div className={styles.mainCol}>
            {mode === 'create' ? (
              <Card padding="lg">
                <div className={styles.formStack}>
                  <div className={styles.sectionHeader}>
                    <h2 className={styles.sectionTitle}>
                      {isAm
                        ? 'ስራዎን እንዴት መግለጽ ይፈልጋሉ?'
                        : 'How would you like to describe your job?'}
                    </h2>
                  </div>

                  <div className={styles.modeGrid}>
                    <button
                      type="button"
                      className={`${styles.modeCard} ${
                        startMethod === 'ai' ? styles.modeCardActive : ''
                      }`.trim()}
                      onClick={() => setStartMethod('ai')}
                    >
                      <span className={styles.modeTitleRow}>
                        <span className={styles.modeTitle}>
                          {isAm ? 'ችግሬን በቃላቴ ልግለጽ' : 'Describe My Problem'}
                        </span>
                        <Badge tone="brand">{isAm ? 'አማካሪ AI' : 'Advisory AI'}</Badge>
                      </span>
                      <span className={styles.modeDesc}>
                        {isAm
                          ? 'ችግሩን በአማርኛ ወይም በእንግሊዝኛ ይጻፉ፤ የAI ረዳቱ ተገቢውን የስራ ምድብ ይጠቁማል።'
                          : 'Explain what happened in your own words to get an advisory category suggestion.'}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`${styles.modeCard} ${
                        startMethod === 'manual' ? styles.modeCardActive : ''
                      }`.trim()}
                      onClick={() => setStartMethod('manual')}
                    >
                      <span className={styles.modeTitleRow}>
                        <span className={styles.modeTitle}>
                          {isAm ? 'ምድቡን በእጄ እመርጣለሁ' : 'Choose Service Manually'}
                        </span>
                      </span>
                      <span className={styles.modeDesc}>
                        {isAm
                          ? 'ከአዲስ አበባ የአገልግሎት ዘርፎች ዝርዝር ውስጥ ዋናውን እና ንዑስ ምድቡን በቀጥታ ይምረጡ።'
                          : 'Select the active trade category and subcategory directly from the directory taxonomy.'}
                      </span>
                    </button>
                  </div>

                  {startMethod === 'ai' ? (
                    <AdvisoryCategoryPanel
                      service={service}
                      categories={categories}
                      language={language}
                      promptValue={aiPrompt}
                      onPromptChange={setAiPrompt}
                      showPromptInput
                      onAcceptSuggestion={(catId) => handleAcceptAiSuggestion(catId)}
                      onRejectSuggestion={() => {
                        document.getElementById(rootCatId)?.focus();
                      }}
                    />
                  ) : null}
                </div>
              </Card>
            ) : null}

            <Card padding="lg">
              <form className={styles.formStack} onSubmit={handleFormSubmit} noValidate>
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>
                    {isAm ? 'የስራ መጠን እና የቦታ ዝርዝሮች' : 'Job Scope & Site Details'}
                  </h2>
                  <span className={styles.sectionSubtitle}>
                    {isAm ? '* የግዴታ መረጃዎች' : '* Required fields'}
                  </span>
                </div>

                {submitError ? (
                  <ProblemAlert
                    error={submitError}
                    fallbackTitle={
                      isAm ? 'የስራ ጥያቄውን ማስቀመጥ አልተቻለም' : 'Unable to save job request'
                    }
                  />
                ) : null}

                {savedRequest && uploadError ? (
                  <div className={styles.partialRecoveryBox}>
                    <ProblemAlert
                      error={uploadError}
                      fallbackTitle={
                        isAm
                          ? 'ጥያቄው ተቀምጧል ነገር ግን አንዳንድ ፋይሎች አልተጫኑም'
                          : 'Request saved, but attachment upload failed'
                      }
                    />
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
                        to={`/customer/requests/${encodeURIComponent(savedRequest.id)}`}
                        className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                      >
                        {isAm ? 'ወደ ጥያቄው ይቀጥሉ' : 'Continue to Request Details'}
                      </Link>
                    </div>
                  </div>
                ) : null}

                {mode === 'create' ? (
                  <>
                    <Input
                      label={isAm ? 'የስራ ርዕስ ማጠቃለያ (አማራጭ)' : 'Job Title Summary (Optional)'}
                      placeholder={
                        isAm
                          ? 'ለምሳሌ፡ የኩሽና ማጠቢያ ቧንቧ ጥገና'
                          : 'e.g. Kitchen Sink Pipe Leak Repair'
                      }
                      value={summaryTitle}
                      disabled={Boolean(savedRequest)}
                      onChange={(e) => setSummaryTitle(e.target.value)}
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
                          disabled={Boolean(savedRequest)}
                          onChange={(e) => {
                            setSelectedRootId(e.target.value);
                            setSelectedSubcategoryId('');
                            setFieldErrors((prev) => ({ ...prev, categoryId: undefined }));
                          }}
                        >
                          {categories.map((cat) => (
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
                          disabled={Boolean(savedRequest) || activeSubcategories.length === 0}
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
                  </>
                ) : (
                  <div className={styles.field}>
                    <span className={styles.label}>
                      {isAm ? 'የተመረጠ ምድብ (የተቆለፈ)' : 'Service Category (Locked on Edit)'}
                    </span>
                    <div className={styles.lockedField}>
                      <span>{categoryDisplay}</span>
                      <Badge tone="neutral">{existingRequest?.status ?? 'DRAFT'}</Badge>
                    </div>
                  </div>
                )}

                <div className={styles.field}>
                  <div className={styles.labelRow}>
                    <label htmlFor={scopeId} className={styles.label}>
                      {isAm ? 'የስራ መግለጫ *' : 'Scope of Work / Description *'}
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
                    disabled={Boolean(savedRequest)}
                    maxLength={4000}
                    placeholder={
                      isAm
                        ? 'የሚያስፈልጉ ክፍሎችን፣ የችግሩን መጠን እና ልዩ ሁኔታዎችን ይግለጹ...'
                        : 'Be specific about parts, severity, and what needs to be repaired or installed...'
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

                <div className={styles.field}>
                  <span className={styles.label}>{isAm ? 'የችኮላ ደረጃ *' : 'Urgency Level *'}</span>
                  <div className={styles.urgencyGrid} role="radiogroup" aria-label="Urgency Level">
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
                          sub: isAm ? 'መደበኛ ቀጠሮ' : 'Standard schedule',
                        },
                        {
                          value: 'URGENT',
                          title: isAm ? 'አስቸኳይ' : 'Urgent',
                          sub: isAm ? 'በ24 ሰዓት ውስጥ' : 'Within 24 hours',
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
                          name="post-job-urgency"
                          value={opt.value}
                          checked={urgency === opt.value}
                          disabled={Boolean(savedRequest)}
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

                <div className={styles.threeColFields}>
                  <div className={styles.field}>
                    <label htmlFor={dateId} className={styles.label}>
                      {isAm ? 'የተመረጠ ቀን *' : 'Preferred Date *'}
                    </label>
                    <input
                      id={dateId}
                      type="date"
                      className={`${styles.select} ${
                        fieldErrors.preferredDate ? styles.invalidControl : ''
                      }`.trim()}
                      value={preferredDate}
                      disabled={Boolean(savedRequest)}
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
                      {isAm ? 'መጀመሪያ ሰዓት (አማራጭ)' : 'Preferred Start Time'}
                    </label>
                    <input
                      id={startTimeId}
                      type="time"
                      className={`${styles.select} ${
                        fieldErrors.timeWindow ? styles.invalidControl : ''
                      }`.trim()}
                      value={preferredStartTime}
                      disabled={Boolean(savedRequest)}
                      onChange={(e) => {
                        setPreferredStartTime(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, timeWindow: undefined }));
                      }}
                    />
                  </div>

                  <div className={styles.field}>
                    <label htmlFor={endTimeId} className={styles.label}>
                      {isAm ? 'መጨረሻ ሰዓት (አማራጭ)' : 'Preferred End Time'}
                    </label>
                    <input
                      id={endTimeId}
                      type="time"
                      className={`${styles.select} ${
                        fieldErrors.timeWindow ? styles.invalidControl : ''
                      }`.trim()}
                      value={preferredEndTime}
                      disabled={Boolean(savedRequest)}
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

                <div className={styles.twoColFields}>
                  <Input
                    label={isAm ? 'ዝቅተኛ በጀት (ETB)' : 'Minimum Budget (ETB)'}
                    inputMode="decimal"
                    placeholder="e.g. 600"
                    value={budgetMinRaw}
                    disabled={Boolean(savedRequest)}
                    error={fieldErrors.budgetMin}
                    hint={isAm ? 'የተገመተ የአገልግሎት በጀት' : 'Estimated service budget only'}
                    onChange={(e) => {
                      setBudgetMinRaw(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, budgetMin: undefined }));
                    }}
                  />
                  <Input
                    label={isAm ? 'ከፍተኛ በጀት (ETB)' : 'Maximum Budget (ETB)'}
                    inputMode="decimal"
                    placeholder="e.g. 1200"
                    value={budgetMaxRaw}
                    disabled={Boolean(savedRequest)}
                    error={fieldErrors.budgetMax}
                    hint={
                      isAm
                        ? 'ባለሙያዎች የራሳቸውን የዋጋ ሀሳብ ያቀርባሉ'
                        : 'Providers submit formal binding proposals with their own price'
                    }
                    onChange={(e) => {
                      setBudgetMaxRaw(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, budgetMax: undefined }));
                    }}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor={districtId} className={styles.label}>
                    {isAm ? 'የአገልግሎት አካባቢ / ክፍለ ከተማ *' : 'Service Area / Sub-city *'}
                  </label>
                  <select
                    id={districtId}
                    className={`${styles.select} ${
                      fieldErrors.generalArea ? styles.invalidControl : ''
                    }`.trim()}
                    value={generalArea}
                    disabled={Boolean(savedRequest)}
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
                        ? 'ትክክለኛ የመንገድ አድራሻ / ምልክት *'
                        : 'Exact Street Address / Landmark *'}
                    </label>
                    <input
                      id={exactLocId}
                      type="text"
                      className={`${styles.select} ${
                        fieldErrors.exactLocation ? styles.invalidControl : ''
                      }`.trim()}
                      value={exactLocation}
                      disabled={Boolean(savedRequest)}
                      maxLength={1000}
                      placeholder={
                        isAm
                          ? 'ለምሳሌ፡ ካሜሩን መንገድ፣ ቦሌ መድኃኒዓለም አጠገብ፣ ቤት 412'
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
                        ? 'ግላዊነት የተጠበቀ ነው፡ የመንገድ እና የቤት ቁጥር አድራሻዎ ሀሳብ ተቀብለው ቀጠሮ እስኪያረጋግጡ ድረስ በሕዝብ የስራ ሰሌዳ ላይ በጭራሽ አይታይም።'
                        : 'Privacy Guaranteed: Exact street address and house number remain strictly concealed from public job boards until you accept a proposal and confirm a booking.'}
                    </span>
                  </div>
                </div>

                <div className={styles.field}>
                  <label htmlFor={notesId} className={styles.label}>
                    {isAm
                      ? 'ተጨማሪ የመግቢያ ማስታወሻዎች (አማራጭ)'
                      : 'Additional Access Notes (Optional)'}
                  </label>
                  <textarea
                    id={notesId}
                    className={styles.textarea}
                    value={specialInstructions}
                    disabled={Boolean(savedRequest)}
                    maxLength={4000}
                    placeholder={
                      isAm
                        ? 'የግቢ መግቢያ ወይም የሰዓት ማስታወሻ...'
                        : 'e.g. Compound gate is brown metal. Call upon arrival.'
                    }
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                  />
                </div>

                <RequestAttachmentUploader
                  queuedFiles={queuedFiles}
                  uploadedAttachments={
                    savedRequest?.attachments ?? existingRequest?.attachments ?? []
                  }
                  language={language}
                  disabled={isSubmitting || isRetryingUploads}
                  onAddFiles={(files) => setQueuedFiles((prev) => [...prev, ...files])}
                  onRemoveQueuedFile={(id) =>
                    setQueuedFiles((prev) => prev.filter((item) => item.localId !== id))
                  }
                />

                <div className={styles.mobileSummaryStrip}>
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryKey}>{isAm ? 'ምድብ' : 'Category'}</span>
                    <span className={styles.summaryVal}>{categoryDisplay}</span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryKey}>
                      {isAm ? 'የተገመተ በጀት' : 'Budget Estimate'}
                    </span>
                    <span className={`${styles.summaryVal} lenny-tabular-nums`}>
                      {budgetSummaryText}
                    </span>
                  </div>
                </div>

                <div className={styles.formActions}>
                  <Link
                    to={
                      mode === 'edit' && existingRequest
                        ? `/customer/requests/${encodeURIComponent(existingRequest.id)}`
                        : '/customer/jobs'
                    }
                    className={getButtonClassName({ variant: 'ghost', size: 'md' })}
                  >
                    {isAm ? 'ሰርዝ' : 'Cancel'}
                  </Link>

                  {mode === 'create' ? (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        isLoading={isSubmitting && pendingNextRoute === 'detail'}
                        disabled={Boolean(savedRequest) || isSubmitting}
                        onClick={() => void submitJobForm('detail')}
                      >
                        {isAm ? 'እንደ ረቂቅ አስቀምጥ' : 'Save as Draft'}
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        isLoading={isSubmitting && pendingNextRoute === 'posting-fee'}
                        disabled={Boolean(savedRequest) || isSubmitting}
                      >
                        {isAm ? 'ወደ ማስታወቂያ ክፍያ ቀጥል' : 'Continue to Posting Fee'}
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      isLoading={isSubmitting}
                      disabled={Boolean(savedRequest) || isSubmitting}
                    >
                      {isAm ? 'ለውጦችን አስቀምጥ' : 'Save Changes'}
                    </Button>
                  )}
                </div>
              </form>
            </Card>
          </div>

          <aside className={styles.sideCol} aria-label="Live summary and posting overview">
            <Card padding="md">
              <h2 className={styles.sidebarTitle}>
                {isAm ? 'ቀጥታ ማጠቃለያ' : 'Live Summary'}
              </h2>

              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>{isAm ? 'ምድብ' : 'Category'}</span>
                <span className={styles.summaryVal}>{categoryDisplay}</span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>{isAm ? 'ቀን' : 'Preferred Date'}</span>
                <span className={`${styles.summaryVal} lenny-tabular-nums`}>
                  {preferredDate || (isAm ? 'ገና አልተመረጠም' : 'Not set')}
                </span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>{isAm ? 'ክፍለ ከተማ' : 'District'}</span>
                <span className={styles.summaryVal}>
                  {generalArea ? `${generalArea}, Addis Ababa` : isAm ? 'ገና አልተመረጠም' : 'Not set'}
                </span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>{isAm ? 'ችኮላ' : 'Urgency'}</span>
                <span className={styles.summaryVal}>{urgency}</span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>
                  {isAm ? 'የተገመተ የአገልግሎት በጀት' : 'Est. Service Budget'}
                </span>
                <span className={`${styles.summaryVal} lenny-tabular-nums`}>
                  {budgetSummaryText}
                </span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>{isAm ? 'ፋይሎች' : 'Attachments'}</span>
                <span className={`${styles.summaryVal} lenny-tabular-nums`}>
                  {queuedFiles.length + (existingRequest?.attachments.length ?? 0)}
                </span>
              </div>

              <div className={styles.sidebarDivider} />

              <p className={styles.sectionSubtitle}>
                {isAm
                  ? 'የአገልግሎት በጀትዎ አሁን አይከፈልም። ስራውን ወደ ባለሙያዎች ለማተም የማስታወቂያ ክፍያ ብቻ በቀጣዩ ገጽ ይታያል።'
                  : 'Your estimated service budget is not charged here. Only the platform posting fee is requested on the next step before publishing to eligible providers.'}
              </p>
            </Card>

            <Card padding="md">
              <h2 className={styles.sidebarTitle}>
                {isAm ? 'ቀጥሎ ምን ይሆናል?' : 'What Happens Next?'}
              </h2>
              <ol className={styles.stepList}>
                <li className={styles.stepItem}>
                  <span className={styles.stepNumber}>1</span>
                  <div>
                    <p className={styles.stepTitle}>
                      {isAm ? 'ረቂቅ እና የህትመት ጥያቄ' : 'Save Draft & Request Publication'}
                    </p>
                    <p className={styles.stepDesc}>
                      {isAm
                        ? 'ያልተከፈሉ ረቂቆች የግል ሆነው ይቆያሉ እና የባለሙያዎች ዝርዝር ላይ አይታዩም።'
                        : 'Unpaid drafts remain private and invisible on the provider job feed.'}
                    </p>
                  </div>
                </li>
                <li className={styles.stepItem}>
                  <span className={styles.stepNumber}>2</span>
                  <div>
                    <p className={styles.stepTitle}>
                      {isAm ? 'የማስታወቂያ ክፍያ ማረጋገጫ' : 'Posting Fee Verification'}
                    </p>
                    <p className={styles.stepDesc}>
                      {isAm
                        ? 'የማስታወቂያ ክፍያው በአገልጋዩ ሲረጋገጥ ስራው በOPEN ሁኔታ ይታተማል።'
                        : 'Once the server confirms your posting fee, your job opens to matching providers.'}
                    </p>
                  </div>
                </li>
                <li className={styles.stepItem}>
                  <span className={styles.stepNumber}>3</span>
                  <div>
                    <p className={styles.stepTitle}>
                      {isAm ? 'ተወዳዳሪ የዋጋ ሀሳቦችን ያነጻጽሩ' : 'Compare Provider Proposals'}
                    </p>
                    <p className={styles.stepDesc}>
                      {isAm
                        ? 'የተመረጡ ባለሙያዎች ግልጽ የETB ዋጋ እና የጊዜ ሰሌዳ ይልካሉ።'
                        : 'Eligible local professionals submit binding ETB proposals and timelines.'}
                    </p>
                  </div>
                </li>
                <li className={styles.stepItem}>
                  <span className={styles.stepNumber}>4</span>
                  <div>
                    <p className={styles.stepTitle}>
                      {isAm ? 'ቀጠሮ ያረጋግጡ' : 'Accept Proposal & Confirm Booking'}
                    </p>
                    <p className={styles.stepDesc}>
                      {isAm
                        ? 'ትክክለኛ አድራሻዎ የሚጋራው ቀጠሮ ሲረጋገጥ ብቻ ነው።'
                        : 'Exact address is shared only with your selected provider after confirmation.'}
                    </p>
                  </div>
                </li>
              </ol>
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}
