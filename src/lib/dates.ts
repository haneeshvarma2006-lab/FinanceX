/**
 * Calendar days for people, not databases: `2026-10-17` reads as "Today",
 * "Yesterday", or "17 Oct" — with the year only when it is not this one.
 * `today` is passed in (already in the user's timezone) so nothing here
 * reads a clock.
 */
export function shortDay(isoDay: string, today: string): string {
  if (isoDay === today) return 'Today';
  if (isoDay === previousDay(today)) return 'Yesterday';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: isoDay.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
    // Noon UTC keeps the calendar date stable whatever the formatter's zone.
    timeZone: 'UTC',
  }).format(new Date(`${isoDay}T12:00:00Z`));
}

function previousDay(isoDay: string): string {
  const date = new Date(`${isoDay}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/** The calendar day an instant falls on in a timezone, as YYYY-MM-DD. */
export function dayIn(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(instant);
}

/** The first instant of a calendar day in a timezone. */
export function startOfDay(isoDay: string, timeZone: string): Date {
  const clock = new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    dateStyle: 'short',
    timeStyle: 'medium',
  });
  const midnight = Date.parse(`${isoDay}T00:00:00Z`);
  const offsetAt = (instant: number) =>
    Date.parse(`${clock.format(instant).replace(' ', 'T')}Z`) - instant;
  // Twice: the offset at UTC midnight may be from the other side of a clock change.
  const start = midnight - offsetAt(midnight - offsetAt(midnight));
  // Where clocks go forward at midnight, the day begins at 01:00.
  return new Date(dayIn(new Date(start), timeZone) < isoDay ? start + 3_600_000 : start);
}
