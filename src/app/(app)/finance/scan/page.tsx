import type { Metadata } from 'next';
import { ScanLine } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/money';
import { EmptyState } from '@/components/ui/states';
import type { Currency } from '@nestedflow/domain/money';
import { todayFor } from '@/modules/dashboard/service';
import { billPhotosEnabled } from '@/modules/finance/bills';
import * as repo from '@/modules/finance/repository';
import { BillScanner } from './scanner';
import { Sheet } from '@/components/ui/sheet';
import { AddAccountForm } from '../forms';

export const metadata: Metadata = { title: 'Scan a bill' };

export default async function ScanBillPage() {
  const user = await requireUser();
  const [accounts, categories] = await Promise.all([
    repo.listAccounts(user.id),
    repo.listCategories(user.id),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Scan a bill"
        description="Photograph a bill and its total, date and shop are filled in for you to check."
      />
      {accounts.length === 0 ? (
        // A bill becomes an expense from one of your accounts, so the first
        // one is made right here rather than by sending you elsewhere.
        <Card>
          <EmptyState
            icon={<ScanLine aria-hidden className="size-5" />}
            title="First, where did the money come from?"
            description="Add the account you pay from: cash, a bank account or a card. Then the camera opens."
            action={
              <Sheet label="New account" description="Cash, a bank account or a card." defaultOpen>
                <AddAccountForm defaultCurrency={user.baseCurrency as Currency} />
              </Sheet>
            }
          />
        </Card>
      ) : (
        <Card className="w-full max-w-4xl">
          <CardBody className="py-5 sm:p-7">
            <BillScanner
              accounts={accounts.map((a) => ({ id: a.id, name: a.name, currency: a.currency }))}
              categories={categories
                .filter((c) => c.kind === 'expense')
                .map((c) => ({ id: c.id, name: c.name }))}
              today={todayFor(user.timezone)}
              canKeepPhotos={billPhotosEnabled()}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
