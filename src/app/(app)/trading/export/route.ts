import { z } from 'zod';
import { toDecimalString, type Currency } from '@nestedflow/domain/money';
import { formatDecimal, parseDecimal } from '@nestedflow/domain/trading';
import { getCurrentUser } from '@/lib/auth/current-user';
import { financialYearLabel, wallTime } from '@/lib/dates';
import { csvCell } from '@/modules/finance/ledger';
import * as trading from '@/modules/trading/service';

/**
 * The trades behind the Financial year card as a CSV file, for a CA or a
 * spreadsheet. Only the signed-in person's own, never cached by anything shared.
 */
export const dynamic = 'force-dynamic';

const HEADER = [
  'Closed',
  'Opened',
  'Account',
  'Symbol',
  'Line',
  'Direction',
  'Quantity',
  'Average entry',
  'Average exit',
  'Charges',
  'Net P&L',
  'Currency',
];

const yearParam = z.coerce.number().int().min(2000).max(2100);

export async function GET(request: Request): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return new Response('Not signed in', { status: 401 });

  const year = yearParam.safeParse(new URL(request.url).searchParams.get('fy'));
  if (!year.success) return new Response('Choose a financial year', { status: 400 });

  const rows = await trading.financialYearTrades(user.id, user.timezone, year.data);
  const time = (at: Date | null) => (at ? wallTime(user.timezone, at).replace('T', ' ') : '');
  const decimal = (value: string | null) => (value ? formatDecimal(parseDecimal(value)) : '');

  const lines = [HEADER.join(',')];
  for (const { trade, accountName } of rows) {
    const currency = trade.currency as Currency;
    lines.push(
      [
        csvCell(time(trade.closedAt)),
        csvCell(time(trade.openedAt)),
        csvCell(accountName),
        csvCell(trade.symbol),
        csvCell(trading.yearLine(trade, user.timezone)),
        csvCell(trade.direction),
        csvCell(decimal(trade.quantity), 'number'),
        csvCell(decimal(trade.averageEntryPrice), 'number'),
        csvCell(decimal(trade.averageExitPrice), 'number'),
        csvCell(toDecimalString(trade.feesMinor, currency), 'number'),
        csvCell(toDecimalString(trade.realizedPnlMinor, currency), 'number'),
        csvCell(trade.currency),
      ].join(','),
    );
  }

  const name = `trades-${financialYearLabel(year.data).replace(' ', '')}.csv`;
  // CRLF as RFC 4180 has it, and a byte-order mark so Excel reads ₹ correctly.
  return new Response(`﻿${lines.join('\r\n')}\r\n`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
