import type { Metadata } from 'next';
import { toDecimalString, type Currency } from '@nestedflow/domain/money';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/money';
import { requireUser } from '@/lib/auth/current-user';
import { SPENDABLE } from '@/modules/finance/ahead';
import * as repo from '@/modules/finance/repository';
import { SetRightForm } from './form';

export const metadata: Metadata = { title: 'Fix my numbers' };

/** One place to say what is really there, for when the sum has drifted from the bank's. */
export default async function SetRightPage() {
  const user = await requireUser();
  const [accounts, balances] = await Promise.all([
    repo.listAccounts(user.id),
    repo.accountBalances(user.id),
  ]);
  return (
    <div className="flex max-w-xl flex-col gap-8">
      <PageHeader
        title="Fix my numbers"
        description="Open your bank app, and type what it says. Your payments stay as they are."
      />
      <Card className="p-5 sm:p-7">
        <SetRightForm
          payday={user.payday}
          accounts={accounts
            .filter((a) => SPENDABLE.has(a.kind))
            .map((a) => ({
              id: a.id,
              name: a.name,
              currency: a.currency,
              balance: toDecimalString(balances.get(a.id) ?? 0n, a.currency as Currency),
            }))}
        />
      </Card>
    </div>
  );
}
