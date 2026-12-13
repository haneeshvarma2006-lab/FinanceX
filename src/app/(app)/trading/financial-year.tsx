import Link from 'next/link';
import { Download } from 'lucide-react';
import type { Currency } from '@nestedflow/domain/money';
import { Card, CardBody, CardHeader, Stat, StatGrid } from '@/components/ui/card';
import { Money } from '@/components/ui/money';
import { cn } from '@/lib/cn';
import { financialYearLabel } from '@/lib/dates';
import type { YearSummary } from '@/modules/trading/service';

/**
 * A financial year of live trading: what to tell a CA, or to estimate
 * advance tax from. One block per currency, since two are never added.
 */
export function FinancialYearCard({
  year,
  years,
  summaries,
}: {
  year: number;
  years: readonly number[];
  summaries: readonly YearSummary[];
}) {
  const label = financialYearLabel(year);

  return (
    <Card accent="trading" labelledBy="financial-year">
      <CardHeader
        id="financial-year"
        title="Financial year"
        description="Live accounts only, by the year each trade closed: April to March."
        action={
          summaries.length > 0 && (
            <a
              href={`/trading/export?fy=${year}`}
              download
              aria-label={`Download ${label} as CSV`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border-subtle bg-surface-overlay px-3 text-xs font-medium text-text-primary shadow-(--shadow-edge) hover:border-border-strong"
            >
              <Download aria-hidden className="size-3.5" />
              CSV
            </a>
          )
        }
      />
      <CardBody className="flex flex-col gap-5">
        {years.length > 1 && (
          <nav
            aria-label="Financial years"
            className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <ul className="ui-card inline-flex gap-1 rounded-full p-1">
              {years.map((y) => (
                <li key={y}>
                  <Link
                    href={`/trading?fy=${y}`}
                    scroll={false}
                    aria-current={y === year ? 'page' : undefined}
                    className={cn(
                      'inline-flex h-8 items-center rounded-full px-3 text-xs whitespace-nowrap',
                      y === year
                        ? 'bg-text-primary font-medium text-surface-sunken'
                        : 'text-text-secondary hover:text-text-primary',
                    )}
                  >
                    {financialYearLabel(y)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {summaries.length === 0 && (
          <p className="text-sm text-text-secondary">
            No trade in a live account closed in {label}.
          </p>
        )}

        {summaries.map((summary) => {
          const currency = summary.currency as Currency;
          return (
            <div key={currency} className="flex flex-col gap-4">
              {summaries.length > 1 && (
                <h3 className="text-xs font-medium text-text-secondary">{currency}</h3>
              )}
              <StatGrid>
                <Stat
                  label="Net P&L"
                  value={<Money minor={summary.stats.netPnlMinor} currency={currency} signed />}
                />
                <Stat
                  label="Charges"
                  value={<Money minor={summary.feesMinor} currency={currency} />}
                />
                <Stat
                  label="Trades closed"
                  value={summary.stats.trades}
                  detail={`${summary.stats.wins} won · ${summary.stats.losses} lost`}
                />
              </StatGrid>
              <table className="w-full text-sm">
                <caption className="sr-only">
                  {label} by line, {currency}
                </caption>
                <thead className="sr-only">
                  <tr>
                    <th scope="col">Line</th>
                    <th scope="col">Trades</th>
                    <th scope="col">Net P&L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {summary.lines.map((line) => (
                    <tr key={line.label}>
                      <th
                        scope="row"
                        className="w-full py-2 text-left font-normal text-text-secondary"
                      >
                        {line.label}
                      </th>
                      <td className="numeric py-2 text-right text-xs whitespace-nowrap text-text-muted">
                        {line.trades} {line.trades === 1 ? 'trade' : 'trades'}
                      </td>
                      <td className="py-2 pl-4 text-right whitespace-nowrap">
                        <Money minor={line.netPnlMinor} currency={currency} signed />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}

        <p className="text-xs text-pretty text-text-muted">
          After the charges you entered on each fill. A trade counts in the year it closed. Not tax
          advice: your CA decides how each line is taxed.
        </p>
      </CardBody>
    </Card>
  );
}
