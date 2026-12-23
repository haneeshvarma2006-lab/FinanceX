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

/** "Today" and "Yesterday" as they read inside a sentence; dates are unchanged. */
export function midSentence(day: string): string {
  return day.replace(/^[TY]/, (letter) => letter.toLowerCase());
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

/** What a clock in a timezone shows at an instant, as `YYYY-MM-DDTHH:mm:ss`. */
export function wallClock(instant: Date | number, timeZone: string): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short', timeStyle: 'medium' })
    .format(instant)
    .replace(' ', 'T');
}

/** The instant a clock in a timezone shows `wall`, a `YYYY-MM-DDTHH:mm`. */
function instantOf(wall: string, timeZone: string): number {
  const asUtc = Date.parse(`${wall}Z`);
  const offsetAt = (instant: number) => Date.parse(`${wallClock(instant, timeZone)}Z`) - instant;
  // Twice: the offset at that time in UTC may be from the other side of a clock change.
  return asUtc - offsetAt(asUtc - offsetAt(asUtc));
}

/** The first instant of a calendar day in a timezone. */
export function startOfDay(isoDay: string, timeZone: string): Date {
  const start = instantOf(`${isoDay}T00:00`, timeZone);
  // Where clocks go forward at midnight, the day begins at 01:00.
  return new Date(dayIn(new Date(start), timeZone) < isoDay ? start + 3_600_000 : start);
}

/**
 * What a `datetime-local` field sent, read on the person's own clock. The
 * field carries no timezone, and the server's is not theirs. Anything else
 * is returned as it came, for the validator to judge.
 */
export function fromLocalField(value: string, timeZone: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) return value;
  if (Number.isNaN(Date.parse(`${value}Z`))) return value;
  return new Date(instantOf(value, timeZone)).toISOString();
}
