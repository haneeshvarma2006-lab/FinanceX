/**
 * Calendar days for people, not databases: `2026-10-17` reads as "Today",
 * "Yesterday", or "17 Oct" — with the year only when it is not this one.
 * `today` is passed in (already in the user's timezone) so nothing here
 * reads a clock.
 */
export function shortDay(isoDay: string, today: string): string {
  if (isoDay === today) return 'Today';
  if (isoDay === shiftDay(today, -1)) return 'Yesterday';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: isoDay.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
    // Noon UTC keeps the calendar date stable whatever the formatter's zone.
    timeZone: 'UTC',
  }).format(new Date(`${isoDay}T12:00:00Z`));
}

/**
 * Day arithmetic on ISO calendar days, independent of the server's time zone.
 * date-fns' parseISO reads "2026-12-01" as local midnight, so on a server east
 * of UTC its toISOString() lands on the previous day.
 */
export function shiftDay(isoDay: string, days: number): string {
  const date = new Date(`${isoDay}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** The calendar day an instant falls on in a time zone, e.g. "2026-12-10". */
export function dayIn(timezone: string, at: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(at);
}

/** How far a time zone's clock runs ahead of UTC at an instant, in ms (India: 5h30m). */
function zoneOffset(timezone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(at);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const wall = Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour'),
    part('minute'),
    part('second'),
  );
  return wall - Math.floor(at.getTime() / 1000) * 1000;
}

/** An instant on a time zone's clock, e.g. "2026-12-10T20:00": what a datetime-local field holds. */
export function wallTime(timezone: string, at: Date): string {
  return new Date(at.getTime() + zoneOffset(timezone, at)).toISOString().slice(0, 16);
}

const LOCAL_DATETIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?$/;

/**
 * The instant a datetime-local value ("2026-12-10T20:00", no zone) names on a
 * time zone's clock. A value that carries its own zone ("…Z", "…+05:30") is
 * read as it is.
 */
export function instantAt(timezone: string, value: string): Date {
  if (!LOCAL_DATETIME.test(value)) return new Date(value);
  const asUtc = new Date(`${value}Z`).getTime();
  if (Number.isNaN(asUtc)) return new Date(NaN);
  // Across a daylight-saving change the first offset can be an hour out; the second settles it.
  const guess = asUtc - zoneOffset(timezone, new Date(asUtc));
  return new Date(asUtc - zoneOffset(timezone, new Date(guess)));
}

/**
 * The financial year a day falls in: India's April-to-March year, named by
 * the year it starts. 13 Dec 2026 and 31 Mar 2027 are both in 2026.
 */
export function financialYear(isoDay: string): number {
  const year = Number(isoDay.slice(0, 4));
  return isoDay.slice(5, 7) >= '04' ? year : year - 1;
}

/** "FY 2026-27", as Indian brokers and tax forms write it. */
export function financialYearLabel(startYear: number): string {
  return `FY ${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
}
