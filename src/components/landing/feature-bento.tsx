import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/money';
import { accounts, budgets, goals, recentTrades, tradeStats } from './data';
import { Container } from './primitives';
import { BudgetRow, GoalRow, Panel, Rows, Rupees, Screen, TaskRow } from './screen';

/**
 * The three tools, one ruled band each: what it does on the left, the screen
 * itself on the right.
 *
 * Every line is something the product does today, checked against the code
 * rather than written as aspiration: P&L is derived from fills, recurring
 * tasks schedule their successor, budgets and losing streaks fire rules,
 * drawdown is shown per account, accounts are live, paper or backtest.
 */
function Feature({
  title,
  benefits,
  children,
}: {
  title: string;
  benefits: readonly string[];
  children: ReactNode;
}) {
  return (
    <div className="grid gap-8 border-t border-brand-line py-12 first:border-t-0 first:pt-0 sm:py-16 lg:grid-cols-12 lg:gap-12">
      <div className="lg:col-span-5">
        <h2 className="font-display text-5xl leading-none font-bold tracking-display sm:text-6xl">
          {title}
        </h2>
        <ul className="mt-6 flex flex-col divide-y divide-brand-line text-base text-pretty text-brand-ink-muted sm:mt-8 sm:text-lg">
          {benefits.map((benefit) => (
            <li key={benefit} className="py-4 first:pt-0 last:pb-0">
              {benefit}
            </li>
          ))}
        </ul>
      </div>
      <div className="grid min-w-0 lg:col-span-7">{children}</div>
    </div>
  );
}

function MoneyScreen() {
  return (
    <Screen label="Accounts and budgets, shown with example data" className="sm:grid-cols-2">
      <Panel title="Accounts">
        <Rows>
          {accounts.map((account) => (
            <li
              key={account.name}
              className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-text-primary">{account.name}</p>
                <p className="mt-0.5 text-xs text-text-muted">{account.kind}</p>
              </div>
              <Rupees
                amount={account.balance}
                className="text-sm font-semibold text-text-primary"
              />
            </li>
          ))}
        </Rows>
      </Panel>
      <Panel title="Budgets" aside="This month · 1 over">
        <Rows>
          {Object.values(budgets).map((budget) => (
            <BudgetRow key={budget.name} budget={budget} />
          ))}
        </Rows>
      </Panel>
    </Screen>
  );
}

const FIGURE = 'numeric text-base font-semibold text-text-primary sm:text-lg';

function TradingScreen() {
  return (
    <Screen label="The trading journal, shown with example data">
      <Panel>
        <div className="flex items-center gap-2">
          <p className="text-base font-semibold tracking-tight text-text-primary">
            Futures account
          </p>
          <Badge tone="accent">Live</Badge>
        </div>
        <dl className="grid grid-cols-[auto_auto_auto] gap-4">
          <div className="col-span-3">
            <dt className="text-xs text-text-muted">Realised P&amp;L</dt>
            <dd className="mt-1">
              <Rupees
                amount={tradeStats.net}
                signed
                className="font-display text-3xl leading-none font-bold tracking-display sm:text-4xl"
              />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-text-muted">Win rate</dt>
            <dd className={FIGURE}>{tradeStats.winRate}%</dd>
          </div>
          <div>
            <dt className="text-xs text-text-muted">Closed trades</dt>
            <dd className={FIGURE}>{tradeStats.closed}</dd>
          </div>
          <div>
            <dt className="text-xs text-text-muted">Max drawdown</dt>
            <dd>
              <Rupees
                amount={tradeStats.maxDrawdown}
                className="text-base font-semibold text-negative sm:text-lg"
              />
            </dd>
          </div>
        </dl>
      </Panel>
      <Panel title="Trades">
        <Rows>
          {recentTrades.map((trade) => (
            <li
              key={trade.symbol}
              className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-text-primary">
                  {trade.symbol}
                  <Badge tone={trade.side === 'Long' ? 'positive' : 'negative'}>{trade.side}</Badge>
                </p>
                <p className="numeric mt-0.5 text-xs text-text-muted">{trade.r}</p>
              </div>
              <Rupees amount={trade.pnl} signed className="text-sm font-semibold" />
            </li>
          ))}
        </Rows>
      </Panel>
    </Screen>
  );
}

function TasksScreen() {
  return (
    <Screen label="Tasks and goals, shown with example data">
      <Panel title="Open tasks" aside="3 tasks">
        <Rows>
          <TaskRow title="Review the last three losing trades" when="Today" />
          <TaskRow
            title="Pay the credit card bill"
            when="Tomorrow"
            badge={<Badge>repeats</Badge>}
          />
          <TaskRow
            title="Send the project proposal"
            when="Friday"
            badge={<Badge tone="negative">Urgent</Badge>}
          />
        </Rows>
      </Panel>
      <Panel title="Your goals" aside={`${Object.keys(goals).length} active`}>
        <ul className="grid gap-5 sm:grid-cols-2 sm:gap-8">
          {Object.values(goals).map((goal) => (
            <GoalRow key={goal.name} goal={goal} />
          ))}
        </ul>
      </Panel>
    </Screen>
  );
}

export function FeatureBento() {
  return (
    <section id="features" className="scroll-mt-14 pt-16 pb-4 sm:pt-24 sm:pb-8">
      <Container>
        <Feature
          title="Money"
          benefits={[
            'Every account in one ledger, with transfers that always balance.',
            'Budgets that tell you the moment you pass them.',
            'Import a bank statement or photograph a bill. No bank login, ever.',
          ]}
        >
          <MoneyScreen />
        </Feature>
        <Feature
          title="Trading"
          benefits={[
            'Profit and loss worked out from your fills, fees included.',
            'Win rate and worst drawdown for each account, and a setup on every trade.',
            'Live, paper and backtest accounts kept strictly apart.',
          ]}
        >
          <TradingScreen />
        </Feature>
        <Feature
          title="Tasks"
          benefits={[
            'Recurring tasks that schedule their own next one.',
            'Goals that say when you fall behind.',
            'Tasks raised by your money and your trades.',
          ]}
        >
          <TasksScreen />
        </Feature>
      </Container>
    </section>
  );
}
