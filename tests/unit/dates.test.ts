import { describe, expect, it } from 'vitest';
import { dayIn, fromLocalField, shortDay, startOfDay } from '@/lib/dates';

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

describe('startOfDay', () => {
  it.each([
    ['2026-10-17', 'UTC', '2026-10-17T00:00:00.000Z'],
    ['2026-10-17', 'Asia/Kolkata', '2026-10-16T18:30:00.000Z'],
    ['2026-10-17', 'Pacific/Kiritimati', '2026-10-16T10:00:00.000Z'],
    // The days the clocks change, and the day after.
    ['2026-03-08', 'America/New_York', '2026-03-08T05:00:00.000Z'],
    ['2026-03-09', 'America/New_York', '2026-03-09T04:00:00.000Z'],
    ['2026-11-01', 'America/New_York', '2026-11-01T04:00:00.000Z'],
    // Chile's clocks go forward at midnight: this day starts at 01:00.
    ['2026-09-06', 'America/Santiago', '2026-09-06T04:00:00.000Z'],
  ])('%s in %s', (day, zone, expected) => {
    const start = startOfDay(day, zone);
    expect(start.toISOString()).toBe(expected);
    expect(dayIn(start, zone)).toBe(day);
    expect(dayIn(new Date(start.getTime() - 1), zone) < day).toBe(true);
  });
});

describe('fromLocalField', () => {
  it.each([
    ['2026-12-23T14:11', 'Asia/Kolkata', '2026-12-23T08:41:00.000Z'],
    ['2026-07-01T09:00', 'America/New_York', '2026-07-01T13:00:00.000Z'],
    ['2026-12-01T09:00:30', 'America/New_York', '2026-12-01T14:00:30.000Z'],
    // Already an instant, blank, or not a time: left alone.
    ['2026-09-01T10:00:00Z', 'Asia/Kolkata', '2026-09-01T10:00:00Z'],
    ['', 'Asia/Kolkata', ''],
    ['2026-13-45T10:00', 'Asia/Kolkata', '2026-13-45T10:00'],
  ])('%j in %s', (value, zone, expected) => {
    expect(fromLocalField(value, zone)).toBe(expected);
  });
});
