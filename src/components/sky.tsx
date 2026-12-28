import { lightAt } from '@nestedflow/domain/productivity';
import { cn } from '@/lib/cn';
import type { Sky as Kind } from '@/lib/weather';

const CLOUD = 'M22 40a14 14 0 0 1 2-28 20 20 0 0 1 38-3 15 15 0 0 1 6 31z';
const STARS = [
  [40, 34],
  [96, 70],
  [150, 28],
  [206, 88],
  [262, 40],
  [236, 128],
  [350, 118],
  [382, 52],
] as const;

/** The sky over the greeting: the hour decides the light, the weather what is in it. */
export function Sky({ hour, kind }: { hour: number; kind?: Kind }) {
  const light = lightAt(hour);
  const night = light === 'night';
  const wet = kind === 'rain' || kind === 'storm' || kind === 'snow';
  const clouds = !kind || kind === 'clear' ? 0 : kind === 'cloudy' ? 2 : 3;
  // Up at noon, low at either end of the day.
  const y = night ? 62 : 48 + Math.abs(12.5 - hour) * 13;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-slab">
      {night && <div className="absolute inset-0 bg-slab brightness-50" />}
      <svg
        viewBox="0 0 420 220"
        preserveAspectRatio="xMaxYMin slice"
        className="absolute top-0 right-0 w-3/4 max-w-xl text-slab-ink sm:h-full sm:w-full"
      >
        {night &&
          !wet &&
          STARS.map(([x, at], i) => (
            <circle
              key={x}
              cx={x}
              cy={at}
              r={i % 3 === 0 ? 1.8 : 1.2}
              fill="currentColor"
              className={i % 2 ? 'sky-twinkle' : undefined}
              opacity={0.8}
            />
          ))}
        <g className={night ? undefined : 'text-sun'} opacity={wet || kind === 'fog' ? 0.25 : 1}>
          <circle cx={330} cy={y} r={62} fill="currentColor" opacity={0.1} />
          <circle cx={330} cy={y} r={44} fill="currentColor" opacity={0.14} />
          {night ? (
            <path
              d={`M${342} ${y - 24}a26 26 0 1 0 14 38 21 21 0 0 1 -14 -38z`}
              fill="currentColor"
            />
          ) : (
            <circle cx={330} cy={y} r={27} fill="currentColor" />
          )}
        </g>
        {Array.from({ length: clouds }, (_, i) => (
          <g key={i} className="sky-drift">
            <path
              d={CLOUD}
              fill="currentColor"
              opacity={0.32 + i * 0.14}
              transform={`translate(${[262, 322, 214][i]} ${[70, 96, 44][i]}) scale(${[1.25, 1, 0.9][i]})`}
            />
          </g>
        ))}
        {wet &&
          Array.from({ length: 14 }, (_, i) => (
            <line
              key={i}
              x1={226 + i * 13}
              x2={222 + i * 13}
              y1={142 + (i % 4) * 13}
              y2={kind === 'snow' ? 142 + (i % 4) * 13 : 154 + (i % 4) * 13}
              stroke="currentColor"
              strokeWidth={kind === 'snow' ? 4 : 2}
              strokeLinecap="round"
              opacity={0.55}
              className="sky-fall"
              style={{ animationDelay: `${(i * 137) % 900}ms` }}
            />
          ))}
      </svg>
      {/* Keeps the words readable over a low sun. */}
      <div
        className={cn(
          'absolute inset-0 bg-linear-to-r from-slab from-45% to-transparent max-sm:from-30%',
          night && 'brightness-50',
        )}
      />
    </div>
  );
}
