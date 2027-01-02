import type { Metadata } from 'next';
import Link from 'next/link';
import { toDecimalString, type Currency } from '@nestedflow/domain/money';
import { PageHeader } from '@/components/ui/money';
import { requireUser } from '@/lib/auth/current-user';
import { shortDay } from '@/lib/dates';
import { todayFor } from '@/modules/dashboard/service';
import { favouritePlace, moneyAhead } from '@/modules/finance/ahead';
import { CanIBuy } from './can-i-buy';

export const metadata: Metadata = { title: 'Can I buy it?' };

export default async function CanBuyPage() {
  const user = await requireUser();
  const today = todayFor(user.timezone);
  const currency = user.baseCurrency as Currency;
  const [ahead, usual] = await Promise.all([
    moneyAhead(user.id, currency, today),
    favouritePlace(user.id, currency, today),
  ]);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Can I buy it?"
        description={
          ahead.payer
            ? `Counting to ${shortDay(ahead.until, today)}, when ${ahead.payer} usually pays you. Change any number that is not right.`
            : ahead.balanceMinor > 0n
              ? 'Filled in from your accounts and bills. Change any number that is not right.'
              : 'Type the price and what you have.'
        }
      />
      <CanIBuy
        currency={currency}
        today={today}
        known={{
          balance: ahead.balanceMinor > 0n ? toDecimalString(ahead.balanceMinor, currency) : '',
          bills: ahead.billsMinor > 0n ? toDecimalString(ahead.billsMinor, currency) : '',
          days: ahead.days,
          usualPerDayMinor: ahead.usualPerDayMinor,
          usual,
          leftTodayMinor: ahead.leftTodayMinor,
        }}
      />
      <p className="max-w-prose text-xs text-pretty text-text-muted">
        A sum from the numbers above, not financial advice. A bill you have not added is not
        counted.{' '}
        <Link href="/finance/set-right" className="font-medium text-accent hover:underline">
          Fix my balance or payday
        </Link>
      </p>
    </div>
  );
}
