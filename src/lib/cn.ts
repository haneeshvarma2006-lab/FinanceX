import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';
import { typography } from '@nestedflow/tokens';

/**
 * tailwind-merge only knows Tailwind's default scale. Our own type sizes and
 * tracking names come from the token package; without them `text-display`
 * reads as a colour, so `cn('text-display', 'text-text-primary')` would
 * silently drop the size.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: Object.keys(typography.size),
      tracking: Object.keys(typography.tracking),
    },
  },
});

/** Merge conditional classes, with later Tailwind utilities winning conflicts. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
