import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { brand } from '@/lib/brand';
import { budgets, EXAMPLE_NOTE, goals, losingStreak } from './data';
import { Container, SectionHeader } from './primitives';
import { BudgetRow, GoalRow, Panel, Rows, Rupees, TaskRow } from './screen';

/**
 * "How it connects": the part only a combined system can do.
 *
 * Each row is one chain of cause and effect, read left to right: what
 * happened, the rule that was watching, and the task it leaves behind. The
 * rule is worded the way the Rules page words it. Only the losing-streak rule
 * creates a task out of the box; the budget and goal starters send a
 * notification, and the line under the rows says so.
 */
function Flow({
  title,
  cause,
  rule,
  task,
}: {
  title: string;
  cause: ReactNode;
  rule: { name: string; when: string };
  task: string;
}) {
  return (
    <div className="border-t border-brand-line pt-8">
      <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
      <div className="mt-5 grid gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-3">
        <Panel className="justify-center">
          <Rows>{cause}</Rows>
        </Panel>
        <Arrow />
        <Panel className="justify-center" title={rule.name}>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
            <dt className="text-text-muted">When</dt>
            <dd className="text-pretty text-text-primary">{rule.when}</dd>
            <dt className="text-text-muted">Then</dt>
            <dd className="text-text-primary">create a task</dd>
          </dl>
        </Panel>
        <Arrow />
        <Panel className="justify-center">
          <Rows>
            <TaskRow title={task} when="Today" />
          </Rows>
        </Panel>
      </div>
    </div>
  );
}

function Arrow() {
  return (
    <ArrowRight
      aria-hidden
      className="size-5 rotate-90 place-self-center text-accent md:rotate-0"
      strokeWidth={1.75}
    />
  );
}

export function ConnectedFlows() {
  return (
    <section
      id="connected"
      className="scroll-mt-14 border-y border-brand-line bg-surface-sunken py-16 sm:py-24"
    >
      <Container className="flex flex-col gap-10 sm:gap-12">
        <SectionHeader
          title="Everything talks to everything else."
          body={`Separate apps stop at their own edge. In ${brand.name}, something that happens in one part of your life becomes action in another, through rules you can read, change and pause.`}
        />

        <div className="flex flex-col gap-10 sm:gap-12">
          <Flow
            title="A losing streak becomes a lesson"
            cause={losingStreak.map((trade) => (
              <li
                key={trade.symbol}
                className="flex items-center justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0"
              >
                <span className="min-w-0 text-text-primary">{trade.symbol}</span>
                <Rupees amount={trade.pnl} signed className="font-semibold" />
              </li>
            ))}
            rule={{ name: 'Review after losing trades', when: '3 or more losing trades in a row' }}
            task="Review the last three losing trades"
          />
          <Flow
            title="An overspend becomes a review"
            cause={<BudgetRow budget={budgets.dining} />}
            rule={{
              name: 'Budget exceeded',
              when: 'spending in a category has passed its budget',
            }}
            task="Review this month’s spending"
          />
          <Flow
            title="A slipping goal becomes a plan"
            cause={<GoalRow goal={goals.deposit} />}
            rule={{
              name: 'Goal falling behind',
              when: 'a goal has made less progress than its elapsed time',
            }}
            task="Catch up on savings"
          />
        </div>

        <div className="flex flex-col gap-2 text-sm text-pretty text-brand-ink-muted">
          <p className="max-w-2xl">
            The losing-streak rule is on from the day you sign up. Budgets and goals start out as
            notifications; add a rule of your own to get a task instead.
          </p>
          <p className="text-xs text-brand-ink-subtle">{EXAMPLE_NOTE}</p>
        </div>
      </Container>
    </section>
  );
}
