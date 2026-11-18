import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type {
  AvailabilityRangeRequest,
  DayOfWeek,
  ProviderOnboardingStatusResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  getButtonClassName,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { ProviderOnboardingStepper } from './components/ProviderOnboardingStepper';
import { createProviderOnboardingService } from './providerOnboardingService';
import {
  applyPresetToDays,
  calculateWeeklyHours,
  DAY_LABELS,
  DAYS_OF_WEEK,
  DEFAULT_PRESET_DAYS,
  formatWeeklyHours,
  SHIFT_PRESETS,
  sortAvailabilityRanges,
  toApiLocalTime,
  toInputTime,
  validateAvailabilityRanges,
  type ShiftPreset,
} from './providerOnboardingUtils';
import styles from './ProviderOnboarding.module.css';

interface EditableRange extends AvailabilityRangeRequest {
  uid: string;
}

let rangeUidSeq = 1;
function nextUid(): string {
  rangeUidSeq += 1;
  return `range-${rangeUidSeq}`;
}

function toEditable(ranges: AvailabilityRangeRequest[]): EditableRange[] {
  return sortAvailabilityRanges(ranges).map((r) => ({ ...r, uid: nextUid() }));
}

/**
 * Step 3 of 4 — Provider Availability Setup (`/provider/onboarding/availability`)
 * matching Figma `2130:8581` (`Page 22: Provider Availability Setup — LENNY Web`), strictly scoped
 * to weekly recurring `available` + `ranges[]` in EAT (`UTC+03:00`).
 */
export function ProviderAvailabilitySetupPage() {
  const { language } = useLanguage();
  const { httpClient } = useAuthSession();
  const navigate = useNavigate();
  const isAm = language === 'AM';

  const service = useMemo(() => createProviderOnboardingService(httpClient), [httpClient]);

  const [onboarding, setOnboarding] = useState<ProviderOnboardingStatusResponse | null>(null);
  const [available, setAvailable] = useState(false);
  const [ranges, setRanges] = useState<EditableRange[]>([]);
  const [activePresetId, setActivePresetId] = useState<ShiftPreset['id'] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<unknown>(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [onboardingRes, availabilityRes] = await Promise.all([
          service.getProviderOnboardingStatus(signal),
          service.getAvailability(signal),
        ]);
        if (signal?.aborted) return;

        setOnboarding(onboardingRes);
        setAvailable(availabilityRes.available);
        setRanges(
          toEditable(
            availabilityRes.ranges.map((r) => ({
              dayOfWeek: r.dayOfWeek,
              startTime: toApiLocalTime(r.startTime),
              endTime: toApiLocalTime(r.endTime),
            })),
          ),
        );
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

  const activeDays = useMemo(() => {
    const set = new Set<DayOfWeek>();
    for (const r of ranges) {
      set.add(r.dayOfWeek);
    }
    return DAYS_OF_WEEK.filter((day) => set.has(day));
  }, [ranges]);

  const totalWeeklyHours = useMemo(() => calculateWeeklyHours(ranges), [ranges]);

  const handleToggleDay = (day: DayOfWeek) => {
    setValidationError(null);
    setSaveError(null);
    setActivePresetId(null);

    const hasDay = ranges.some((r) => r.dayOfWeek === day);
    if (hasDay) {
      setRanges((prev) => prev.filter((r) => r.dayOfWeek !== day));
    } else {
      setAvailable(true);
      setRanges((prev) =>
        toEditable([...prev, { dayOfWeek: day, startTime: '08:00:00', endTime: '17:00:00' }]),
      );
    }
  };

  const handleApplyPreset = (preset: ShiftPreset) => {
    setValidationError(null);
    setSaveError(null);
    setActivePresetId(preset.id);
    setAvailable(true);
    const applied = applyPresetToDays(activeDays, preset);
    setRanges(toEditable(applied));
  };

  const handleResetDefault = () => {
    setValidationError(null);
    setSaveError(null);
    const standard = SHIFT_PRESETS[0]!;
    setActivePresetId(standard.id);
    setAvailable(true);
    setRanges(toEditable(applyPresetToDays([...DEFAULT_PRESET_DAYS], standard)));
  };

  const handleAddIntervalForDay = (day: DayOfWeek) => {
    setValidationError(null);
    setSaveError(null);
    setActivePresetId(null);
    setAvailable(true);

    const dayRanges = ranges.filter((r) => r.dayOfWeek === day);
    const last = dayRanges[dayRanges.length - 1];
    const nextStart = last && last.endTime < '17:00:00' ? last.endTime : '13:00:00';
    const nextEnd = nextStart < '18:00:00' ? '18:00:00' : '20:00:00';

    setRanges((prev) =>
      toEditable([...prev, { dayOfWeek: day, startTime: nextStart, endTime: nextEnd }]),
    );
  };

  const handleUpdateInterval = (
    uid: string,
    field: 'startTime' | 'endTime',
    inputValue: string,
  ) => {
    setValidationError(null);
    setSaveError(null);
    setActivePresetId(null);
    const normalized = toApiLocalTime(inputValue);
    setRanges((prev) =>
      prev.map((item) => (item.uid === uid ? { ...item, [field]: normalized } : item)),
    );
  };

  const handleRemoveInterval = (uid: string) => {
    setValidationError(null);
    setSaveError(null);
    setActivePresetId(null);
    setRanges((prev) => prev.filter((item) => item.uid !== uid));
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setValidationError(null);
    setSaveError(null);

    const payloadRanges: AvailabilityRangeRequest[] = sortAvailabilityRanges(
      ranges.map(({ dayOfWeek, startTime, endTime }) => ({
        dayOfWeek,
        startTime: toApiLocalTime(startTime),
        endTime: toApiLocalTime(endTime),
      })),
    );

    const errorMessage = validateAvailabilityRanges(payloadRanges, isAm);
    if (errorMessage) {
      setValidationError(errorMessage);
      return;
    }

    setIsSaving(true);
    try {
      await service.saveAvailability({
        available,
        ranges: payloadRanges,
      });
      navigate('/onboarding/complete');
    } catch (err) {
      setSaveError(err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper960}`}>
        <ProviderOnboardingStepper
          activeStep={3}
          setupComplete={onboarding?.setupComplete ?? false}
          verificationStatus={onboarding?.verificationStatus ?? 'PENDING'}
          marketplaceEligible={onboarding?.marketplaceEligible ?? false}
          isAm={isAm}
          title={isAm ? 'የመጀመሪያ የስራ ሰዓትዎን ያዘጋጁ' : 'Set Your Initial Availability'}
          subtitle={
            isAm
              ? 'ሳምንታዊ የስራ ቀናትዎን እና ሰዓቶችዎን በአዲስ አበባ የሰዓት አቆጣጠር (EAT, UTC+03:00) ያዋቅሩ።'
              : 'Configure your standard weekly operating hours in Addis Ababa local time (EAT, UTC+03:00).'
          }
          headerAction={
            <Button size="sm" variant="secondary" onClick={handleResetDefault}>
              {isAm ? 'ወደ መደበኛ መልስ' : 'Reset to Default'}
            </Button>
          }
        />

        {isLoading ? (
          <Card padding="lg">
            <div
              className={styles.skeletonStack}
              role="status"
              aria-label="Loading availability setup"
            >
              <Skeleton width="48%" height="28px" radius="sm" />
              <Skeleton width="100%" height="84px" radius="lg" />
              <Skeleton width="100%" height="140px" radius="lg" />
            </div>
          </Card>
        ) : loadError ? (
          <ProblemAlert
            error={loadError}
            fallbackTitle={
              isAm ? 'የስራ ሰዓት መረጃን መጫን አልተቻለም' : 'Unable to load weekly availability'
            }
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadData()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        ) : (
          <form onSubmit={(e) => void handleSave(e)} className={styles.sectionStack}>
            <Card padding="lg" className={styles.sectionStack}>
              {/* Master Switch + Timezone */}
              <div className={styles.switchRow}>
                <div>
                  <h2 className={styles.sectionTitle}>
                    {isAm ? 'ሳምንታዊ መደበኛ የስራ ሰዓት' : 'Weekly Operating Hours'}
                  </h2>
                  <p className={styles.sectionSubtitle}>
                    {isAm
                      ? 'ሳምንታዊ የስራ ሰዓት ለደንበኞች መመሪያ ሆኖ ያገለግላል፤ የተረጋገጡ ቀጠሮዎች በተናጠል ይረጋገጣሉ።'
                      : 'Weekly availability guides customer discovery. Exact booking conflicts are rechecked at confirmation.'}
                  </p>
                </div>

                <div className={styles.switchControls}>
                  <Badge tone="info">EAT (UTC+03:00)</Badge>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={available}
                    className={`${styles.switchButton} ${
                      available ? styles.switchButtonOn : ''
                    }`.trim()}
                    onClick={() => setAvailable((prev) => !prev)}
                  >
                    <span className={styles.switchTrack} aria-hidden="true">
                      <span className={styles.switchThumb} />
                    </span>
                    <span>
                      {available
                        ? isAm
                          ? 'ጥያቄዎችን ለመቀበል ዝግጁ ነኝ'
                          : 'Available to Receive Requests'
                        : isAm
                          ? 'ለጊዜው ዝግ ነኝ'
                          : 'Currently Unavailable'}
                    </span>
                  </button>
                </div>
              </div>

              {saveError ? <ProblemAlert error={saveError} /> : null}
              {validationError ? (
                <div className={`${styles.statusBanner} ${styles.statusDanger}`} role="alert">
                  <p className={styles.statusBannerTitle}>{validationError}</p>
                </div>
              ) : null}

              {/* Weekly Working Days Grid */}
              <div className={styles.selectField}>
                <div className={styles.labelBadgeRow}>
                  <span className={styles.fieldLabel}>
                    {isAm ? 'ሳምንታዊ የስራ ቀናት' : 'Weekly Working Days'}
                  </span>
                  <Badge tone={activeDays.length > 0 ? 'success' : 'neutral'}>
                    {isAm ? `${activeDays.length} ቀናት ንቁ` : `${activeDays.length} Days Active`}
                  </Badge>
                </div>

                <div className={styles.dayTogglesGrid}>
                  {DAYS_OF_WEEK.map((day) => {
                    const isOn = activeDays.includes(day);
                    const label = DAY_LABELS[day];
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={isOn}
                        aria-label={`${isAm ? label.fullAm : label.fullEn}: ${isOn ? 'On' : 'Off'}`}
                        className={`${styles.dayToggleBtn} ${
                          isOn ? styles.dayToggleBtnActive : ''
                        }`.trim()}
                        onClick={() => handleToggleDay(day)}
                      >
                        <span className={styles.dayToggleShort}>
                          {isAm ? label.shortAm : label.shortEn}
                        </span>
                        <span className={styles.dayToggleState}>
                          {isOn ? (isAm ? 'ንቁ' : 'On') : isAm ? 'ዝግ' : 'Off'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Shift Presets */}
              <div className={styles.selectField}>
                <div className={styles.labelBadgeRow}>
                  <span className={styles.fieldLabel}>
                    {isAm ? 'ፈጣን የፈረቃ አማራጮች (ለተመረጡ ቀናት)' : 'Quick Shift Presets'}
                  </span>
                  <span className={styles.fieldHint}>
                    {isAm
                      ? 'በተመረጡ ቀናት (ወይም ሰኞ–አርብ) ላይ ይተገበራል'
                      : 'Applies to active days (or Mon–Fri if none active)'}
                  </span>
                </div>

                <div className={styles.presetCardsGrid}>
                  {SHIFT_PRESETS.map((preset) => {
                    const isSelected = activePresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        className={`${styles.presetCardBtn} ${
                          isSelected ? styles.presetCardBtnActive : ''
                        }`.trim()}
                        onClick={() => handleApplyPreset(preset)}
                      >
                        <span className={styles.presetCardTitle}>
                          {isAm ? preset.titleAm : preset.titleEn}
                        </span>
                        <span className={styles.presetCardWindow}>{preset.windowLabel}</span>
                        <span className={styles.presetCardSub}>
                          {isAm ? preset.subtitleAm : preset.subtitleEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Per-day Time Intervals */}
              <div className={styles.selectField}>
                <span className={styles.fieldLabel}>
                  {isAm ? 'የእያንዳንዱ ቀን የስራ ሰዓት' : 'Per-Day Working Intervals'}
                </span>

                {activeDays.length === 0 ? (
                  <EmptyState
                    title={isAm ? 'ምንም የስራ ቀን አልተመረጠም' : 'No working days configured'}
                    description={
                      isAm
                        ? 'ቀናትን ከላይ ይምረጡ ወይም ከፈጣን የፈረቃ አማራጮች አንዱን ይጫኑ።'
                        : 'Select days above or apply a Quick Shift Preset to populate your weekly hours.'
                    }
                  />
                ) : (
                  <div className={styles.dayIntervalsList}>
                    {activeDays.map((day) => {
                      const dayRanges = ranges.filter((r) => r.dayOfWeek === day);
                      const label = DAY_LABELS[day];
                      const dayName = isAm ? label.fullAm : label.fullEn;
                      return (
                        <div key={day} className={styles.dayRowCard}>
                          <div className={styles.dayRowHeader}>
                            <span className={styles.dayRowTitle}>{dayName}</span>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleAddIntervalForDay(day)}
                            >
                              {isAm ? '+ ሰዓት ጨምር' : '+ Add Interval'}
                            </Button>
                          </div>

                          <div className={styles.intervalRows}>
                            {dayRanges.map((item, idx) => (
                              <div key={item.uid} className={styles.intervalRow}>
                                <label className={styles.selectField}>
                                  <span className={styles.fieldLabel}>
                                    {dayName} {isAm ? `መጀመሪያ ${idx + 1}` : `Start ${idx + 1}`}
                                  </span>
                                  <input
                                    type="time"
                                    className={styles.timeInput}
                                    value={toInputTime(item.startTime)}
                                    onChange={(e) =>
                                      handleUpdateInterval(item.uid, 'startTime', e.target.value)
                                    }
                                  />
                                </label>
                                <label className={styles.selectField}>
                                  <span className={styles.fieldLabel}>
                                    {dayName} {isAm ? `መጨረሻ ${idx + 1}` : `End ${idx + 1}`}
                                  </span>
                                  <input
                                    type="time"
                                    className={styles.timeInput}
                                    value={toInputTime(item.endTime)}
                                    onChange={(e) =>
                                      handleUpdateInterval(item.uid, 'endTime', e.target.value)
                                    }
                                  />
                                </label>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Remove ${dayName} interval ${idx + 1}`}
                                  onClick={() => handleRemoveInterval(item.uid)}
                                >
                                  {isAm ? 'አስወግድ' : 'Remove'}
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Live Summary Bar */}
              <div className={styles.availabilitySummaryBar}>
                <div className={styles.summaryStatGroup}>
                  <div>
                    <span className={styles.summaryStatValue}>
                      {isAm ? `${activeDays.length} ቀናት` : `${activeDays.length} Days`}
                    </span>
                    <span className={styles.summaryStatLabel}>
                      {isAm ? 'በሳምንት ንቁ ቀናት' : 'Active per week'}
                    </span>
                  </div>
                  <div>
                    <span className={styles.summaryStatValue}>
                      {formatWeeklyHours(totalWeeklyHours)}
                    </span>
                    <span className={styles.summaryStatLabel}>
                      {isAm ? 'ጠቅላላ ሳምንታዊ ሰዓት' : 'Total weekly hours'}
                    </span>
                  </div>
                  <div>
                    <span className={styles.summaryStatValue}>
                      {available
                        ? isAm
                          ? 'ክፍት'
                          : 'Accepting Requests'
                        : isAm
                          ? 'ዝግ'
                          : 'Paused'}
                    </span>
                    <span className={styles.summaryStatLabel}>
                      {isAm ? 'የአሁኑ ሁኔታ' : 'Discovery availability'}
                    </span>
                  </div>
                </div>
              </div>

              <div className={styles.footerActions}>
                <Link
                  to="/provider/onboarding/verification"
                  className={getButtonClassName({ variant: 'ghost', size: 'md' })}
                >
                  {isAm ? '← ተመለስ' : '← Back'}
                </Link>
                <div className={styles.footerRightGroup}>
                  <Link
                    to="/onboarding/complete"
                    className={getButtonClassName({ variant: 'secondary', size: 'md' })}
                  >
                    {isAm ? 'የስራ ሰዓትን በኋላ አዘጋጅ' : 'Set Availability Later'}
                  </Link>
                  <Button type="submit" variant="primary" size="md" isLoading={isSaving}>
                    {isAm ? 'አስቀምጥ እና ዝግጅቱን አጠናቅቅ →' : 'Save & Complete Setup →'}
                  </Button>
                </div>
              </div>
            </Card>
          </form>
        )}
      </div>
    </div>
  );
}
