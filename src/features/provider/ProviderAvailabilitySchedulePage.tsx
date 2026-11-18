import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { formatEtb } from '@/api/money';
import type {
  AvailabilityRangeRequest,
  DayOfWeek,
  ProviderBookingResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import {
  applyPresetToDays,
  calculateWeeklyHours,
  DAY_LABELS,
  DAYS_OF_WEEK,
  formatWeeklyHours,
  SHIFT_PRESETS,
  sortAvailabilityRanges,
  toApiLocalTime,
  toInputTime,
  validateAvailabilityRanges,
  type ShiftPreset,
} from '@/features/onboarding/providerOnboardingUtils';
import { formatLocalTimeShort, formatProviderDateTime } from './providerFormatters';
import { createProviderWorkspaceService } from './providerWorkspaceService';
import styles from './ProviderWorkspace.module.css';

interface EditableRange extends AvailabilityRangeRequest {
  uid: string;
}

let seq = 1;
function nextUid(): string {
  seq += 1;
  return `avail-slot-${seq}`;
}

function toEditable(ranges: AvailabilityRangeRequest[]): EditableRange[] {
  return sortAvailabilityRanges(ranges).map((item) => ({ ...item, uid: nextUid() }));
}

const JS_WEEKDAY_TO_ENUM: readonly DayOfWeek[] = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

function getMonthCells(year: number, monthIndex: number) {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = firstDay.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: Array<{ date: Date; inMonth: boolean; isoDate: string }> = [];

  for (let i = 0; i < startOffset; i += 1) {
    const d = new Date(year, monthIndex, i - startOffset + 1);
    cells.push({
      date: d,
      inMonth: false,
      isoDate: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const d = new Date(year, monthIndex, day);
    cells.push({
      date: d,
      inMonth: true,
      isoDate: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    });
  }
  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1]!.date;
    const d = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
    cells.push({
      date: d,
      inMonth: false,
      isoDate: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    });
  }
  return cells;
}

/**
 * Provider Weekly Availability Manager (`/provider/availability`)
 * matching Figma Page 14 (`2130:5084`) and `docs/screens/provider/provider-availability-schedule.md`.
 * Reconciles monthly view strictly as a read-only projection of weekly template + confirmed Bookings.
 */
export function ProviderAvailabilitySchedulePage() {
  const { language } = useLanguage();
  const { httpClient } = useAuthSession();
  const service = useMemo(() => createProviderWorkspaceService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const [available, setAvailable] = useState(false);
  const [ranges, setRanges] = useState<EditableRange[]>([]);
  const [confirmedBookings, setConfirmedBookings] = useState<ProviderBookingResponse[]>([]);
  const [activePresetId, setActivePresetId] = useState<ShiftPreset['id'] | null>(null);
  const [previewMonth, setPreviewMonth] = useState(() => new Date(2026, 10, 1));

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<unknown>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [availabilityRes, bookingsRes] = await Promise.all([
          service.getAvailability(signal),
          service.listBookings({ status: 'CONFIRMED', page: 0, size: 20 }, signal),
        ]);
        if (signal?.aborted) return;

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
        setConfirmedBookings(bookingsRes.items);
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
    for (const r of ranges) set.add(r.dayOfWeek);
    return DAYS_OF_WEEK.filter((day) => set.has(day));
  }, [ranges]);

  const totalWeeklyHours = useMemo(() => calculateWeeklyHours(ranges), [ranges]);

  const monthCells = useMemo(
    () => getMonthCells(previewMonth.getFullYear(), previewMonth.getMonth()),
    [previewMonth],
  );

  const bookingsByDate = useMemo(() => {
    const map = new Map<string, ProviderBookingResponse[]>();
    for (const b of confirmedBookings) {
      const datePart = b.scheduledStart.slice(0, 10);
      const list = map.get(datePart) ?? [];
      list.push(b);
      map.set(datePart, list);
    }
    return map;
  }, [confirmedBookings]);

  const handleToggleDay = (day: DayOfWeek) => {
    setValidationError(null);
    setSaveError(null);
    setSaveNotice(null);
    setActivePresetId(null);

    const hasDay = ranges.some((r) => r.dayOfWeek === day);
    if (hasDay) {
      setRanges((prev) => prev.filter((r) => r.dayOfWeek !== day));
    } else {
      setRanges((prev) =>
        toEditable([...prev, { dayOfWeek: day, startTime: '08:00:00', endTime: '17:00:00' }]),
      );
    }
  };

  const handleApplyPreset = (preset: ShiftPreset) => {
    setValidationError(null);
    setSaveError(null);
    setSaveNotice(null);
    setActivePresetId(preset.id);
    setAvailable(true);
    setRanges(toEditable(applyPresetToDays(activeDays, preset)));
  };

  const handleAddIntervalForDay = (day: DayOfWeek) => {
    setValidationError(null);
    setSaveError(null);
    setSaveNotice(null);
    setActivePresetId(null);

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
    setSaveNotice(null);
    setActivePresetId(null);
    const trimmed = inputValue.trim();
    const nextValue = trimmed.length > 0 ? toApiLocalTime(trimmed) : '';
    setRanges((prev) =>
      prev.map((item) => (item.uid === uid ? { ...item, [field]: nextValue } : item)),
    );
  };

  const handleRemoveInterval = (uid: string) => {
    setValidationError(null);
    setSaveError(null);
    setSaveNotice(null);
    setActivePresetId(null);
    setRanges((prev) => prev.filter((item) => item.uid !== uid));
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setValidationError(null);
    setSaveError(null);
    setSaveNotice(null);

    if (ranges.some((r) => !r.startTime.trim() || !r.endTime.trim())) {
      setValidationError(
        isAm
          ? 'እባክዎ ለሁሉም የስራ ክፍተቶች የመጀመሪያ እና የመጨረሻ ሰዓት ያስገቡ።'
          : 'Please enter both start and end times for every availability interval.',
      );
      return;
    }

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
      const saved = await service.saveAvailability({
        available,
        ranges: payloadRanges,
      });
      setAvailable(saved.available);
      setRanges(
        toEditable(
          saved.ranges.map((r) => ({
            dayOfWeek: r.dayOfWeek,
            startTime: toApiLocalTime(r.startTime),
            endTime: toApiLocalTime(r.endTime),
          })),
        ),
      );
      setSaveNotice(
        isAm ? 'ሳምንታዊ የስራ ሰዓትዎ ተቀምጧል።' : 'Weekly availability saved.',
      );
    } catch (err) {
      setSaveError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const monthTitle = new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    month: 'long',
    year: 'numeric',
  }).format(previewMonth);

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link to="/provider/profile" className={styles.breadcrumbLink}>
            {isAm ? 'የእኔ መገለጫ' : 'My Profile'}
          </Link>
          <span aria-hidden="true">›</span>
          <span className={styles.breadcrumbCurrent}>
            {isAm ? 'የስራ ሰዓት' : 'Availability'}
          </span>
        </nav>

        {isLoading ? (
          <div
            className={styles.skeletonStack}
            role="status"
            aria-label="Loading weekly availability"
          >
            <Skeleton width="320px" height="40px" radius="md" />
            <div className={styles.kpiGrid3}>
              <Skeleton width="100%" height="92px" radius="lg" />
              <Skeleton width="100%" height="92px" radius="lg" />
              <Skeleton width="100%" height="92px" radius="lg" />
            </div>
            <Skeleton width="100%" height="360px" radius="lg" />
          </div>
        ) : loadError ? (
          <ProblemAlert
            error={loadError}
            fallbackTitle={
              isAm ? 'የስራ ሰዓት መረጃን መጫን አልተቻለም' : 'Unable to load availability schedule'
            }
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadData()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        ) : (
          <form onSubmit={(e) => void handleSave(e)} className={styles.formStack}>
            <header className={styles.headerRow}>
              <div className={styles.headerMain}>
                <div className={styles.titleRow}>
                  <h1 className={styles.pageTitle}>
                    {isAm ? 'ሳምንታዊ የስራ ሰዓት እና መርሐግብር' : 'Weekly Availability & Schedule'}
                  </h1>
                  <Badge tone="info">Addis Ababa (EAT, UTC+03:00)</Badge>
                </div>
                <p className={styles.pageSubtitle}>
                  {isAm
                    ? 'ሳምንታዊ የስራ ሰዓት ተደጋጋሚ የአዲስ አበባ መርሐግብር ነው፤ የተረጋገጡ ቀጠሮዎች ግን ቋሚ ግዴታ ናቸው።'
                    : 'Weekly availability is a recurring Addis Ababa template; confirmed Bookings remain binding.'}
                </p>
              </div>

              <div className={styles.headerActions}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={available}
                  aria-label={isAm ? 'ለአዲስ ስራ ዝግጁ ነኝ' : 'Available for New Work'}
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
                        ? 'ለአዲስ ስራ ክፍት'
                        : 'Available for New Work'
                      : isAm
                        ? 'ለጊዜው ዝግ'
                        : 'Unavailable'}
                  </span>
                </button>

                <Button type="submit" variant="primary" size="md" isLoading={isSaving}>
                  {isAm ? 'የስራ ሰዓትን አስቀምጥ' : 'Save Availability'}
                </Button>
              </div>
            </header>

            <>
              {/* 3 KPI Summary Cards */}
              <div className={styles.kpiGrid3}>
                <div className={styles.kpiCard}>
                  <div>
                    <p className={styles.kpiLabel}>
                      {isAm ? 'ንቁ የስራ ቀናት' : 'Active Working Days'}
                    </p>
                    <p className={styles.kpiValue}>
                      {isAm ? `${activeDays.length} ቀናት` : `${activeDays.length} Days`}
                    </p>
                  </div>
                  <Badge tone={activeDays.length > 0 ? 'success' : 'neutral'}>
                    {isAm ? 'ሳምንታዊ' : 'Weekly'}
                  </Badge>
                </div>

                <div className={styles.kpiCard}>
                  <div>
                    <p className={styles.kpiLabel}>
                      {isAm ? 'የሰዓት ክፍተቶች' : 'Weekly Time Slots'}
                    </p>
                    <p className={styles.kpiValue}>
                      {ranges.length} {isAm ? 'ክፍተቶች' : 'Slots'}
                    </p>
                    <p className={styles.kpiSub}>{formatWeeklyHours(totalWeeklyHours)}</p>
                  </div>
                  <Badge tone="info">{isAm ? 'በሳምንት' : 'Template'}</Badge>
                </div>

                <div className={styles.kpiCard}>
                  <div>
                    <p className={styles.kpiLabel}>
                      {isAm ? 'የተረጋገጡ ቀጠሮዎች' : 'Confirmed Bookings'}
                    </p>
                    <p className={styles.kpiValue}>{confirmedBookings.length}</p>
                    <p className={styles.kpiSub}>
                      {isAm ? 'ቋሚ እና የተጠበቁ' : 'Locked commitments'}
                    </p>
                  </div>
                  <Badge tone="brand">{isAm ? 'ተጠብቋል' : 'Protected'}</Badge>
                </div>
              </div>

              {saveError ? <ProblemAlert error={saveError} /> : null}
              {validationError ? (
                <div className={styles.dangerBanner} role="alert">
                  {validationError}
                </div>
              ) : null}
              {saveNotice ? (
                <div className={styles.successBanner} role="status">
                  <span>{saveNotice}</span>
                </div>
              ) : null}

              {/* 8 / 4 Split */}
              <div className={styles.availabilityGrid8_4}>
                <div className={styles.mainColumn}>
                  <Card padding="lg">
                    <div className={styles.formStack}>
                      <div>
                        <h2 className={styles.sectionHeading}>
                          {isAm ? 'ሳምንታዊ የስራ ቀናት እና ሰዓቶች' : 'Weekly Operating Template'}
                        </h2>
                        <p className={styles.sectionSubtext}>
                          {isAm
                            ? 'ተደራራቢ ያልሆኑ የሰዓት ክፍተቶችን ያዘጋጁ (እስከ 100 ክፍተቶች)።'
                            : 'Configure non-overlapping Addis Ababa time windows (max 100 intervals).'}
                        </p>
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
                              <span>{isAm ? label.shortAm : label.shortEn}</span>
                              <span>{isOn ? (isAm ? 'ንቁ' : 'On') : isAm ? 'ዝግ' : 'Off'}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className={styles.presetGrid}>
                        {SHIFT_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            className={`${styles.presetBtn} ${
                              activePresetId === preset.id ? styles.presetBtnActive : ''
                            }`.trim()}
                            onClick={() => handleApplyPreset(preset)}
                          >
                            <span className={styles.fieldLabel}>
                              {isAm ? preset.titleAm : preset.titleEn}
                            </span>
                            <span className={styles.wellValue}>{preset.windowLabel}</span>
                          </button>
                        ))}
                      </div>

                      {activeDays.length === 0 ? (
                        <EmptyState
                          title={isAm ? 'ምንም የስራ ቀን አልተመረጠም' : 'No weekly days selected'}
                          description={
                            isAm
                              ? 'ከላይ ቀናትን ይምረጡ ወይም ፈጣን የፈረቃ አማራጭ ይጠቀሙ።'
                              : 'Toggle weekdays above or click a shift preset to add weekly hours.'
                          }
                        />
                      ) : (
                        <div className={styles.formStack}>
                          {activeDays.map((day) => {
                            const dayRanges = ranges.filter((r) => r.dayOfWeek === day);
                            const label = DAY_LABELS[day];
                            const dayName = isAm ? label.fullAm : label.fullEn;
                            return (
                              <div key={day} className={styles.dayRowCard}>
                                <div className={styles.dayRowHeader}>
                                  <span className={styles.cardTitle}>{dayName}</span>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleAddIntervalForDay(day)}
                                  >
                                    {isAm ? '+ ሰዓት ጨምር' : '+ Add Interval'}
                                  </Button>
                                </div>

                                <div className={styles.formStack}>
                                  {dayRanges.map((item, idx) => (
                                    <div key={item.uid} className={styles.intervalRow}>
                                      <label className={styles.fieldGroup}>
                                        <span className={styles.fieldLabel}>
                                          {dayName}{' '}
                                          {isAm ? `መጀመሪያ ${idx + 1}` : `Start ${idx + 1}`}
                                        </span>
                                        <input
                                          type="time"
                                          className={styles.timeInput}
                                          value={item.startTime ? toInputTime(item.startTime) : ''}
                                          onChange={(e) =>
                                            handleUpdateInterval(
                                              item.uid,
                                              'startTime',
                                              e.target.value,
                                            )
                                          }
                                        />
                                      </label>
                                      <label className={styles.fieldGroup}>
                                        <span className={styles.fieldLabel}>
                                          {dayName}{' '}
                                          {isAm ? `መጨረሻ ${idx + 1}` : `End ${idx + 1}`}
                                        </span>
                                        <input
                                          type="time"
                                          className={styles.timeInput}
                                          value={item.endTime ? toInputTime(item.endTime) : ''}
                                          onChange={(e) =>
                                            handleUpdateInterval(
                                              item.uid,
                                              'endTime',
                                              e.target.value,
                                            )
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
                  </Card>

                  {/* Read-only Monthly Calendar Projection */}
                  <Card padding="lg">
                    <div className={styles.formStack}>
                      <div className={styles.calendarHeaderRow}>
                        <div>
                          <h2 className={styles.sectionHeading}>
                            {isAm
                              ? 'ወርሃዊ የመርሐግብር ቅድመ-እይታ (ለንባብ ብቻ)'
                              : 'Monthly Schedule Preview (Read-Only Projection)'}
                          </h2>
                          <p className={styles.sectionSubtext}>
                            {isAm
                              ? 'ከሳምንታዊ ሰዓትዎ እና ከተረጋገጡ ቀጠሮዎች በቀጥታ የተሰላ እይታ።'
                              : 'Derived automatically from your weekly template and confirmed Bookings.'}
                          </p>
                        </div>
                        <div className={styles.cardActions}>
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label="Previous month"
                            onClick={() =>
                              setPreviewMonth(
                                (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1),
                              )
                            }
                          >
                            ‹
                          </Button>
                          <span className={styles.cardTitle}>{monthTitle}</span>
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label="Next month"
                            onClick={() =>
                              setPreviewMonth(
                                (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1),
                              )
                            }
                          >
                            ›
                          </Button>
                        </div>
                      </div>

                      <div className={styles.calendarGrid}>
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((wd) => (
                          <div key={wd} className={styles.calendarWeekday}>
                            {wd}
                          </div>
                        ))}
                        {monthCells.map((cell) => {
                          const enumDay = JS_WEEKDAY_TO_ENUM[cell.date.getDay()]!;
                          const daySlots = available
                            ? ranges.filter((r) => r.dayOfWeek === enumDay)
                            : [];
                          const dayBookings = bookingsByDate.get(cell.isoDate) ?? [];
                          return (
                            <div
                              key={cell.isoDate}
                              className={`${styles.calendarDayCell} ${
                                !cell.inMonth ? styles.calendarDayMuted : ''
                              }`.trim()}
                            >
                              <span className={styles.calendarDayNum}>{cell.date.getDate()}</span>
                              {dayBookings.length > 0 ? (
                                <span className={styles.calendarBookedPill}>
                                  {dayBookings.length} Booked
                                </span>
                              ) : null}
                              {daySlots.length > 0 ? (
                                <span className={styles.calendarSlotPill}>
                                  {formatLocalTimeShort(daySlots[0]!.startTime)}
                                </span>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </Card>
                </div>

                {/* Right Sidebar: Confirmed Bookings Safeguard */}
                <aside className={styles.stickySidebar}>
                  <Card padding="lg">
                    <div className={styles.formStack}>
                      <div className={styles.cardTopRow}>
                        <h2 className={styles.cardTitle}>
                          {isAm ? 'የተረጋገጡ ቀጠሮዎች' : 'Confirmed Bookings'}
                        </h2>
                        <Badge tone="brand">{isAm ? 'ተጠብቋል' : 'Protected'}</Badge>
                      </div>

                      <p className={styles.sectionSubtext}>
                        {isAm
                          ? 'ሳምንታዊ ሰዓትዎን መቀየር የተረጋገጡ ቀጠሮዎችን አይሰርዝም ወይም አይተካም።'
                          : 'Editing your weekly template never overwrites or cancels confirmed Bookings.'}
                      </p>

                      {confirmedBookings.length === 0 ? (
                        <EmptyState
                          title={isAm ? 'ምንም የተረጋገጡ ቀጠሮዎች የሉም' : 'No upcoming confirmed bookings'}
                          description={
                            isAm
                              ? 'ደንበኞች ሀሳብዎን ሲቀበሉ የተያዙ ቀጠሮዎች እዚህ ይታያሉ።'
                              : 'Confirmed bookings will appear here so you can plan your weekly hours.'
                          }
                        />
                      ) : (
                        <div className={styles.formStack}>
                          {confirmedBookings.map((booking) => (
                            <div key={booking.id} className={styles.infoWell}>
                              <div className={styles.cardTopRow}>
                                <span className={styles.fieldLabel}>{booking.description}</span>
                                <Badge tone="success">{booking.status}</Badge>
                              </div>
                              <span className={styles.wellValue}>
                                {formatProviderDateTime(booking.scheduledStart, isAm)}
                              </span>
                              <div className={styles.cardTopRow}>
                                <span className={styles.wellHint}>{booking.generalArea}</span>
                                <span className={styles.wellPrice}>
                                  {formatEtb(booking.agreedPrice, booking.currency)}
                                </span>
                              </div>
                              <Link
                                to={`/provider/bookings/${encodeURIComponent(booking.id)}`}
                                className={styles.sectionLink}
                              >
                                {isAm ? 'ቀጠሮ ይመልከቱ →' : 'View Booking →'}
                              </Link>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </Card>
                </aside>
              </div>
            </>
          </form>
        )}
      </div>
    </div>
  );
}
