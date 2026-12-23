import { brand } from '@/lib/brand';
import { flows } from './data';
import { Container, ICONS, SectionHeader, type IconName } from './primitives';

/**
 * "How it connects" — the reason the product exists.
 *
 * Each column is one chain of cause and effect, drawn top to bottom, and
 * under it the rule that turns the alert into a task, written the way the
 * rules page shows it. A rule has exactly one action; the losing-streak one
 * ships enabled, the other two take a minute to add on the Rules page.
 */

const RULES: Record<string, { when: string; then: string }> = {
  trading: { when: '3 losing trades in a row', then: 'create task “Review recent trades”' },
  finance: { when: 'a budget is exceeded', then: 'create task “Review this month’s spending”' },
  goals: { when: 'a goal falls behind pace', then: 'create task “Catch up on savings”' },
};

function Step({ step, last }: { step: (typeof flows)[number]['steps'][number]; last: boolean }) {
  const Icon = ICONS[step.icon as IconName];
  return (
    <li className="relative flex gap-4 pb-6">
      {!last && (
        <span aria-hidden className="absolute top-7 bottom-1 left-2.5 w-px bg-brand-line" />
      )}
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" strokeWidth={1.75} />
      <div className="min-w-0">
        <p className="text-base font-medium text-brand-ink">{step.label}</p>
        <p className="mt-0.5 text-sm text-brand-ink-muted">{step.detail}</p>
      </div>
    </li>
  );
}

export function ConnectedFlows() {
  return (
    <section
      id="connected"
      className="scroll-mt-14 border-y border-brand-line bg-brand-card py-20 sm:py-28"
    >
      <Container className="flex flex-col gap-12 sm:gap-16">
        <SectionHeader
          title="Everything talks to everything else."
          body={`Separate apps stop at their own edge. In ${brand.name}, something that happens in one part of your life becomes action in another, through rules you can read, change and pause.`}
        />

        <div className="grid gap-12 md:grid-cols-3 md:gap-8">
          {flows.map((flow) => (
            <div key={flow.id} className="flex h-full flex-col">
              <h3 className="border-b border-brand-line pb-4 text-lg font-semibold">
                {flow.title}
              </h3>
              <ol aria-label={flow.title} className="mt-6 flex flex-1 flex-col">
                {flow.steps.map((step, s) => (
                  <Step key={step.label} step={step} last={s === flow.steps.length - 1} />
                ))}
              </ol>
              <p className="mt-2 rounded-[var(--radius-control)] bg-brand-canvas p-4 text-sm text-brand-ink-muted">
                <span className="font-semibold text-brand-ink">When</span> {RULES[flow.id]!.when},{' '}
                <span className="font-semibold text-brand-ink">then</span> {RULES[flow.id]!.then}.
              </p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
