import type { Bill, Budget, Note, Trade, Transaction } from './api';

export type Screens = {
  Tabs: { screen: 'Today' | 'Tasks' | 'Finance' | 'Trading' | 'More' } | undefined;
  AddTask: undefined;
  Goals: undefined;
  /** `target`: a price to save up for. */
  AddGoal: { target?: string } | undefined;
  CanBuy: undefined;
  Friends: undefined;
  Split: undefined;
  Story: undefined;
  City: undefined;
  SetRight: undefined;
  Goal: { id: string };
  AddHabit: undefined;
  /** `text`: a bank's message shared to the app, to fill it in from. `payment`: one to correct. */
  AddPayment: { text?: string; payment?: Transaction } | undefined;
  Import: undefined;
  Budgets: undefined;
  Budget: { budget?: Budget };
  Bills: undefined;
  /** `bill`: one to change. */
  AddBill: { bill?: Bill } | undefined;
  Bill: { bill: Bill };
  Notes: undefined;
  Note: { note?: Note };
  AddAccount: undefined;
  Payment: { payment: Transaction };
  /** All payments, or those of one account, category (`none` is no category) or stretch of days. */
  Payments:
    | {
        title?: string;
        account?: string;
        category?: string;
        place?: string;
        from?: string;
        to?: string;
      }
    | undefined;
  Sort: undefined;
  AutoTracking: undefined;
  AddTradingAccount: undefined;
  AddTrade: undefined;
  Trade: { trade: Trade };
  DeleteAccount: undefined;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends Screens {}
  }
}
