import { expect, it } from 'vitest';
import { greetingFor, lightAt } from './greeting';

it('greets by the day first, then by the hour', () => {
  expect(greetingFor('2027-01-01', 9)).toBe('Happy New Year');
  expect(greetingFor('2026-12-28', 9)).toBe('Good morning');
  expect(greetingFor('2026-12-28', 17)).toBe('Good evening');
  expect([2, 6, 12, 18, 19].map(lightAt)).toEqual(['night', 'dawn', 'day', 'dusk', 'night']);
});
