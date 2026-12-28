import { describe, expect, it } from 'vitest';
import { STORY_PAINT, storyOf, storyShare, type StoryFacts } from './story';

const facts: StoryFacts = {
  month: '2026-12',
  currency: 'INR',
  spentMinor: '573400',
  previousSpentMinor: '600000',
  payments: 21,
  top: { name: 'Zomato', count: 6, spentMinor: '121300' },
  biggestDay: { day: '2026-12-03', spentMinor: '149900' },
  quietDays: 9,
  tasksDone: 1,
  bestHabit: { name: 'Read 10 pages', done: 14 },
  trading: { currency: 'INR', closed: 4, wins: 3, netPnlMinor: '-20000' },
};

describe('the month as a story', () => {
  it('tells each thing there is a record of', () => {
    const slides = storyOf(facts);
    expect(slides.map((s) => s.key)).toEqual([
      'open',
      'spent',
      'top',
      'day',
      'quiet',
      'tasks',
      'habit',
      'trading',
      'end',
    ]);
    expect(slides[1]).toMatchObject({
      big: '₹5,734',
      after: '₹266 less than the whole month before',
    });
    expect(slides[3]!.big).toBe('3 December');
    expect(slides[5]!.big).toBe('1 task');
    expect(slides[7]!.big).toBe('-₹200');
  });

  it('says nothing about an empty month', () => {
    const empty = { spentMinor: '0', payments: 0, top: null, biggestDay: null, quietDays: 0 };
    expect(
      storyOf({ ...facts, ...empty, tasksDone: 0, bestHabit: null, trading: null }),
    ).toHaveLength(0);
  });

  it('never shares an amount of money', () => {
    const text = storyShare(facts, 'https://example.com');
    expect(text).toContain('Zomato, 6 times');
    expect(text).not.toMatch(/₹|5,734|1,213|1,499|200/);
  });

  it('keeps white readable on every screen', () => {
    for (const paint of Object.values(STORY_PAINT)) {
      const [r, g, b] = [1, 3, 5].map((at) => {
        const c = parseInt(paint.slice(at, at + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      expect(1.05 / (0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05)).toBeGreaterThan(4.5);
    }
  });
});
