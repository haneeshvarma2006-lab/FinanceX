import { ChevronRight } from 'lucide-react';
import {
  placeNames,
  placesIn,
  reviewPayments,
  sampleStatement,
  wheelOf,
} from '@nestedflow/domain/finance';
import { formatMoney } from '@nestedflow/domain/money';
import { Card } from '@/components/ui/card';
import { SpendingWheel } from '../insights/wheel';

const money = (minor: bigint) => formatMoney(minor, 'INR');

/** What an import gives, shown on made-up payments. Nothing here can be saved. */
export function SampleStatement({ today }: { today: string }) {
  const { body, mapping } = sampleStatement(today);
  const { payments } = reviewPayments(body, mapping, 'INR', {}, new Map());
  const places = placesIn(payments);
  const names = placeNames(places.map((p) => p.name));
  const total = places.reduce((sum, p) => sum + p.spentMinor, 0n);

  const wheel = (rows: { id: string; name: string; spentMinor: bigint }[]) =>
    wheelOf(rows.sort((a, b) => Number(b.spentMinor - a.spentMinor))).map(
      ({ spentMinor, ...part }) => ({ ...part, amount: money(spentMinor) }),
    );
  const byCategory = new Map<string, bigint>();
  for (const { category, spentMinor } of places) {
    byCategory.set(category ?? 'none', (byCategory.get(category ?? 'none') ?? 0n) + spentMinor);
  }

  return (
    <Card>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 rounded-[var(--radius-card)] px-5 py-4 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold text-text-primary">
              Try a sample statement
            </span>
            <span className="block text-sm text-text-secondary">
              See what you get before you use your own.
            </span>
          </span>
          <ChevronRight
            aria-hidden
            className="size-5 shrink-0 text-text-muted transition-transform group-open:rotate-90"
          />
        </summary>
        <p className="mx-5 mb-4 rounded-[var(--radius-control)] bg-accent-soft px-4 py-3 text-sm text-text-primary">
          This is a sample with {payments.length} made-up payments. Nothing here is saved.
        </p>
        <SpendingWheel
          total={money(total)}
          views={[
            {
              id: 'places',
              label: 'Apps and shops',
              parts: wheel(
                places.map((p) => ({ ...p, id: p.key, name: names.get(p.name) ?? p.name })),
              ),
            },
            {
              id: 'categories',
              label: 'Categories',
              parts: wheel(
                [...byCategory].map(([id, spentMinor]) => ({
                  id,
                  name: id === 'none' ? 'No category' : id,
                  spentMinor,
                })),
              ),
            },
          ]}
        />
      </details>
    </Card>
  );
}
