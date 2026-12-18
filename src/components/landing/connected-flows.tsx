import { ArrowDown, Workflow } from 'lucide-react';
import { brand } from '@/lib/brand';
import { flows } from './data';
import { FadeUp, Surface } from './motion';
import { Container, SectionHeader, ToneChip, type IconName } from './primitives';
import { Rail } from './rail';

/**
 * "How it connects" — the reason the product exists.
 *
 * Each column is one chain of cause and effect, drawn top to bottom: a
 * domain-coloured chip per step, joined by a quiet hairline. The chain's own
 * colour shows once, as a lit top edge, so the eye reads four steps of one
 * event rather than four unrelated boxes.
 *
 * Under each chain is the rule that turns the alert into a task, written the
 * way the rules page shows it. A rule has exactly one action; the losing-streak
 * one ships enabled, the other two take a minute to add on the Rules page.
 *
 * That is the honest version of "intelligent": the product does this because
 * of a rule you can read, pause and edit — not a black box.
 */

const RULES: Record<string, { when: string; then: string }> = {
  trading: { when: '3 losing trades in a row', then: 'create task “Review recent trades”' },
  finance: { when: 'a budget is exceeded', then: 'create task “Review this month’s spending”' },
  goals: { when: 'a goal falls behind pace', then: 'create task “Catch up on savings”' },
};

function Step({ step, last }: { step: (typeof flows)[number]['steps'][number]; last: boolean }) {
  return (
    <li className="relative flex flex-col">
      <div className="flex items-start gap-3.5">
        <ToneChip tone={step.tone} icon={step.icon as IconName} />
        <div className="min-w-0 pt-0.5">
          <p className="text-sm font-medium text-brand-ink">{step.label}</p>
          <p className="mt-0.5 text-xs text-brand-ink-muted">{step.detail}</p>
        </div>
      </div>

      {!last && <div aria-hidden className="ml-4.5 h-7 w-px -translate-x-px bg-brand-line" />}
    </li>
  );
}

export function ConnectedFlows() {
  return (
    <section
      id="connected"
      className="relative scroll-mt-20 border-y border-brand-line/60 py-20 sm:py-28"
    >
      <div aria-hidden className="lp-dots lp-dots-band pointer-events-none absolute inset-0" />

      <Container className="relative flex flex-col gap-12 sm:gap-16">
        <FadeUp>
          <SectionHeader
            eyebrow="How it connects"
            title={
              <>
                Everything talks to <em>everything else.</em>
              </>
            }
            body={`Separate apps stop at their own edge. In ${brand.name}, something that happens in one part of your life becomes action in another — automatically, through rules you can read and change.`}
          />
        </FadeUp>

        <Rail label="Three chains of cause and effect" gridClassName="md:grid-cols-3">
          {flows.map((flow, i) => (
            <FadeUp key={flow.id} delay={i * 0.08} className="h-full">
              <Surface edge={flow.tone} className="h-full">
                <div className="flex h-full flex-col gap-6 p-6 sm:p-7">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-base font-semibold tracking-tight text-brand-ink">
                      {flow.title}
                    </h3>
                    <span className="font-serif text-2xl leading-none text-brand-ink-subtle">
                      0{i + 1}
                    </span>
                  </div>

                  <ol aria-label={flow.title} className="flex flex-col">
                    {flow.steps.map((step, s) => (
                      <Step key={step.label} step={step} last={s === flow.steps.length - 1} />
                    ))}
                  </ol>

                  <div className="mt-auto rounded-xl border border-brand-line/70 bg-brand-canvas/70 p-3.5 font-code text-2xs leading-relaxed">
                    <p className="mb-1 inline-flex items-center gap-1.5 text-brand-ink-subtle">
                      <Workflow aria-hidden className="size-3" /> The rule behind it
                    </p>
                    <p className="text-brand-ink-muted">
                      <span className="text-brand-ink">When</span> {RULES[flow.id]!.when}
                    </p>
                    <p className="text-brand-ink-muted">
                      <span className="text-brand-ink">Then</span> {RULES[flow.id]!.then}
                    </p>
                  </div>
                </div>
              </Surface>
            </FadeUp>
          ))}
        </Rail>

        <FadeUp className="flex justify-center">
          <p className="inline-flex items-center gap-2 text-sm text-brand-ink-muted">
            <ArrowDown aria-hidden className="size-4 text-brand-ink-subtle" />
            Every rule is visible, editable, and can be paused. Nothing happens you cannot see.
          </p>
        </FadeUp>
      </Container>
    </section>
  );
}
