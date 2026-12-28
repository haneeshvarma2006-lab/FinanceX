/** Days that are the same date every year. Festivals that move with the moon are left out rather than guessed. */
const DAYS: Record<string, string> = {
  '01-01': 'Happy New Year',
  '01-26': 'Happy Republic Day',
  '08-15': 'Happy Independence Day',
  '12-25': 'Merry Christmas',
};

/** What to say to someone on a day (`2026-12-28`) at an hour of their own clock. */
export function greetingFor(day: string, hour: number): string {
  return (
    DAYS[day.slice(5)] ??
    (hour < 5
      ? 'Still up'
      : hour < 12
        ? 'Good morning'
        : hour < 17
          ? 'Good afternoon'
          : 'Good evening')
  );
}

/** How the sky looks at an hour, for the picture behind the greeting. */
export const lightAt = (hour: number): 'dawn' | 'day' | 'dusk' | 'night' =>
  hour < 5 || hour >= 19 ? 'night' : hour < 8 ? 'dawn' : hour < 17 ? 'day' : 'dusk';
