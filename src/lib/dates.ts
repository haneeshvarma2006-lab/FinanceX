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
