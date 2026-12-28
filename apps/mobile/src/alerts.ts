import { requireOptionalNativeModule } from 'expo';

/** modules/payment-alerts: Android only, so null on an iPhone. */
type PaymentAlerts = {
  available(): boolean;
  allowed(): boolean;
  /** Opens the switch in the phone's settings. */
  ask(): void;
  /** The installed apps that can be read. `messages` is the one bank SMS arrive in. */
  apps(): { id: string; name: string; messages: boolean }[];
  chosen(): string[];
  choose(apps: string[]): void;
  running(): boolean;
  start(address: string): void;
  stop(): void;
};

const native = requireOptionalNativeModule<PaymentAlerts>('PaymentAlerts');
export const alerts = native?.available() ? native : null;
