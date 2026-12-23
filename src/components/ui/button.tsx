import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Button variants.
 *
 * Four, deliberately. Every additional variant is another decision at every
 * call site and another thing to keep consistent; four covers primary action,
 * secondary action, low-emphasis action, and destructive.
 */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  loading?: boolean;
  icon?: ReactNode;
};

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-accent-contrast font-semibold hover:brightness-110 active:brightness-95',
  secondary:
    'border border-border-strong bg-surface-raised font-medium text-text-primary hover:bg-surface-overlay active:bg-surface-inset',
  ghost:
    'text-text-secondary hover:bg-surface-overlay/70 hover:text-text-primary active:bg-surface-overlay',
  danger: 'bg-negative font-semibold text-surface-raised hover:brightness-110 active:brightness-95',
};

const SIZES: Record<Size, string> = {
  // Compact on a desktop, thumb-sized on a phone.
  sm: 'h-8 max-sm:h-10 px-3.5 text-xs gap-1.5',
  md: 'h-10 px-4.5 text-sm gap-2',
  lg: 'h-12 px-6 text-sm gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth,
  loading,
  icon,
  className,
  children,
  disabled,
  ...props
}: Props) {
  return (
    <button
      // A loading button stays disabled so a double submit cannot fire twice,
      // and aria-busy tells assistive tech why it is inert.
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-[var(--radius-control)]',
        'whitespace-nowrap select-none',
        'transition-[background-color,border-color,box-shadow,filter,opacity,scale]',
        'duration-[var(--duration-fast)] ease-(--ease-out-soft)',
        'active:scale-97 disabled:pointer-events-none',
        // Working is not the same as unavailable: a loading label stays readable.
        loading ? 'opacity-75' : 'disabled:opacity-45',
        VARIANTS[variant],
        SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 aria-hidden className="size-3.5 animate-spin" /> : icon}
      {children}
    </button>
  );
}
