import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { Scale } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/money';
import { Sheet } from '@/components/ui/sheet';
import { EmptyState } from '@/components/ui/states';
import { dayIn, shortDay } from '@/lib/dates';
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

/** "Logged today", not "Logged Today"; months keep their capital. */
function dayInSentence(isoDay: string, today: string): string {
  return shortDay(isoDay, today).replace(/^(Today|Yesterday)$/, (day) => day.toLowerCase());
}

export default async function DecisionsPage() {
  const user = await requireUser();
  const today = todayFor(user.timezone);
  const decisions = await repo.listDecisions(user.id);

  const toView = (d: Decision): DecisionView => ({
    id: d.id,
    title: d.title,
    area: d.area as DecisionArea,
    reasoning: d.reasoning,
    expected: d.expected,
    confidence: d.confidence,
    madeOn: dayInSentence(dayIn(d.createdAt, user.timezone), today),
    reviewOnLabel: d.reviewOn ? dayInSentence(d.reviewOn, today) : null,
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
        title="Notes"
        description="Write a decision down now. Judge it later against what you wrote, not memory."
        action={
          <Sheet
            label="Log a decision"
            description="Write it down before you know how it turns out."
            className="w-full sm:w-auto"
          >
            <DecisionForm suggestedReview={addDays(today, DEFAULT_REVIEW_DAYS)} />
          </Sheet>
        }
      />
      <div className="-mt-2">
        <NotesTabs />
      </div>

      {views.length === 0 && (
        <Card>
          <EmptyState
            icon={<Scale aria-hidden className="size-5" />}
            title="No decisions yet"
            description="Log the next one that matters: a purchase, a trade plan, a job move. You pick the day to look back and judge it."
          />
        </Card>
      )}

      <DecisionList
        id="decisions-due"
        title="Ready to review"
        note="Their review day has come. Was each the right call?"
        decisions={due}
      />
      <DecisionList id="decisions-open" title="Waiting on the outcome" decisions={open} />
      <DecisionList
        id="decisions-reviewed"
        title="Reviewed"
        note={
          <>
            <span className="numeric font-semibold text-text-primary">
              {`${Math.round((right / reviewed.length) * 100)}%`}
            </span>{' '}
            {`right calls, ${right} of ${reviewed.length}`}
          </>
        }
        decisions={reviewed}
      />
    </div>
  );
}

function DecisionList({
  id,
  title,
  note,
  decisions,
}: {
  id: string;
  title: string;
  note?: ReactNode;
  decisions: DecisionView[];
}) {
  if (decisions.length === 0) return null;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2
          id={id}
          className="text-lg leading-tight font-semibold tracking-tight text-text-primary"
        >
          {title}
        </h2>
        {note && <p className="text-sm text-text-secondary">{note}</p>}
      </div>
      <Card as="div">
        <div className="divide-y divide-border-subtle">
          {decisions.map((d) => (
            <DecisionItem key={d.id} decision={d} />
          ))}
        </div>
      </Card>
    </section>
  );
}
