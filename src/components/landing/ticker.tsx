import {
  CalendarClock,
  Download,
  FileUp,
  PieChart,
  Gauge,
  Layers,
  ListChecks,
  NotebookPen,
  Moon,
  PiggyBank,
  Receipt,
  Scale,
  Sparkles,
  Target,
  Wallet,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import type { Tone } from './charts';
import { TONE_TEXT } from './primitives';

/**
 * An index of what the product does, set still under the hero between two
 * hairlines. Every item is a shipped capability, not a roadmap promise. It
 * used to slide past as a loop; held still it reads as a spec sheet, which
 * is what it is.
 */
const ITEMS: readonly { icon: LucideIcon; label: string; tone: Tone | 'neutral' }[] = [
  { icon: ListChecks, label: 'Recurring tasks', tone: 'tasks' },
  { icon: Receipt, label: 'P&L from your fills', tone: 'trading' },
  { icon: Wallet, label: 'Every account, one ledger', tone: 'finance' },
  { icon: PieChart, label: 'Spending insights', tone: 'finance' },
  { icon: Gauge, label: 'Budgets that alert', tone: 'finance' },
  { icon: Layers, label: 'Live · paper · backtest', tone: 'trading' },
  { icon: Workflow, label: 'Rules you can read', tone: 'neutral' },
  { icon: Sparkles, label: 'A weekly review with one fix', tone: 'neutral' },
  { icon: Scale, label: 'Decision journal', tone: 'neutral' },
  { icon: FileUp, label: 'Bank statement PDF import', tone: 'finance' },
  { icon: NotebookPen, label: 'A private diary', tone: 'tasks' },
  { icon: Target, label: 'Goals with a pace', tone: 'finance' },
  { icon: PiggyBank, label: 'Exact to the paisa', tone: 'finance' },
  { icon: CalendarClock, label: 'Your timezone, always', tone: 'tasks' },
  { icon: Download, label: 'Export all your data', tone: 'neutral' },
  { icon: Moon, label: 'Black & White themes', tone: 'neutral' },
];

export function Ticker() {
  return (
    <section aria-label="What it does" className="py-12 sm:py-16">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <ul className="grid grid-cols-2 gap-x-4 gap-y-3.5 border-y border-brand-line/70 py-7 sm:flex sm:flex-wrap sm:justify-center sm:gap-x-8 sm:gap-y-4 sm:py-8">
          {ITEMS.map(({ icon: Icon, label, tone }) => (
            <li
              key={label}
              className="inline-flex min-w-0 items-center gap-2.5 text-xs text-brand-ink-muted sm:text-sm"
            >
              <Icon
                aria-hidden
                strokeWidth={1.75}
                className={cn(
                  'size-3.5 shrink-0',
                  tone === 'neutral' ? 'text-brand-ink-subtle' : TONE_TEXT[tone],
                )}
              />
              {label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
