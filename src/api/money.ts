/**
 * Decimal-safe ETB monetary helpers.
 *
 * Uses integer minor units (santim, 1 ETB = 100 santim) internally so
 * floating-point representation drift never corrupts budget or proposal inputs.
 */

const MONEY_PATTERN = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/;

/**
 * Parses a decimal string or finite number into exact integer santim (minor units).
 * Returns null if invalid or negative.
 */
export function parseEtbToSantim(raw: string | number): number | null {
  const normalized = typeof raw === 'number' ? raw.toFixed(2) : raw.trim().replaceAll(',', '');
  const match = MONEY_PATTERN.exec(normalized);
  if (!match) {
    return null;
  }

  const whole = Number.parseInt(match[1] ?? '0', 10);
  const fractionPadded = (match[2] ?? '').padEnd(2, '0');
  const santim = Number.parseInt(fractionPadded, 10);
  const total = whole * 100 + santim;

  return Number.isSafeInteger(total) ? total : null;
}

/**
 * Converts exact integer santim back to a normalized decimal value with 2 decimal places.
 */
export function santimToEtbNumber(santim: number): number {
  const integerSantim = Math.round(santim);
  const whole = Math.trunc(integerSantim / 100);
  const frac = Math.abs(integerSantim % 100);
  return Number(`${whole}.${frac.toString().padStart(2, '0')}`);
}

/**
 * Formats an ETB amount cleanly without IEEE-754 rounding artifacts.
 */
export function formatEtb(amount: number | string | null | undefined, currency = 'ETB'): string {
  if (amount === null || amount === undefined || amount === '') {
    return '—';
  }
  const santim = parseEtbToSantim(amount);
  if (santim === null) {
    return '—';
  }
  const whole = Math.trunc(santim / 100);
  const frac = santim % 100;
  const formattedWhole = whole.toLocaleString('en-US');
  if (frac === 0) {
    return `${currency} ${formattedWhole}`;
  }
  return `${currency} ${formattedWhole}.${frac.toString().padStart(2, '0')}`;
}
