import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth/current-user';
import { dayIn, shortDay } from '@/lib/dates';
import { marketProvider } from '@/modules/markets/service';
import { listAlerts } from '@/modules/markets/repository';
import { PageHeader } from '@/components/ui/money';
import { todayFor } from '@/modules/dashboard/service';
import { TradingTabs } from '../tabs';
import { AddMarkets, LiveMarkets } from './live-markets';

export const metadata: Metadata = { title: 'Live markets' };

export default async function MarketsPage() {
  const user = await requireUser();
  const provider = marketProvider();
  const alerts = await listAlerts(user.id);
  const locale = user.locale || 'en-IN';
  const today = todayFor(user.timezone);
  const time = new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: user.timezone,
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Live markets"
        description="Crypto ticking live, plus gold, forex and stocks. Prices to watch, not to trade on here."
        action={
          <AddMarkets
            keyedEnabled={provider !== null}
            intervalSeconds={provider?.refreshSeconds ?? 60}
          />
        }
      />
      <TradingTabs />
      <LiveMarkets
        provider={provider?.label ?? null}
        intervalSeconds={provider?.refreshSeconds ?? 60}
        locale={locale}
        alerts={alerts.map((a) => ({
          id: a.id,
          instrumentId: a.instrumentId,
          direction: a.direction === 'below' ? 'below' : 'above',
          target: a.target,
          active: a.active,
          firedWhen: a.firedAt
            ? `${shortDay(dayIn(a.firedAt, user.timezone), today)}, ${time.format(a.firedAt)}`
            : null,
          firedPrice: a.firedPrice,
        }))}
      />
    </div>
  );
}
