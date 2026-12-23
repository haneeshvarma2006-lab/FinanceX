import type { Metadata } from 'next';
import { CheckCircle2, Target } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { PageHeader } from '@/components/ui/money';
import { dayIn, midSentence, shortDay } from '@/lib/dates';
import { Sheet } from '@/components/ui/sheet';
import * as repo from '@/modules/productivity/repository';
import * as financeRepo from '@/modules/finance/repository';
import * as tradingRepo from '@/modules/trading/repository';
import * as productivity from '@/modules/productivity/service';
import { AddGoalForm, GoalRow, type GoalTasks } from './views';
import { TasksTabs } from '../tabs';

export const metadata: Metadata = { title: 'Goals' };

function todayFor(timezone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
}

export default async function GoalsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const user = await requireUser();
  const { new: opening } = await searchParams;
  const today = todayFor(user.timezone);

  // Goals that follow an account are brought up to date before they render.
  await productivity.syncLinkedGoals(user.id);

  const [goals, habits, accounts, tradingAccounts] = await Promise.all([
    repo.listGoals(user.id),
    repo.listHabits(user.id),
    financeRepo.listAccounts(user.id),
    tradingRepo.listTradingAccounts(user.id),
  ]);

  const active = goals.filter((g) => g.status === 'active');
  const closed = goals.filter((g) => g.status !== 'active');

  const linkedTasks = await repo.listTasks(user.id, {
    goalIds: active.map((g) => g.id),
    status: ['todo', 'doing', 'done'],
    limit: 500,
  });
  const tasksFor = (goalId: string): GoalTasks => {
    const mine = linkedTasks.filter((t) => t.goalId === goalId);
    return {
      open: mine.filter((t) => t.status !== 'done').map((t) => ({ id: t.id, title: t.title })),
      done: mine.filter((t) => t.status === 'done').length,
    };
  };
  const accountName = new Map(accounts.map((a) => [a.id, a.name]));
  const tradingName = new Map(tradingAccounts.map((a) => [a.id, a.name]));
  const sourceFor = (goal: (typeof goals)[number]): string | null =>
    goal.accountId
      ? `the balance of ${accountName.get(goal.accountId) ?? 'a linked account'}`
      : goal.tradingAccountId
        ? `profit on ${tradingName.get(goal.tradingAccountId) ?? 'a trading account'}`
        : null;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Goals"
        description="What you're working toward. Tasks, money and trades all point here."
        action={
          <Sheet
            label="New goal"
            description="Something you can measure, with a date to reach it by."
            defaultOpen={opening === 'goal'}
            className="w-full sm:w-auto"
          >
            <AddGoalForm
              habits={habits.map((h) => ({ id: h.id, name: h.name }))}
              accounts={accounts.map((a) => ({ id: a.id, name: a.name, currency: a.currency }))}
              tradingAccounts={tradingAccounts.map((a) => ({
                id: a.id,
                name: a.name,
                currency: a.currency,
              }))}
            />
          </Sheet>
        }
      />

      <div className="-mt-2">
        <TasksTabs />
      </div>

      {goals.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Target aria-hidden className="size-5" />}
            title="No goals yet"
            description="Tap New goal and pick one thing to reach this quarter: a number and a date."
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-xl leading-tight font-bold tracking-display text-text-primary">
              Active
            </h2>
            <p className="numeric text-xs text-text-muted">{`${active.length} in progress`}</p>
          </div>
          {active.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Target aria-hidden className="size-5" />}
                title="Nothing in progress"
                description="Tap New goal to pick what comes next."
              />
            </Card>
          ) : (
            <Card className="divide-y divide-border-subtle">
              {active.map((goal) => (
                <GoalRow
                  key={goal.id}
                  progress={JSON.parse(JSON.stringify(productivity.describeProgress(goal, today)))}
                  source={sourceFor(goal)}
                  tasks={tasksFor(goal.id)}
                  today={today}
                />
              ))}
            </Card>
          )}
        </div>
      )}

      {closed.length > 0 && (
        <Card>
          <CardHeader title="Completed" description={`${closed.length} finished`} />
          <CardBody className="p-0">
            <ul className="divide-y divide-border-subtle border-t border-border-subtle">
              {closed.map((goal) => (
                <li
                  key={goal.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-2.5 text-text-primary">
                    <CheckCircle2 aria-hidden className="size-4 shrink-0 text-accent" />
                    <span className="truncate">{goal.title}</span>
                  </span>
                  <span className="numeric shrink-0 text-xs text-text-muted">
                    {goal.achievedAt
                      ? `Achieved ${midSentence(shortDay(dayIn(goal.achievedAt, user.timezone), today))}`
                      : goal.status === 'achieved'
                        ? 'Achieved'
                        : 'Stopped'}
                  </span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
