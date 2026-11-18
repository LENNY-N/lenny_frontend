import { describe, expect, it } from 'vitest';
import { formatEtb, parseEtbToSantim, santimToEtbNumber } from '@/api/money';

describe('ETB decimal-safe monetary helpers', () => {
  it('parses decimal ETB inputs into exact integer santim without floating-point drift', () => {
    expect(parseEtbToSantim('19.99')).toBe(1999);
    expect(parseEtbToSantim('0.1')).toBe(10);
    expect(parseEtbToSantim('1,250.50')).toBe(125050);
    expect(parseEtbToSantim(1400)).toBe(140000);
    expect(parseEtbToSantim('-5')).toBeNull();
    expect(parseEtbToSantim('12.345')).toBeNull();
    expect(parseEtbToSantim('abc')).toBeNull();
  });

  it('converts santim back to exact 2-decimal numbers and formats ETB labels', () => {
    expect(santimToEtbNumber(1999)).toBe(19.99);
    expect(formatEtb(1400)).toBe('ETB 1,400');
    expect(formatEtb('1450.75')).toBe('ETB 1,450.75');
    expect(formatEtb(null)).toBe('—');
  });
});
