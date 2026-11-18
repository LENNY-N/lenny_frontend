import type {
  AvailabilityRangeRequest,
  DayOfWeek,
  DistrictResponse,
} from '@/api/types';

export const DAYS_OF_WEEK: readonly DayOfWeek[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const;

export const DEFAULT_PRESET_DAYS: readonly DayOfWeek[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
] as const;

export interface DayLabelInfo {
  shortEn: string;
  shortAm: string;
  fullEn: string;
  fullAm: string;
}

export const DAY_LABELS: Record<DayOfWeek, DayLabelInfo> = {
  MONDAY: { shortEn: 'Mon', shortAm: 'ሰኞ', fullEn: 'Monday', fullAm: 'ሰኞ' },
  TUESDAY: { shortEn: 'Tue', shortAm: 'ማክ', fullEn: 'Tuesday', fullAm: 'ማክሰኞ' },
  WEDNESDAY: { shortEn: 'Wed', shortAm: 'ረቡ', fullEn: 'Wednesday', fullAm: 'ረቡዕ' },
  THURSDAY: { shortEn: 'Thu', shortAm: 'ሐሙ', fullEn: 'Thursday', fullAm: 'ሐሙስ' },
  FRIDAY: { shortEn: 'Fri', shortAm: 'አር', fullEn: 'Friday', fullAm: 'አርብ' },
  SATURDAY: { shortEn: 'Sat', shortAm: 'ቅዳ', fullEn: 'Saturday', fullAm: 'ቅዳሜ' },
  SUNDAY: { shortEn: 'Sun', shortAm: 'እሁ', fullEn: 'Sunday', fullAm: 'እሁድ' },
};

export interface ShiftPreset {
  id: 'STANDARD' | 'MORNING' | 'AFTERNOON';
  startTime: string;
  endTime: string;
  titleEn: string;
  titleAm: string;
  windowLabel: string;
  subtitleEn: string;
  subtitleAm: string;
}

export const SHIFT_PRESETS: readonly ShiftPreset[] = [
  {
    id: 'STANDARD',
    startTime: '08:00:00',
    endTime: '17:00:00',
    titleEn: 'Standard Shift',
    titleAm: 'መደበኛ ፈረቃ',
    windowLabel: '8:00 AM – 5:00 PM',
    subtitleEn: 'Full 8 hrs shift + 1 hr break',
    subtitleAm: 'ሙሉ 8 ሰዓት + 1 ሰዓት እረፍት',
  },
  {
    id: 'MORNING',
    startTime: '08:00:00',
    endTime: '13:00:00',
    titleEn: 'Morning Shift',
    titleAm: 'የጠዋት ፈረቃ',
    windowLabel: '8:00 AM – 1:00 PM',
    subtitleEn: '5 hrs morning window',
    subtitleAm: 'የ5 ሰዓት የጠዋት መስኮት',
  },
  {
    id: 'AFTERNOON',
    startTime: '13:00:00',
    endTime: '18:00:00',
    titleEn: 'Afternoon Shift',
    titleAm: 'የከሰዓት ፈረቃ',
    windowLabel: '1:00 PM – 6:00 PM',
    subtitleEn: '5 hrs afternoon window',
    subtitleAm: 'የ5 ሰዓት የከሰዓት መስኮት',
  },
];

/** Normalizes API local time (`HH:mm:ss` or `HH:mm`) into `<input type="time">` `HH:mm`. */
export function toInputTime(localTime: string): string {
  const parts = localTime.split(':');
  const hh = (parts[0] ?? '08').padStart(2, '0');
  const mm = (parts[1] ?? '00').padStart(2, '0');
  return `${hh}:${mm}`;
}

/** Normalizes `<input type="time">` value (`HH:mm`) into OpenAPI `HH:mm:ss`. */
export function toApiLocalTime(inputTime: string): string {
  const parts = inputTime.trim().split(':');
  const hh = (parts[0] ?? '00').padStart(2, '0');
  const mm = (parts[1] ?? '00').padStart(2, '0');
  const ss = (parts[2] ?? '00').padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function timeToMinutes(value: string): number {
  const parts = value.split(':');
  const hh = Number.parseInt(parts[0] ?? '0', 10);
  const mm = Number.parseInt(parts[1] ?? '0', 10);
  const ss = Number.parseInt(parts[2] ?? '0', 10);
  if (Number.isNaN(hh) || Number.isNaN(mm) || Number.isNaN(ss)) {
    return Number.NaN;
  }
  return hh * 60 + mm + ss / 60;
}

export function sortAvailabilityRanges(
  ranges: AvailabilityRangeRequest[],
): AvailabilityRangeRequest[] {
  return [...ranges].sort((a, b) => {
    const dayDiff = DAYS_OF_WEEK.indexOf(a.dayOfWeek) - DAYS_OF_WEEK.indexOf(b.dayOfWeek);
    if (dayDiff !== 0) return dayDiff;
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  });
}

/**
 * Applies a quick shift preset across active days (or Mon–Fri if no days are currently active).
 */
export function applyPresetToDays(
  activeDays: DayOfWeek[],
  preset: ShiftPreset,
): AvailabilityRangeRequest[] {
  const targetDays =
    activeDays.length > 0
      ? DAYS_OF_WEEK.filter((day) => activeDays.includes(day))
      : [...DEFAULT_PRESET_DAYS];

  return targetDays.map((dayOfWeek) => ({
    dayOfWeek,
    startTime: preset.startTime,
    endTime: preset.endTime,
  }));
}

/**
 * Validates that all availability intervals have `startTime < endTime` and do not overlap
 * within the same day of week (adjacent half-open intervals like `08:00–12:00` and `12:00–17:00` are valid).
 */
export function validateAvailabilityRanges(
  ranges: AvailabilityRangeRequest[],
  isAm: boolean,
): string | null {
  if (ranges.length > 100) {
    return isAm
      ? 'ከ100 በላይ የሰዓት ክፍተቶችን ማስገባት አይቻልም።'
      : 'You can define up to 100 weekly availability intervals.';
  }

  const byDay = new Map<DayOfWeek, AvailabilityRangeRequest[]>();
  for (const range of ranges) {
    const startMins = timeToMinutes(range.startTime);
    const endMins = timeToMinutes(range.endTime);
    if (Number.isNaN(startMins) || Number.isNaN(endMins) || startMins >= endMins) {
      const dayName = isAm ? DAY_LABELS[range.dayOfWeek].fullAm : DAY_LABELS[range.dayOfWeek].fullEn;
      return isAm
        ? `${dayName} ላይ የመጀመሪያው ሰዓት ከመጨረሻው ሰዓት በፊት መሆን አለበት።`
        : `${dayName}: Start time must be strictly before end time.`;
    }
    const existing = byDay.get(range.dayOfWeek) ?? [];
    existing.push(range);
    byDay.set(range.dayOfWeek, existing);
  }

  for (const [day, dayRanges] of byDay.entries()) {
    const sorted = [...dayRanges].sort(
      (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime),
    );
    for (let i = 1; i < sorted.length; i += 1) {
      const prevEnd = timeToMinutes(sorted[i - 1]!.endTime);
      const currStart = timeToMinutes(sorted[i]!.startTime);
      if (currStart < prevEnd) {
        const dayName = isAm ? DAY_LABELS[day].fullAm : DAY_LABELS[day].fullEn;
        return isAm
          ? `${dayName} ላይ የተደራረቡ የሰዓት ክፍተቶች አሉ።`
          : `${dayName}: Availability intervals must not overlap.`;
      }
    }
  }

  return null;
}

export function calculateWeeklyHours(ranges: AvailabilityRangeRequest[]): number {
  let totalMinutes = 0;
  for (const range of ranges) {
    const startMins = timeToMinutes(range.startTime);
    const endMins = timeToMinutes(range.endTime);
    if (!Number.isNaN(startMins) && !Number.isNaN(endMins) && endMins > startMins) {
      totalMinutes += endMins - startMins;
    }
  }
  return Math.round((totalMinutes / 60) * 10) / 10;
}

export function formatWeeklyHours(hours: number): string {
  return Number.isInteger(hours) ? `${hours} hrs` : `${hours.toFixed(1)} hrs`;
}

export interface ParsedServiceArea {
  primaryArea: string;
  extraAreas: string[];
  isLegacyCustom: boolean;
}

/**
 * Parses `ProviderProfileResponse.serviceArea` into primary district name and optional extra coverage chips,
 * retaining unrecognized legacy values safely.
 */
export function parseServiceArea(
  serviceArea: string | null | undefined,
  districts: DistrictResponse[],
): ParsedServiceArea {
  const trimmed = serviceArea?.trim() ?? '';
  if (!trimmed) {
    return { primaryArea: '', extraAreas: [], isLegacyCustom: false };
  }

  const alsoMatch = /^(.+?)\s*\(also serving:\s*(.+)\)$/i.exec(trimmed);
  if (alsoMatch) {
    const primary = (alsoMatch[1] ?? '').trim();
    const extras = (alsoMatch[2] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const matchesDistrict = districts.some(
      (d) => d.name.toLowerCase() === primary.toLowerCase(),
    );
    return {
      primaryArea: primary,
      extraAreas: extras,
      isLegacyCustom: districts.length > 0 && !matchesDistrict,
    };
  }

  const matched = districts.find(
    (d) => d.name.toLowerCase() === trimmed.toLowerCase() || d.id.toLowerCase() === trimmed.toLowerCase(),
  );
  if (matched) {
    return { primaryArea: matched.name, extraAreas: [], isLegacyCustom: false };
  }

  return {
    primaryArea: trimmed,
    extraAreas: [],
    isLegacyCustom: districts.length > 0,
  };
}

export function composeServiceArea(primaryArea: string, extraAreas: string[]): string {
  const cleanPrimary = primaryArea.trim();
  const cleanExtras = Array.from(
    new Set(
      extraAreas
        .map((a) => a.trim())
        .filter((a) => a.length > 0 && a.toLowerCase() !== cleanPrimary.toLowerCase()),
    ),
  );
  if (cleanExtras.length === 0) {
    return cleanPrimary.slice(0, 160);
  }
  const composed = `${cleanPrimary} (also serving: ${cleanExtras.join(', ')})`;
  if (composed.length <= 160) {
    return composed;
  }
  return cleanPrimary.slice(0, 160);
}
