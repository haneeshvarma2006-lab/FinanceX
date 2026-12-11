import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/current-user';
import * as identityRepo from '@/modules/identity/repository';
import * as emailRepo from '@/modules/email/repository';
import * as financeRepo from '@/modules/finance/repository';
import * as tradingRepo from '@/modules/trading/repository';
import * as productivityRepo from '@/modules/productivity/repository';
import * as notesRepo from '@/modules/notes/repository';
import * as decisionsRepo from '@/modules/decisions/repository';
import * as marketsRepo from '@/modules/markets/repository';
import * as pushRepo from '@/modules/push/repository';
import * as rulesRepo from '@/modules/rules/repository';
import { brand } from '@/lib/brand';

/**
 * Full data export for the signed-in account.
 *
 * Deliberately excluded: the password hash and session token hashes. Exporting
 * a credential — even a hashed one — puts it in a file the user may email to
 * themselves, and it is of no use to them.
 */
export async function GET(): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const [
    accounts,
    categories,
    transactions,
    budgets,
    subscriptions,
    netWorth,
    tradingAccounts,
    strategies,
    trades,
    executions,
    tradeNotes,
    preferences,
    consents,
    projects,
    tasks,
    habits,
    habitEntries,
    goals,
    goalCheckpoints,
    focusSessions,
    notificationPreferences,
    notes,
    decisions,
    bills,
    priceAlerts,
    holdings,
    devices,
    rules,
  ] = await Promise.all([
    financeRepo.listAccounts(user.id, true),
    financeRepo.listCategories(user.id),
    // Unpaged: the lists the app pages through stop at 100, 500 or 20,000 rows.
    financeRepo.listTransactionsForExport(user.id),
    financeRepo.listBudgets(user.id),
    financeRepo.listSubscriptions(user.id),
    financeRepo.listNetWorthSnapshots(user.id),
    tradingRepo.listTradingAccounts(user.id),
    tradingRepo.listStrategies(user.id),
    tradingRepo.listTradesForExport(user.id),
    tradingRepo.listExecutionsForExport(user.id),
    tradingRepo.listNotesForExport(user.id),
    emailRepo.listPreferences(user.id),
    identityRepo.listConsents(user.id),
    productivityRepo.listProjectsForExport(user.id),
    productivityRepo.listTasksForExport(user.id),
    productivityRepo.listHabitsForExport(user.id),
    productivityRepo.listHabitEntriesForExport(user.id),
    productivityRepo.listGoals(user.id),
    productivityRepo.listCheckpointsForExport(user.id),
    productivityRepo.listFocusSessionsForExport(user.id),
    productivityRepo.listNotificationPreferences(user.id),
    notesRepo.listNotesForExport(user.id),
    decisionsRepo.listDecisions(user.id, 5000),
    financeRepo.listBills(user.id, 100_000),
    marketsRepo.listAlerts(user.id),
    marketsRepo.listHoldings(user.id),
    pushRepo.listForUser(user.id),
    rulesRepo.listRules(user.id),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    notice: `Data you entered into ${brand.name}. Password and session credentials are deliberately excluded.`,
    profile: {
      email: user.email,
      displayName: user.displayName,
      timezone: user.timezone,
      locale: user.locale,
      baseCurrency: user.baseCurrency,
      dateOfBirth: user.dateOfBirth,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
    },
    productivity: {
      projects,
      tasks,
      habits,
      habitEntries,
      goals,
      goalCheckpoints,
      focusSessions,
    },
    rules,
    notes,
    decisions,
    finance: {
      accounts,
      categories,
      transactions,
      budgets,
      subscriptions,
      netWorth,
      // The records of kept bill photos. Each photo opens at /api/bills/<id>
      // while signed in; the images are not inlined into this file.
      bills: bills.map(({ storageKey: _key, ...bill }) => bill),
    },
    trading: { tradingAccounts, strategies, trades, executions, notes: tradeNotes },
    markets: { priceAlerts, holdings },
    // Which devices get push notifications. Their push addresses and keys are
    // left out: they are what lets anyone send to the device.
    notificationDevices: devices.map((d) => ({
      label: d.label,
      createdAt: d.createdAt,
      lastSentAt: d.lastSentAt,
    })),
    emailPreferences: preferences,
    notificationPreferences,
    consents,
  };

  // bigint is not JSON-serialisable; render as a decimal string rather than
  // letting it become a lossy number.
  const body = JSON.stringify(
    payload,
    (_key, value) => (typeof value === 'bigint' ? value.toString() : value),
    2,
  );

  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${brand.slug}-export-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
