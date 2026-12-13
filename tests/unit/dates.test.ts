import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  dayIn,
  financialYear,
  financialYearLabel,
  instantAt,
  shiftDay,
  shortDay,
  wallTime,
} from '@/lib/dates';

describe('shortDay', () => {
  it('names today and yesterday', () => {
    expect(shortDay('2026-10-17', '2026-10-17')).toBe('Today');
    expect(shortDay('2026-10-16', '2026-10-17')).toBe('Yesterday');
  });
  it('crosses a month and a year boundary for yesterday', () => {
    expect(shortDay('2026-09-30', '2026-10-01')).toBe('Yesterday');
    expect(shortDay('2025-12-31', '2026-01-01')).toBe('Yesterday');
  });
  it('drops the year only within the current one', () => {
    expect(shortDay('2026-03-05', '2026-10-17')).toBe('5 Mar');
    expect(shortDay('2025-03-05', '2026-10-17')).toBe('5 Mar 2025');
  });
});

// The server's own zone must not move a calendar day. These passed in UTC all
// along; east of UTC, date-fns' parseISO + toISOString landed a day early.
describe('day arithmetic on a server east of UTC', () => {
  const original = process.env.TZ;
  beforeEach(() => {
    process.env.TZ = 'Asia/Kolkata';
  });
  afterEach(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });

  it('shifts by calendar days across month, year and leap day', () => {
    expect(shiftDay('2026-12-10', 1)).toBe('2026-12-11');
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('2028-03-01', -1)).toBe('2028-02-29');
    expect(shiftDay('2026-12-10', -400)).toBe('2025-11-05');
  });

  it("names an instant's day on the user's calendar, not UTC's", () => {
    // 02:00 on 11 Dec in India is still 10 Dec in UTC.
    const lateNight = new Date('2026-12-10T20:30:00Z');
    expect(dayIn('Asia/Kolkata', lateNight)).toBe('2026-12-11');
    expect(dayIn('UTC', lateNight)).toBe('2026-12-10');
    expect(dayIn('America/New_York', lateNight)).toBe('2026-12-10');
  });

  it("reads a typed time on the user's clock, not the server's", () => {
    const at = (zone: string, value: string) => instantAt(zone, value).toISOString();
    expect(at('Asia/Kolkata', '2026-12-10T20:00')).toBe('2026-12-10T14:30:00.000Z');
    expect(at('UTC', '2026-12-10T20:00')).toBe('2026-12-10T20:00:00.000Z');
    // New York: 5 hours behind in winter, 4 from just after the March change.
    expect(at('America/New_York', '2026-12-10T20:00')).toBe('2026-12-11T01:00:00.000Z');
    expect(at('America/New_York', '2026-03-08T03:30')).toBe('2026-03-08T07:30:00.000Z');
    // A value that names its own zone is taken as it is.
    expect(at('Asia/Kolkata', '2026-12-10T20:00:00Z')).toBe('2026-12-10T20:00:00.000Z');
    expect(instantAt('Asia/Kolkata', '2026-13-40T20:00').getTime()).toBeNaN();
  });

  it('names the April-to-March financial year a day falls in', () => {
    expect(financialYear('2026-12-13')).toBe(2026);
    expect(financialYear('2027-03-31')).toBe(2026);
    expect(financialYear('2026-04-01')).toBe(2026);
    expect(financialYear('2026-03-31')).toBe(2025);
    expect(financialYearLabel(2026)).toBe('FY 2026-27');
    expect(financialYearLabel(2099)).toBe('FY 2099-00');
  });

  it('shows an instant as the wall clock a datetime-local field holds', () => {
    const at = new Date('2026-12-10T14:30:00Z');
    expect(wallTime('Asia/Kolkata', at)).toBe('2026-12-10T20:00');
    expect(wallTime('UTC', at)).toBe('2026-12-10T14:30');
    expect(wallTime('America/New_York', at)).toBe('2026-12-10T09:30');
  });
});
