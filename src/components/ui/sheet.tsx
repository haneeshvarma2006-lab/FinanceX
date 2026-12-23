'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Plus, X } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * A form that waits behind a button.
 *
 * Pages used to show every "add" form open, all the time — on Finance three
 * of them took most of the screen before a single transaction. A sheet keeps
 * the page about what you have, and puts the form one tap away: a panel that
 * rises from the bottom on a phone and sits centred on a wide screen.
 *
 * It is a native <dialog> opened with showModal(), so focus is trapped,
 * Escape closes it, and the rest of the page is inert while it is open. The
 * form inside is mounted only while the sheet is open, so every visit starts
 * clean. When the form reports success (through FormAlert, below) the sheet
 * closes itself and the message moves to a small toast.
 */

type SheetApi = { done: (message: string) => void };
const SheetContext = createContext<SheetApi | null>(null);

/** Inside a sheet, the success message closes it instead of rendering. */
export function useSheet() {
  return useContext(SheetContext);
}

const TRIGGER = {
  primary: 'bg-accent text-accent-contrast font-semibold hover:bg-accent/90',
  secondary:
    'border border-border-subtle bg-surface-overlay/70 text-text-primary hover:border-border-strong hover:bg-surface-overlay',
  ghost: 'text-text-secondary hover:bg-surface-overlay/70 hover:text-text-primary',
} as const;

export function Sheet({
  label,
  title,
  description,
  icon,
  variant = 'primary',
  defaultOpen = false,
  iconOnly = false,
  className,
  children,
}: {
  /** The button's text. */
  label: string;
  /** The panel's heading; the label is used when omitted. */
  title?: string;
  description?: string;
  icon?: ReactNode;
  variant?: keyof typeof TRIGGER;
  /** Opens on arrival — for a link that says "add one" from another page. */
  defaultOpen?: boolean;
  /** A round icon button; the label becomes its accessible name. */
  iconOnly?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(defaultOpen);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (defaultOpen) dialog.current?.showModal();
  }, [defaultOpen]);

  // With a mouse and keyboard the first field is ready to type in. On a touch
  // screen that would throw the keyboard over the form, so the panel itself
  // takes focus instead. Either way the Close button does not.
  useEffect(() => {
    if (!open) return;
    const field = matchMedia('(pointer: fine)').matches
      ? dialog.current?.querySelector<HTMLElement>('input:not([type="hidden"]), select, textarea')
      : null;
    (field ?? dialog.current)?.focus();
  }, [open]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  function show() {
    setOpen(true);
    dialog.current?.showModal();
  }

  const api: SheetApi = {
    done(message) {
      dialog.current?.close();
      setToast(message);
    },
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={show}
        aria-haspopup="dialog"
        aria-label={iconOnly ? label : undefined}
        title={iconOnly ? label : undefined}
        className={cn(
          'inline-flex h-10 items-center justify-center gap-2 rounded-[var(--radius-control)] px-4 text-sm whitespace-nowrap',
          iconOnly && 'size-8 px-0',
          'transition-[background-color,border-color,scale] duration-[var(--duration-fast)] ease-(--ease-out-soft) active:scale-97',
          TRIGGER[variant],
          className,
        )}
      >
        <span aria-hidden className="[&>svg]:size-4">
          {icon ?? <Plus />}
        </span>
        {!iconOnly && label}
      </button>

      <dialog
        ref={dialog}
        aria-label={title ?? label}
        tabIndex={-1}
        onClose={() => {
          setOpen(false);
          // A sheet opened by a link has no button for the browser to go back to.
          if (document.activeElement === document.body) trigger.current?.focus();
        }}
        // A click on the backdrop lands on the dialog element itself.
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        className="nf-sheet outline-none!"
      >
        {open && (
          <div className="flex max-h-[inherit] min-h-0 flex-col">
            <div aria-hidden className="nf-sheet-handle" />
            <header className="flex items-start justify-between gap-4 border-b border-border-subtle px-5 pt-4 pb-4 sm:px-6 sm:pt-5">
              <div className="min-w-0">
                <h2 className="font-display text-2xl leading-tight font-bold tracking-normal text-text-primary">
                  {title ?? label}
                </h2>
                {description && (
                  <p className="mt-0.5 text-sm text-pretty text-text-secondary">{description}</p>
                )}
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => dialog.current?.close()}
                className="-mt-1 -mr-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-overlay hover:text-text-primary"
              >
                <X aria-hidden className="size-4" />
              </button>
            </header>
            <div
              // React resets a form after every action, a failed one included,
              // which would wipe what was typed. Success unmounts the form.
              onReset={(event) => event.preventDefault()}
              className={cn(
                'min-h-0 scroll-pb-20 overflow-y-auto overscroll-contain px-5 pt-4 pb-6 sm:px-6',
                // In a form taller than the panel the submit button stays in reach.
                "[&>form>button[type='submit']]:sticky [&>form>button[type='submit']]:bottom-0",
                // Hard shadows in the panel's colour mask the fields scrolling past,
                // from just above the button to beyond the panel's bottom edge.
                "[&>form>button[type='submit']]:shadow-[0_0.5rem_0_1rem_var(--surface-raised),0_1.5rem_0_1rem_var(--surface-raised)]",
                // Fading the button while it saves would fade that mask too.
                "[&>form>button[type='submit']]:disabled:bg-[color-mix(in_oklch,var(--accent)_55%,var(--surface-raised))]",
                "[&>form>button[type='submit']]:disabled:opacity-100",
              )}
            >
              <SheetContext.Provider value={api}>{children}</SheetContext.Provider>
            </div>
          </div>
        )}
      </dialog>

      {toast && <Toast message={toast} />}
    </>
  );
}

/** A confirmation that floats above everything for a moment, then leaves. */
export function Toast({ message, icon }: { message: string; icon?: ReactNode }) {
  return createPortal(
    <div
      role="status"
      className="nf-toast fixed inset-x-0 bottom-28 z-[60] flex justify-center px-4 md:bottom-8"
    >
      <p className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-border-subtle bg-surface-overlay py-2 pr-4 pl-2 text-sm text-text-primary shadow-(--shadow-sheet)">
        <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-positive text-surface-sunken [&>svg]:size-3.5">
          {icon ?? <Check aria-hidden />}
        </span>
        {message}
      </p>
    </div>,
    document.body,
  );
}
