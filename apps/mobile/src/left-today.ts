import { requireOptionalNativeModule } from 'expo';
import { exponentOf, formatMoney, type Currency } from '@nestedflow/domain/money';
import type { Ahead } from './api';
import { isoDay } from './format';

/** Days since 1 January 1970, as the widget counts them. */
const dayNumber = (day: string) => Date.parse(day) / 86_400_000;

/** modules/left-today: the square on an Android home screen, so null on an iPhone. */
const native = requireOptionalNativeModule<{
  show(
    counted: number,
    left: string,
    free: string,
    until: number,
    payday: boolean,
    symbol: string,
    unit: number,
  ): void;
  clear(): void;
  canAdd(): boolean;
  add(): void;
}>('LeftToday');

export const widget = native && {
  canAdd: () => native.canAdd(),
  add: () => native.add(),
  /** Whoever is signed out leaves no figure behind. */
  clear: () => native.clear(),
  show: (ahead: Omit<Ahead, 'favourite'> | null, currency: Currency) =>
    ahead
      ? native.show(
          dayNumber(isoDay()),
          ahead.leftTodayMinor,
          ahead.freeMinor,
          dayNumber(ahead.until),
          !!(ahead.payday || ahead.payer),
          formatMoney(0n, currency).replace(/[\d.,\s]/g, ''),
          10 ** exponentOf(currency),
        )
      : native.clear(),
};
