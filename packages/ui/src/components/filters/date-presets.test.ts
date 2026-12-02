import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import { fiscalYearStart } from './date-presets';

describe('fiscalYearStart', () => {
  it('starts this year once the start month has come', () => {
    expect(fiscalYearStart(dayjs('2026-12-02'), 7).format('YYYY-MM-DD')).toBe('2026-07-01');
  });

  it('starts last year before the start month', () => {
    expect(fiscalYearStart(dayjs('2026-03-15'), 7).format('YYYY-MM-DD')).toBe('2025-07-01');
  });

  it('is the calendar year when it starts in January', () => {
    expect(fiscalYearStart(dayjs('2026-03-15'), 1).format('YYYY-MM-DD')).toBe('2026-01-01');
  });
});
