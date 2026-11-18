import { formatEtb } from '@/api/money';
import type {
  CategoryResponse,
  DayOfWeek,
  PreferredLanguage,
  PublicProviderResponse,
} from '@/api/types';

/** Returns localized category name (`EN` or `AM`) with safe fallback. */
export function getLocalizedCategoryName(
  category: Pick<CategoryResponse, 'name'>,
  language: PreferredLanguage,
): string {
  if (language === 'AM' && category.name.am.trim().length > 0) {
    return category.name.am;
  }
  return category.name.en;
}

/**
 * Returns true when a provider has no visible rating history yet.
 * Unrated providers MUST show "Unrated / New" and NEVER a fabricated `0.0` score.
 */
export function isUnratedProvider(
  provider: Pick<PublicProviderResponse, 'averageRating' | 'ratingCount'>,
): boolean {
  return provider.averageRating === null || provider.ratingCount === 0;
}

/**
 * Builds a privacy-safe trade headline from the provider's primary active category
 * without inventing personal names missing from `PublicProviderResponse`.
 */
export function getProviderTradeHeadline(
  provider: Pick<PublicProviderResponse, 'categories' | 'providerId'>,
  language: PreferredLanguage,
): string {
  const primary = provider.categories[0];
  if (primary) {
    const label = getLocalizedCategoryName(primary, language);
    return language === 'AM' ? `${label} ባለሙያ` : `${label} Specialist`;
  }
  return language === 'AM' ? 'የተመዘገበ ባለሙያ' : 'Skilled Service Provider';
}

/** Short deterministic identifier tag (`#11111111`) for distinguishing public profiles cleanly. */
export function getProviderShortCode(providerId: string): string {
  return `#${providerId.replaceAll('-', '').slice(0, 8).toUpperCase()}`;
}

/** Two-character monogram derived from primary category/area for avatar fallbacks. */
export function getProviderMonogram(
  provider: Pick<PublicProviderResponse, 'categories' | 'serviceArea'>,
  language: PreferredLanguage,
): string {
  const primaryName = provider.categories[0]
    ? getLocalizedCategoryName(provider.categories[0], language).trim()
    : '';
  const area = provider.serviceArea.trim();
  const first = primaryName.charAt(0) || 'L';
  const second = area.charAt(0) || 'P';
  return `${first}${second}`.toUpperCase();
}

/**
 * Formats pricing summaries safely. Pure numeric strings normalize through `formatEtb`;
 * descriptive provider pricing strings are preserved verbatim.
 */
export function formatPricingSummaryDisplay(pricingSummary: string): string {
  const trimmed = pricingSummary.trim();
  if (!trimmed) {
    return '—';
  }
  if (/^\d+(?:\.\d{1,2})?$/.test(trimmed)) {
    return formatEtb(trimmed);
  }
  return trimmed;
}

const DAY_LABELS: Record<DayOfWeek, { en: string; am: string }> = {
  MONDAY: { en: 'Monday', am: 'ሰኞ' },
  TUESDAY: { en: 'Tuesday', am: 'ማክሰኞ' },
  WEDNESDAY: { en: 'Wednesday', am: 'ረቡዕ' },
  THURSDAY: { en: 'Thursday', am: 'ሐሙስ' },
  FRIDAY: { en: 'Friday', am: 'አርብ' },
  SATURDAY: { en: 'Saturday', am: 'ቅዳሜ' },
  SUNDAY: { en: 'Sunday', am: 'እሁድ' },
};

export function formatDayOfWeek(day: DayOfWeek, language: PreferredLanguage): string {
  const entry = DAY_LABELS[day];
  if (!entry) return day;
  return language === 'AM' ? entry.am : entry.en;
}

export function formatLocalTimeWindow(startTime: string, endTime: string): string {
  const normalize = (t: string) => t.slice(0, 5);
  return `${normalize(startTime)} – ${normalize(endTime)}`;
}

/** Maps a root category English name to a downloaded local Figma SVG icon path. */
export function getCategoryIconPath(nameEn: string): string {
  const lower = nameEn.toLowerCase();
  if (lower.includes('plumb')) return '/assets/icons/cat-plumbing.svg';
  if (lower.includes('electr')) return '/assets/icons/cat-electrical.svg';
  if (lower.includes('clean')) return '/assets/icons/cat-cleaning.svg';
  if (lower.includes('carpent') || lower.includes('wood')) return '/assets/icons/cat-carpentry.svg';
  if (lower.includes('paint')) return '/assets/icons/cat-painting.svg';
  if (lower.includes('appliance') || lower.includes('air') || lower.includes('hvac')) {
    return '/assets/icons/cat-appliance.svg';
  }
  return '/assets/icons/trust-profiles.svg';
}

/** Validates an optional post-auth redirect target so open redirects never occur. */
export function getSafeRedirectPath(candidate: string | null | undefined): string | null {
  if (!candidate) return null;
  if (!candidate.startsWith('/') || candidate.startsWith('//') || candidate.startsWith('/auth/')) {
    return null;
  }
  return candidate;
}
