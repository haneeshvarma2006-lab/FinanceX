import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

/** EXPO_PUBLIC_ORIGIN points a test build at a local server. */
export const ORIGIN = process.env.EXPO_PUBLIC_ORIGIN ?? 'https://nestedflow.pages.dev';

/** What Settings on the website calls this phone, so it can be signed out from there. */
export const DEVICE = Platform.OS === 'ios' ? 'iPhone app' : 'Android app';

export type User = {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  baseCurrency: string;
};
export type Session = { token: string; user: User };

/** Money arrives as a whole number of paise in a string, never as a float. */
export type Minor = string;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly field?: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

let token: string | null = null;
let onSignedOut = () => {};
/** The last answer for each path, so going back to a tab shows it at once. */
const remembered = new Map<string, unknown>();

export function useSession(session: Session | null, signedOut: () => void) {
  token = session?.token ?? null;
  onSignedOut = signedOut;
  if (!session) remembered.clear();
}

export async function api<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  const sentWith = token;
  let response: Response;
  try {
    response = await fetch(`${ORIGIN}/api/v1/${path}`, {
      method,
      // Cookies would make Android start all of Chrome's engine inside the app, and it can crash.
      credentials: 'omit',
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(sentWith ? { Authorization: `Bearer ${sentWith}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('No connection. Check your internet, then try again.');
  }
  if (response.status === 204) return undefined as T;

  // A page in between, like a hotel's sign-in, can answer 200 with no JSON.
  const data = await response.json().catch(() => undefined);
  if (response.ok && data !== undefined) return data as T;

  // Only a refused session carries this header; a refused action does not.
  if (sentWith && response.headers.get('www-authenticate')) {
    if (sentWith === token) onSignedOut();
    throw new ApiError('Please sign in again.');
  }
  const error = data?.error;
  throw new ApiError(
    error?.message ?? 'The server had a problem. Please try again.',
    error?.field,
    error?.code,
  );
}

/** Loads a path when its screen is shown, and again each time the person comes back to it. */
export function useApi<T>(path: string) {
  const [data, setData] = useState(() => remembered.get(path) as T | undefined);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const asked = useRef(0);
  const shown = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++asked.current;
    // Any answer newer than what is shown is worth showing. Waiting for the very last one
    // would leave old figures up for as long as someone keeps pulling to refresh.
    const old = () => mine < shown.current;
    try {
      const next = await api<T>('GET', path);
      if (old()) return;
      shown.current = mine;
      remembered.set(path, next);
      setData(next);
      setError(null);
    } catch (e) {
      if (!old() && mine === asked.current) setError(messageOf(e));
    }
  }, [path]);

  useEffect(() => {
    // Answers about the page before are no longer wanted.
    shown.current = asked.current + 1;
    setData(remembered.get(path) as T | undefined);
  }, [path]);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  return { data, error, reload, refresh, refreshing };
}

export const messageOf = (e: unknown) =>
  e instanceof Error ? e.message : 'Something went wrong. Please try again.';

export type Task = {
  id: string;
  title: string;
  status: string;
  dueAt: string | null;
  scheduledFor: string | null;
  rrule: string | null;
};
export type Dashboard = {
  today: string;
  tasks: { openTotal: number; overdue: number; completedToday: number; next: Task[] };
  habits: {
    items: { id: string; name: string; streak: { current: number; completedToday: boolean } }[];
  };
  goals: {
    items: {
      id: string;
      title: string;
      percent: number;
      currentLabel: string;
      targetLabel: string;
      daysRemaining: number | null;
      offTrack: boolean;
    }[];
  };
  finance: {
    hasData: boolean;
    hasStory: boolean;
    currency: string;
    balanceMinor: Minor;
    incomeMinor: Minor;
    expenseMinor: Minor;
    ahead: Omit<Ahead, 'favourite'>;
    /** Open sums between the person and friends: owed to them, and by them. */
    friends: { people: number; owedMinor: Minor; owingMinor: Minor };
  };
  trading: {
    hasData: boolean;
    currency: string;
    closedTrades: number;
    openTrades: number;
    netPnlMinor: Minor;
  };
};
/** What there is to spend before the next money comes in. */
export type Ahead = {
  balanceMinor: Minor;
  billsMinor: Minor;
  freeMinor: Minor;
  perDayMinor: Minor;
  leftTodayMinor: Minor;
  /** What each day after gets, once today's share is spent. */
  tomorrowMinor: Minor;
  usualPerDayMinor: Minor | null;
  days: number;
  until: string;
  payer: string | null;
  payday: number | null;
  favourite: { name: string; averageMinor: Minor } | null;
};
export type Weather = {
  city: string;
  degrees: number;
  sky: 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';
  night: boolean;
};
export type Iou = {
  id: string;
  person: string;
  note: string | null;
  /** Above zero they owe the user, below zero the user owes them. */
  amountMinor: Minor;
  currency: string;
  createdOn: string;
  /** The friend pressed "I have paid" on their link. */
  saidPaidOn: string | null;
  settledOn: string | null;
  settledById: string | null;
};
export type Friends = { open: Iou[]; settled: Iou[]; names: string[]; upiId: string | null };
/** What `goals` answers with, one for each. */
export type Goal = Omit<Dashboard['goals']['items'][number], 'id' | 'title'> & {
  goal: {
    id: string;
    title: string;
    kind: 'numeric' | 'financial' | 'habit' | 'milestone';
    status: string;
    unit: string | null;
    accountId: string | null;
    tradingAccountId: string | null;
  };
};
export type Account = {
  id: string;
  name: string;
  kind: string;
  currency: string;
  balanceMinor: Minor;
  tracked: boolean;
  trackedAt: string | null;
};
export type Money = {
  accounts: Account[];
  categories: { id: string; name: string }[];
  spendingNames: string[];
};
export type Transaction = {
  id: string;
  accountId: string;
  categoryId: string | null;
  occurredOn: string;
  amountMinor: Minor;
  currency: string;
  kind: 'income' | 'expense' | 'transfer';
  description: string;
};
/** A page of payments, with what all of them add up to in each currency. */
export type Payments = Page<Transaction> & {
  total: number;
  totals: { currency: string; outMinor: Minor; inMinor: Minor }[];
};
/** A month's spending. `days` has only those with any; a category of `none` is no category. */
export type Spending = {
  spentMinor: Minor;
  categories: { id: string; name: string; spentMinor: Minor }[];
  places: { name: string; category: string | null; count: number; spentMinor: Minor }[];
  days: { day: string; spentMinor: Minor }[];
};
/** Someone who was paid `count` times with no category yet. */
export type Unsorted = {
  key: string;
  name: string;
  count: number;
  spentMinor: Minor;
  guess: string | null;
};
export type Budget = {
  id: string;
  category: string;
  currency: string;
  limitMinor: Minor;
  spentMinor: Minor;
};
export type Bill = {
  id: string;
  name: string;
  amountMinor: Minor;
  currency: string;
  cadence: 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  nextDueOn: string;
  accountId: string | null;
  categoryId: string | null;
  /** `Due in 5 days`, `2 days overdue`. */
  due: string;
  daysLeft: number;
};
export type Note = {
  id: string;
  title: string | null;
  body: string;
  pinned: boolean;
  /** A handwritten page, which only the website can draw. */
  hasInk: boolean;
  createdAt: string;
};
export type Page<T> = { items: T[]; page: number; total: number; hasNext: boolean };
export type TradingAccount = {
  id: string;
  name: string;
  currency: string;
  environment: string;
  stats?: { trades: number; wins: number; winRatePercent: number; netPnlMinor: Minor };
};
export type Trade = {
  id: string;
  tradingAccountId: string;
  assetClass: string;
  symbol: string;
  direction: 'long' | 'short';
  status: 'planned' | 'open' | 'closed' | 'cancelled';
  quantity: string;
  averageEntryPrice: string | null;
  averageExitPrice: string | null;
  realizedPnlMinor: Minor;
  currency: string;
  openedAt: string | null;
  closedAt: string | null;
  feesMinor: Minor;
};
