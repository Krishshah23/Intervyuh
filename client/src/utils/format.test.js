import { describe, expect, it } from 'vitest';
import { daysFromToday, formatDate, formatInterval, relativeDay, toDateInputValue, todayInputValue } from './format';

// These run with TZ=America/New_York (see vite.config.js), west of UTC, where
// reading a UTC-midnight date in local time shows the previous day.
describe('calendar dates', () => {
  it('runs in a timezone west of UTC', () => {
    expect(new Date('2026-09-03T00:00:00.000Z').getTimezoneOffset()).toBeGreaterThan(0);
  });

  it('formats a stored date as the same calendar day', () => {
    expect(formatDate('2026-09-03T00:00:00.000Z')).toBe('Sep 3, 2026');
  });

  it('round-trips through the date input without drifting', () => {
    let value = '2026-09-03';
    for (let i = 0; i < 5; i += 1) {
      // What the server stores, then what the edit form shows.
      value = toDateInputValue(new Date(`${value}T00:00:00.000Z`).toISOString());
    }
    expect(value).toBe('2026-09-03');
  });

  it('returns empty strings for missing or invalid dates', () => {
    expect(formatDate(null)).toBe('');
    expect(formatDate('not a date')).toBe('');
    expect(toDateInputValue(undefined)).toBe('');
  });

  it("uses the user's local day for today", () => {
    // 11pm on Sep 3 in New York is already Sep 4 in UTC.
    const lateEvening = new Date('2026-09-04T03:00:00.000Z');
    expect(todayInputValue(lateEvening)).toBe('2026-09-03');
    expect(daysFromToday('2026-09-03T00:00:00.000Z', lateEvening)).toBe(0);
    expect(daysFromToday('2026-09-05T00:00:00.000Z', lateEvening)).toBe(2);
    expect(relativeDay('2026-09-04T00:00:00.000Z', lateEvening)).toBe('tomorrow');
    expect(relativeDay('2026-09-01T00:00:00.000Z', lateEvening)).toBe('2 days ago');
  });
});

describe('formatInterval', () => {
  it('formats review intervals', () => {
    expect(formatInterval(10 / (24 * 60))).toBe('10 min');
    expect(formatInterval(1)).toBe('1 day');
    expect(formatInterval(6)).toBe('6 days');
    expect(formatInterval(21)).toBe('3 wk');
    expect(formatInterval(90)).toBe('3 mo');
    expect(formatInterval(undefined)).toBe('');
  });
});
