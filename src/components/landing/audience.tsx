import { brand } from '@/lib/brand';
import { cn } from '@/lib/cn';
import { personas } from './data';
import { FadeUp, Surface } from './motion';
import { Container, ICONS, SectionHeader, TONE_SOFT, type IconName } from './primitives';
import { Rail } from './rail';

/**
 * Who it is for.
 *
 * This sits where testimonials usually go, and on purpose it is not
 * testimonials. There are no customers yet whose words could be quoted, and
 * invented quotes with stock photos of people who never used the product are
 * fake reviews — misleading, and unlawful in the markets this is aimed at.
 * When real users say something worth quoting, with their permission, it
 * belongs here; until then this says plainly who the product is built for.
 */
export function Audience() {
  return (
    <section className="py-20 sm:py-28">
      <Container className="flex flex-col gap-12 sm:gap-16">
        <FadeUp>
          <SectionHeader
            eyebrow="Who it is for"
            title={
              <>
                Built for people <em>building wealth.</em>
              </>
            }
            body={`${brand.name} is for anyone who treats their time, money and risk as one portfolio — and wants the tools to agree.`}
          />
        </FadeUp>

        <Rail label="Who it is for" gridClassName="md:grid-cols-2 lg:grid-cols-4">
          {personas.map((persona, i) => {
            const Icon = ICONS[persona.icon as IconName];
            return (
              <FadeUp key={persona.who} delay={i * 0.06} className="h-full">
                <Surface className="h-full">
                  <figure className="flex h-full flex-col gap-8 p-6 sm:p-7">
                    <blockquote className="flex-1 font-serif text-2xl leading-[1.18] font-normal tracking-display text-pretty text-brand-ink">
                      {persona.line}
                    </blockquote>
                    <figcaption className="flex items-center gap-3 border-t border-brand-line/70 pt-5">
                      <span
                        aria-hidden
                        className={cn(
                          'inline-flex size-9 shrink-0 items-center justify-center rounded-full ring-1 ring-inset',
                          TONE_SOFT[persona.tone],
                        )}
                      >
                        <Icon className="size-4" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-brand-ink">{persona.who}</p>
                        <p className="text-xs text-brand-ink-subtle">{persona.role}</p>
                      </div>
                    </figcaption>
                  </figure>
                </Surface>
              </FadeUp>
            );
          })}
        </Rail>
      </Container>
    </section>
  );
}
