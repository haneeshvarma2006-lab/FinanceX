import type { Metadata } from 'next';
import { HandCoins } from 'lucide-react';
import type { Currency } from '@nestedflow/domain/money';
import { Card, CardHeader } from '@/components/ui/card';
import { Money, PageHeader } from '@/components/ui/money';
import { Sheet } from '@/components/ui/sheet';
import { EmptyState } from '@/components/ui/states';
import { requireUser } from '@/lib/auth/current-user';
import { shortDay } from '@/lib/dates';
import { todayFor } from '@/modules/dashboard/service';
import { friendsOf } from '@/modules/finance/friends';
import { IouActions, Remind, SplitForm, UpiForm } from './forms';

export const metadata: Metadata = { title: 'Friends' };

const ROW = 'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3';

/** Who owes whom. A payment that matches ticks itself off (modules/finance/friends.ts). */
export default async function FriendsPage() {
  const user = await requireUser();
  const today = todayFor(user.timezone);
  const { open, settled, names } = await friendsOf(user.id);

  const people = new Map<string, typeof open>();
  for (const iou of open) {
    const key = `${iou.person.toLowerCase()} ${iou.currency}`;
    people.set(key, [...(people.get(key) ?? []), iou]);
  }
  const split = (
    <Sheet label="Split a bill" description="With friends, or something one of you borrowed.">
      <SplitForm names={names} />
    </Sheet>
  );

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Friends"
        description="Who owes whom. When a payment matches, it ticks itself off."
        action={open.length > 0 && split}
      />
      {open.length === 0 && (
        <Card>
          <EmptyState
            icon={<HandCoins aria-hidden className="size-5" />}
            title="All square"
            description="Split a dinner, a trip or a cab here, and stop keeping it in your head."
            action={split}
          />
        </Card>
      )}
      {people.size > 0 && (
        <div className="cascade-grid grid gap-4 md:grid-cols-2 lg:gap-5">
          {[...people.values()].map((theirs) => {
            const { person, currency } = theirs[0]!;
            const total = theirs.reduce((sum, i) => sum + i.amountMinor, 0n);
            const size = total < 0n ? -total : total;
            return (
              <Card key={theirs[0]!.id}>
                <CardHeader
                  title={person}
                  description={total === 0n ? 'Even' : total > 0n ? 'owes you' : 'you owe'}
                  action={
                    <Money
                      minor={size}
                      currency={currency as Currency}
                      className="text-xl font-semibold text-text-primary"
                    />
                  }
                />
                <ul className="divide-y divide-border-subtle border-t border-border-subtle">
                  {theirs.map((iou) => (
                    <li key={iou.id} className={ROW}>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm wrap-anywhere text-text-primary">
                          {iou.note ?? 'No note'}
                        </span>
                        <span className="numeric mt-0.5 block text-xs text-text-muted">
                          <Money
                            minor={iou.amountMinor < 0n ? -iou.amountMinor : iou.amountMinor}
                            currency={currency as Currency}
                          />
                          {`, ${shortDay(iou.createdOn, today)}`}
                          {iou.amountMinor < 0n && total > 0n && ', you owe this'}
                          {iou.saidPaidOn && (
                            <strong className="text-text-primary">, says it is paid</strong>
                          )}
                        </span>
                      </span>
                      <IouActions id={iou.id} name={`${person}, ${iou.note ?? 'no note'}`} />
                    </li>
                  ))}
                </ul>
                {total > 0n && (
                  <div className="border-t border-border-subtle px-5 py-3">
                    <Remind
                      person={person}
                      totalMinor={total}
                      currency={currency as Currency}
                      notes={theirs.flatMap((i) => (i.amountMinor > 0n && i.note) || [])}
                    />
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
      {open.length > 0 && (
        <Card className="p-5">
          <UpiForm upiId={user.upiId} />
        </Card>
      )}
      {settled.length > 0 && (
        <Card>
          <CardHeader title="Paid" />
          <ul className="divide-y divide-border-subtle border-t border-border-subtle">
            {settled.map((iou) => (
              <li key={iou.id} className={ROW}>
                <span className="min-w-0 flex-1 text-sm wrap-anywhere text-text-secondary">
                  {iou.person}
                  <span className="block text-xs text-text-muted">
                    {[iou.note, shortDay(iou.settledOn!, today), iou.settledById && 'by itself']
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </span>
                <Money
                  minor={iou.amountMinor < 0n ? -iou.amountMinor : iou.amountMinor}
                  currency={iou.currency as Currency}
                  className="text-sm text-text-secondary"
                />
                <IouActions id={iou.id} name={`${iou.person}, ${iou.note ?? 'no note'}`} paid />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
