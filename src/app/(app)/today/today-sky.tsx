import { Suspense, type ReactNode } from 'react';
import Link from 'next/link';
import { BookOpenText, HandCoins } from 'lucide-react';
import { greetingFor } from '@nestedflow/domain/productivity';
import { leftText, monthName, roughly, todayFigure } from '@nestedflow/domain/finance';
import { formatMoney, type Currency } from '@nestedflow/domain/money';
import { Sky } from '@/components/sky';
import { cn } from '@/lib/cn';
import { weatherIn } from '@/lib/weather';
import type { Ahead } from '@/modules/finance/ahead';
import { storyMonth } from '@/modules/review/story';

const PILL =
  'inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] px-4.5 text-sm font-semibold transition-colors duration-[var(--duration-fast)]';

/**
 * The top of the day: the date, the sky where the person is, and what there is
 * to spend. The page never waits for the weather: the sky follows the clock
 * until it arrives, and stays that way when it does not.
 */
export function TodaySky(props: {
  today: string;
  hour: number;
  date: string;
  name: string;
  currency: Currency;
  ahead: Ahead;
  hasMoney: boolean;
  hasStory: boolean;
}) {
  return (
    <Suspense fallback={<Banner {...props} />}>
      <WithWeather {...props} />
    </Suspense>
  );
}

type Props = Parameters<typeof TodaySky>[0];

async function WithWeather(props: Props) {
  const weather = await weatherIn();
  return (
    <Banner
      {...props}
      sky={<Sky hour={props.hour} kind={weather?.sky} />}
      weather={
        weather && (
          <>
            {`, ${weather.degrees}° in ${weather.city}. `}
            <a href="https://open-meteo.com/" className="underline underline-offset-2">
              Weather data by Open-Meteo.com
            </a>
          </>
        )
      }
    />
  );
}

function Banner({
  today,
  hour,
  date,
  name,
  currency,
  ahead,
  hasMoney,
  hasStory,
  sky = <Sky hour={hour} />,
  weather,
}: Props & { sky?: ReactNode; weather?: ReactNode }) {
  const spendable = hasMoney && ahead.balanceMinor > 0n;
  const figure = todayFigure(ahead);
  return (
    <header className="relative isolate overflow-hidden rounded-[var(--radius-card)] px-5 pt-6 pb-6 text-slab-ink sm:px-8 sm:pt-8 sm:pb-8">
      {sky}
      <p className="text-sm font-medium opacity-90">
        {date}
        {weather}
      </p>
      <h1 className="mt-1 text-xl font-semibold tracking-tight">
        {greetingFor(today, hour)}, {name}
      </h1>
      {spendable ? (
        <div className="mt-6">
          <p className="font-display text-5xl leading-none font-bold tracking-display sm:text-6xl">
            {roughly(figure.minor, currency)}
            <span className="mt-2 block text-xl font-semibold tracking-tight sm:mt-0 sm:ml-3 sm:inline sm:text-2xl">
              {figure.label}
            </span>
          </p>
          <p className="mt-3 max-w-md text-sm text-pretty opacity-90">
            {leftText(ahead, currency, today)}{' '}
            <Link href="/finance/set-right" className="font-medium underline underline-offset-2">
              Fix my numbers
            </Link>
          </p>
        </div>
      ) : (
        <p className="mt-6 max-w-md text-base text-pretty opacity-90">
          {hasMoney ? (
            <>
              Your money shows {formatMoney(ahead.balanceMinor, currency)}. Not what your bank says?{' '}
              <Link href="/finance/set-right" className="font-medium underline underline-offset-2">
                Fix my numbers
              </Link>
            </>
          ) : (
            'Thinking of buying something? See if it fits before you pay.'
          )}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/finance/can-buy"
          className={cn(PILL, 'bg-slab-ink text-slab hover:bg-slab-ink/90')}
        >
          <HandCoins aria-hidden className="size-4" />
          Can I buy it?
        </Link>
        {hasStory && (
          <Link
            href="/story"
            className={cn(PILL, 'border border-slab-ink/50 text-slab-ink hover:bg-slab-ink/12')}
          >
            <BookOpenText aria-hidden className="size-4" />
            Your {monthName(storyMonth(today))}
          </Link>
        )}
      </div>
    </header>
  );
}
