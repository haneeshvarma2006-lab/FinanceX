import type { Metadata } from 'next';
import { NotebookPen, Scale } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody, Stat, StatGrid } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/money';
import { Sheet } from '@/components/ui/sheet';
import { EmptyState } from '@/components/ui/states';
import { todayFor } from '@/modules/dashboard/service';
import * as repo from '@/modules/decisions/repository';
import type { Decision } from '@/modules/decisions/schema';
import type { DecisionArea, Verdict } from '@/modules/decisions/validators';
import { NotesTabs } from '../tabs';
import { DecisionForm, DecisionItem, type DecisionView } from './views';

export const metadata: Metadata = { title: 'Decisions' };

/** Most decisions show their result within a month; the date is editable. */
const DEFAULT_REVIEW_DAYS = 30;

function addDays(isoDay: string, days: number): string {
  const date = new Date(`${isoDay}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export default async function DecisionsPage() {
  const user = await requireUser();
  const today = todayFor(user.timezone);
  const decisions = await repo.listDecisions(user.id);

  const locale = user.locale || 'en-IN';
  const made = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: user.timezone,
  });
  const reviewDay = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

  const toView = (d: Decision): DecisionView => ({
    id: d.id,
    title: d.title,
    area: d.area as DecisionArea,
    reasoning: d.reasoning,
    expected: d.expected,
    confidence: d.confidence,
    madeOn: made.format(d.createdAt),
    reviewOnLabel: d.reviewOn ? reviewDay.format(new Date(`${d.reviewOn}T12:00:00Z`)) : null,
    due: !d.verdict && d.reviewOn !== null && d.reviewOn <= today,
    verdict: d.verdict as Verdict | null,
    outcome: d.outcome,
  });

  const views = decisions.map(toView);
  const due = views.filter((d) => d.due);
  const open = views.filter((d) => !d.verdict && !d.due);
  const reviewed = views.filter((d) => d.verdict);
  const right = reviewed.filter((d) => d.verdict === 'right').length;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Diary"
        icon={<NotebookPen />}
        title="Notes"
        description="Write a decision down now. Judge it later against what you wrote, not memory."
      />
      <div className="-mt-2">
        <NotesTabs />
      </div>

      {reviewed.length > 0 && (
        <Card>
          <CardBody>
            <StatGrid columns={3}>
              <Stat label="Decisions logged" value={String(views.length)} />
              <Stat label="Reviewed" value={String(reviewed.length)} />
              <Stat
                label="Right calls"
                value={`${Math.round((right / reviewed.length) * 100)}%`}
                detail={`${right} of ${reviewed.length} reviewed`}
              />
            </StatGrid>
          </CardBody>
        </Card>
      )}

      {due.length > 0 && (
        <section aria-labelledby="decisions-due" className="flex flex-col gap-4">
          <div className="px-1">
            <h2
              id="decisions-due"
              className="font-serif text-3xl leading-[1.05] font-normal tracking-display text-text-primary"
            >
              Ready to review
            </h2>
            <p className="mt-1.5 text-sm text-text-secondary">
              Their review day has come. Was each the right call?
            </p>
          </div>
          <Card as="div" tone="warning">
            <div className="divide-y divide-border-subtle/70">
              {due.map((d) => (
                <DecisionItem key={d.id} decision={d} />
              ))}
            </div>
          </Card>
        </section>
      )}

      <Card>
        <CardBody className="flex flex-col gap-5 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <span
              aria-hidden
              className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-surface-overlay text-text-secondary ring-1 ring-border-subtle ring-inset"
            >
              <Scale className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="font-serif text-3xl leading-[1.05] font-normal tracking-display text-text-primary">
                Made a call?
              </p>
              <p className="mt-1 text-sm text-text-secondary">
                Thirty seconds now saves you from hindsight later.
              </p>
            </div>
          </div>
          <Sheet
            label="Log a decision"
            description="Write it down before you know how it turns out."
            className="w-full sm:w-auto"
          >
            <DecisionForm suggestedReview={addDays(today, DEFAULT_REVIEW_DAYS)} />
          </Sheet>
        </CardBody>
      </Card>

      {views.length === 0 && (
        <Card>
          <EmptyState
            icon={<Scale aria-hidden className="size-5" />}
            title="No decisions yet"
            description="Log the next one that matters — a purchase, a trade plan, a job move. In a month you will know whether your judgement is getting better."
          />
        </Card>
      )}

      {open.length > 0 && (
        <section aria-labelledby="decisions-open" className="flex flex-col gap-4">
          <h2
            id="decisions-open"
            className="px-1 font-serif text-3xl leading-[1.05] font-normal tracking-display text-text-primary"
          >
            Waiting on the outcome
          </h2>
          <Card as="div">
            <div className="divide-y divide-border-subtle/70">
              {open.map((d) => (
                <DecisionItem key={d.id} decision={d} />
              ))}
            </div>
          </Card>
        </section>
      )}

      {reviewed.length > 0 && (
        <section aria-labelledby="decisions-reviewed" className="flex flex-col gap-4">
          <h2
            id="decisions-reviewed"
            className="px-1 font-serif text-3xl leading-[1.05] font-normal tracking-display text-text-primary"
          >
            Reviewed
          </h2>
          <Card as="div">
            <div className="divide-y divide-border-subtle/70">
              {reviewed.map((d) => (
                <DecisionItem key={d.id} decision={d} />
              ))}
            </div>
          </Card>
        </section>
      )}
    </div>
  );
}
