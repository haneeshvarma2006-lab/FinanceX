import type { ReactNode } from 'react';
import { ListChecks, ShieldCheck, Wallet } from 'lucide-react';
import { losingStreak, tasksWeek, week } from './data';
import { Container, SectionHeader } from './primitives';
import { Panel, Rows, Rupees, Screen } from './screen';

/**
 * The weekly review: the one screen where tasks, money and trading are added
 * up together. The wording is what the review itself writes for a week like
 * this one (src/modules/review/analysis.ts).
 */
function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <li className="flex items-baseline justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
      <span className="text-text-muted">{label}</span>
      <span className="numeric text-base font-semibold text-text-primary">{children}</span>
    </li>
  );
}

export function Analytics() {
  const { money, trading } = week;

  return (
    <section id="analytics" className="scroll-mt-14 py-16 sm:py-24">
      <Container className="flex flex-col gap-10 sm:gap-12">
        <SectionHeader
          title="See the whole picture."
          body="Every week, your tasks, money and trading are added up on one page, and the costliest pattern in your own records is named at the top."
        />

        <Screen label="The weekly review, shown with example data" className="md:grid-cols-3">
          <Panel
            title="The one thing to fix"
            aside="Trading"
            className="border-warning/50 lg:p-6 md:col-span-2"
          >
            <p className="mt-2 font-display text-3xl leading-[1.1] font-bold tracking-display text-pretty text-text-primary sm:text-4xl">
              {losingStreak.length} losing trades in a row on Tuesday
            </p>
            <p className="max-w-prose text-sm text-pretty text-text-secondary">
              Losses that follow losses are usually taken at full size. Cutting size after the
              second loss caps the damage of a bad day.
            </p>
            <p className="mt-auto flex items-start gap-2 pt-3 text-sm text-text-secondary">
              <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-positive" />
              Covered: “Reduce risk after 2 losses in a row” (or a stricter rule) is on.
            </p>
          </Panel>

          <Panel title="What went well" className="lg:p-6">
            <Rows className="text-sm text-text-primary">
              <li className="flex items-start gap-3 py-3 first:pt-0">
                <Wallet aria-hidden className="mt-0.5 size-4 shrink-0 text-positive" />
                You kept {money.kept}% of what you earned
              </li>
              <li className="flex items-start gap-3 py-3">
                <ListChecks aria-hidden className="mt-0.5 size-4 shrink-0 text-positive" />
                {tasksWeek.completed} tasks done
              </li>
            </Rows>
          </Panel>

          {/* The phone picture stops at the finding, like the one in the hero. */}
          <Panel title="Tasks" className="hidden md:flex lg:p-6">
            <Rows>
              <Figure label="Done">{tasksWeek.completed}</Figure>
              <Figure label="Planned, done">
                {tasksWeek.plannedDone}/{tasksWeek.planned}
              </Figure>
              <Figure label="Overdue now">
                <span className="text-negative">{tasksWeek.overdue}</span>
              </Figure>
            </Rows>
          </Panel>

          <Panel title="Money" className="hidden md:flex lg:p-6">
            <Rows>
              <Figure label="In">
                <Rupees amount={money.income} className="text-positive" />
              </Figure>
              <Figure label="Out">
                <Rupees amount={money.spent} className="text-negative" />
              </Figure>
              <Figure label={`Biggest spend: ${money.topCategory.name}`}>
                <Rupees amount={money.topCategory.spent} />
              </Figure>
            </Rows>
          </Panel>

          <Panel title="Trading" className="hidden md:flex lg:p-6">
            <Rows>
              <Figure label="Closed">{trading.closed}</Figure>
              <Figure label="Win rate">{trading.winRate}%</Figure>
              <Figure label="Net">
                <Rupees amount={trading.net} signed />
              </Figure>
            </Rows>
          </Panel>
        </Screen>
      </Container>
    </section>
  );
}
