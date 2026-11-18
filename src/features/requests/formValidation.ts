import { parseEtbToSantim, santimToEtbNumber } from '@/api/money';
import type { CategoryResponse, PreferredLanguage } from '@/api/types';
import { getLocalizedCategoryName } from '@/features/marketplace/utils';

export interface PairedTimeResult {
  valid: boolean;
  startTime: string | null;
  endTime: string | null;
  error?: string;
}

export interface BudgetRangeResult {
  valid: boolean;
  budgetMin: number | null;
  budgetMax: number | null;
  minError?: string;
  maxError?: string;
}

/**
 * Validates an optional paired time window (`preferredStartTime` and `preferredEndTime`).
 * Both values must be supplied together and satisfy `startTime < endTime`.
 */
export function validatePairedTimeWindow(
  rawStart: string,
  rawEnd: string,
  isAm: boolean,
): PairedTimeResult {
  const start = rawStart.trim();
  const end = rawEnd.trim();

  if (!start && !end) {
    return { valid: true, startTime: null, endTime: null };
  }

  if (!start || !end) {
    return {
      valid: false,
      startTime: null,
      endTime: null,
      error: isAm
        ? 'መጀመሪያ እና መጨረሻ ሰዓትን ሁለቱንም ያስገቡ።'
        : 'Provide both Preferred Start Time and End Time when specifying a time window.',
    };
  }

  if (start >= end) {
    return {
      valid: false,
      startTime: null,
      endTime: null,
      error: isAm
        ? 'የመጀመሪያ ሰዓት ከመጨረሻ ሰዓት በፊት መሆን አለበት።'
        : 'Start time must be earlier than end time.',
    };
  }

  return { valid: true, startTime: start, endTime: end };
}

/**
 * Parses and validates optional `budgetMin` and `budgetMax` using integer santim minor units
 * (`parseEtbToSantim`) so IEEE-754 drift never occurs.
 */
export function validateEtbBudgetRange(
  rawMin: string,
  rawMax: string,
  isAm: boolean,
): BudgetRangeResult {
  const minTrim = rawMin.trim();
  const maxTrim = rawMax.trim();

  let minSantim: number | null = null;
  let maxSantim: number | null = null;

  if (minTrim.length > 0) {
    minSantim = parseEtbToSantim(minTrim);
    if (minSantim === null) {
      return {
        valid: false,
        budgetMin: null,
        budgetMax: null,
        minError: isAm
          ? 'ትክክለኛ የETB ዝቅተኛ በጀት ያስገቡ (እስከ 2 አስርዮሽ ቤቶች)።'
          : 'Enter a valid non-negative ETB amount (up to 2 decimals).',
      };
    }
  }

  if (maxTrim.length > 0) {
    maxSantim = parseEtbToSantim(maxTrim);
    if (maxSantim === null) {
      return {
        valid: false,
        budgetMin: null,
        budgetMax: null,
        maxError: isAm
          ? 'ትክክለኛ የETB ከፍተኛ በጀት ያስገቡ (እስከ 2 አስርዮሽ ቤቶች)።'
          : 'Enter a valid non-negative ETB amount (up to 2 decimals).',
      };
    }
  }

  if (minSantim !== null && maxSantim !== null && minSantim > maxSantim) {
    return {
      valid: false,
      budgetMin: null,
      budgetMax: null,
      maxError: isAm
        ? 'ዝቅተኛ በጀት ከከፍተኛ በጀት መብለጥ አይችልም።'
        : 'Minimum budget cannot exceed maximum budget.',
    };
  }

  return {
    valid: true,
    budgetMin: minSantim !== null ? santimToEtbNumber(minSantim) : null,
    budgetMax: maxSantim !== null ? santimToEtbNumber(maxSantim) : null,
  };
}

/**
 * Resolves a root or subcategory ID into `{ rootId, subcategoryId, root, subcategory }`.
 */
export function resolveCategoryHierarchy(
  categories: CategoryResponse[],
  targetCategoryId: string,
): {
  root: CategoryResponse | null;
  subcategory: CategoryResponse | null;
  rootId: string;
  subcategoryId: string;
} {
  for (const root of categories) {
    if (root.id === targetCategoryId) {
      return { root, subcategory: null, rootId: root.id, subcategoryId: '' };
    }
    for (const sub of root.subcategories) {
      if (sub.id === targetCategoryId) {
        return { root, subcategory: sub, rootId: root.id, subcategoryId: sub.id };
      }
    }
  }
  return { root: null, subcategory: null, rootId: '', subcategoryId: '' };
}

/**
 * Formats a human-readable category path (`Root → Subcategory` or `Root`).
 */
export function formatCategoryPath(
  categories: CategoryResponse[],
  categoryId: string,
  language: PreferredLanguage,
): string {
  const { root, subcategory } = resolveCategoryHierarchy(categories, categoryId);
  if (root && subcategory) {
    return `${getLocalizedCategoryName(root, language)} → ${getLocalizedCategoryName(subcategory, language)}`;
  }
  if (root) {
    return getLocalizedCategoryName(root, language);
  }
  return language === 'AM' ? 'አገልግሎት' : 'Service Category';
}

/**
 * Builds offset-aware Addis Ababa (`+03:00` / EAT) ISO-8601 timestamps for Booking confirmation.
 */
export function buildAddisScheduledWindow(
  date: string,
  startTime: string,
  endTime: string,
): { scheduledStart: string; scheduledEnd: string } {
  const normStart = startTime.length === 5 ? `${startTime}:00` : startTime;
  const normEnd = endTime.length === 5 ? `${endTime}:00` : endTime;
  return {
    scheduledStart: `${date}T${normStart}+03:00`,
    scheduledEnd: `${date}T${normEnd}+03:00`,
  };
}
