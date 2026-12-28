import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpenText } from 'lucide-react';
import { monthName, storyOf, storyShare } from '@nestedflow/domain/finance';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/money';
import { EmptyState } from '@/components/ui/states';
import { requireUser } from '@/lib/auth/current-user';
import { getEnv } from '@/lib/env';
import { todayFor } from '@/modules/dashboard/service';
import { shiftMonth } from '@/modules/finance/insights';
import { monthFacts, storyMonth } from '@/modules/review/story';
import { Player } from './player';

export const metadata: Metadata = { title: 'Your month' };

export default async function StoryPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requireUser();
  const today = todayFor(user.timezone);
  const month = storyMonth(today, (await searchParams).month);
  const facts = await monthFacts(user, month, today);
  const slides = storyOf(facts);
  const before = shiftMonth(month, -1);

  if (slides.length === 0) {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader title={`Your ${monthName(month)}`} />
        <Card>
          <EmptyState
            icon={<BookOpenText aria-hidden className="size-5" />}
            title="Nothing to tell yet"
            description="Add a payment, finish a task or close a trade, and the month starts to have a story."
            action={
              <Link href="/finance" className="text-sm font-medium text-accent hover:underline">
                Go to Finance
              </Link>
            }
          />
        </Card>
      </div>
    );
  }
  return (
    <Player
      key={month}
      slides={slides}
      share={storyShare(facts, getEnv().APP_URL)}
      before={{ href: `/story?month=${before}`, label: monthName(before) }}
    />
  );
}
