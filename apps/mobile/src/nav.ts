import type { Trade, Transaction } from './api';

export type Screens = {
  Tabs: { screen: 'Today' | 'Tasks' | 'Finance' | 'Trading' | 'More' } | undefined;
  AddTask: undefined;
  Goals: undefined;
  AddGoal: undefined;
  Goal: { id: string };
  AddPayment: undefined;
  AddAccount: undefined;
  Payment: { payment: Transaction };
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
