import { describe, expect, it } from 'vitest';
import { cn } from '@/lib/cn';

/**
 * `cn` resolves conflicting utilities, so it has to know the token scale: an
 * unknown `text-display` would be read as a text colour and dropped the
 * moment a component also sets one.
 */
describe('cn knows the design tokens', () => {
  it('keeps a token size beside a text colour', () => {
    expect(cn('text-display', 'text-text-primary')).toBe('text-display text-text-primary');
    expect(cn('text-2xs', 'text-text-muted')).toBe('text-2xs text-text-muted');
  });

  it('still lets a later size or tracking win', () => {
    expect(cn('text-sm', 'text-display')).toBe('text-display');
    expect(cn('tracking-eyebrow', 'tracking-tight')).toBe('tracking-tight');
    expect(cn('p-4', 'p-0')).toBe('p-0');
  });
});
