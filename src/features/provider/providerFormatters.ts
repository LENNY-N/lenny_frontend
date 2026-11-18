import { formatEtb } from '@/api/money';
import type { CategoryResponse, PreferredLanguage } from '@/api/types';
import type { BadgeTone } from '@/design-system/components';
import { getLocalizedCategoryName } from '@/features/marketplace/utils';

export function getEmailPrefix(email: string | undefined): string {
  if (!email) return 'Provider';
  const prefix = email.split('@')[0]?.trim();
  return prefix && prefix.length > 0 ? prefix : email;
}

export function getProviderStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'CONFIRMED':
    case 'COMPLETED':
    case 'OPEN':
    case 'APPROVED':
    case 'ACCEPTED':
      return 'success';
    case 'IN_PROGRESS':
    case 'COMPLETION_PENDING':
    case 'ACTIVE':
      return 'brand';
    case 'PENDING':
    case 'UNDER_REVIEW':
    case 'NORMAL':
      return 'warning';
    case 'CANCELLED':
    case 'REJECTED':
    case 'DECLINED':
    case 'WITHDRAWN':
    case 'EXPIRED':
    case 'URGENT':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function formatProviderDateTime(iso: string, isAm: boolean): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatProviderDateOnly(isoDate: string, isAm: boolean): string {
  const normalized = isoDate.includes('T') ? isoDate : `${isoDate}T00:00:00+03:00`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatLocalTimeShort(timeStr: string): string {
  const parts = timeStr.split(':');
  const hh = Number.parseInt(parts[0] ?? '0', 10);
  const mm = parts[1] ?? '00';
  if (Number.isNaN(hh)) return timeStr;
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${mm} ${suffix}`;
}

export function formatScheduleWindow(
  date: string,
  start: string | null,
  end: string | null,
  isAm: boolean,
): string {
  const dateLabel = formatProviderDateOnly(date, isAm);
  if (start && end) {
    return `${dateLabel} · ${formatLocalTimeShort(start)} – ${formatLocalTimeShort(end)}`;
  }
  if (start) {
    return `${dateLabel} · ${formatLocalTimeShort(start)}`;
  }
  return dateLabel;
}

export function formatProviderBudget(
  budgetMin: number | null,
  budgetMax: number | null,
  isAm: boolean,
): string {
  if (budgetMin !== null && budgetMax !== null) {
    return `${formatEtb(budgetMin)} – ${formatEtb(budgetMax)}`;
  }
  if (budgetMin !== null) {
    return isAm ? `ከ ${formatEtb(budgetMin)}` : `From ${formatEtb(budgetMin)}`;
  }
  if (budgetMax !== null) {
    return isAm ? `እስከ ${formatEtb(budgetMax)}` : `Up to ${formatEtb(budgetMax)}`;
  }
  return isAm ? 'አልተገለጸም' : 'Open quote';
}

export function resolveCategoryPath(
  categoryId: string,
  categories: CategoryResponse[],
  language: PreferredLanguage,
  fallback?: string,
): string {
  for (const root of categories) {
    if (root.id === categoryId) {
      return getLocalizedCategoryName(root, language);
    }
    for (const sub of root.subcategories) {
      if (sub.id === categoryId) {
        return `${getLocalizedCategoryName(root, language)} → ${getLocalizedCategoryName(sub, language)}`;
      }
    }
  }
  return fallback ?? (language === 'AM' ? 'አገልግሎት' : 'Service Request');
}
