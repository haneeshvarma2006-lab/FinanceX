import { requireOptionalNativeModule } from 'expo';

/** modules/payment-alerts: Android only, so null on an iPhone. */
type PaymentAlerts = {
  available(): boolean;
  allowed(): boolean;
  running(): boolean;
  start(address: string): void;
  stop(): void;
  openSettings(): void;
};

const native = requireOptionalNativeModule<PaymentAlerts>('PaymentAlerts');
export const alerts = native?.available() ? native : null;
