'use client';

import { useRef, type ReactNode } from 'react';
import { unsubscribePushAction } from '@/app/(app)/settings/notifications/push-actions';
import { forgetEndpoint } from './device-storage';

/** Longest a sign-out waits for this device's notifications to be switched off. */
const WAIT_MS = 2500;

/**
 * Switch off this device's notifications: a phone someone signs out of —
 * a shared one, a borrowed one — must not keep showing their bill reminders
 * and amounts. The server is told while the session still exists, then the
 * browser lets go of the subscription too.
 */
async function forgetThisDevice(): Promise<void> {
  forgetEndpoint();
  if (!('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration('/');
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return;
  await unsubscribePushAction(subscription.endpoint);
  await subscription.unsubscribe();
}

/**
 * The sign-out form: switches off this device's notifications first, then
 * signs out as before. It never stands in the way: whatever happens with
 * notifications, sign-out goes ahead within a couple of seconds.
 */
export function SignOutForm({
  action,
  children,
}: {
  action: () => Promise<void>;
  children: ReactNode;
}) {
  const cleared = useRef(false);
  return (
    <form
      action={action}
      className="aria-busy:pointer-events-none aria-busy:opacity-60"
      onSubmit={(event) => {
        if (cleared.current) return;
        event.preventDefault();
        const form = event.currentTarget;
        form.setAttribute('aria-busy', 'true');
        void Promise.race([
          forgetThisDevice().catch(() => undefined),
          new Promise((resolve) => setTimeout(resolve, WAIT_MS)),
        ]).finally(() => {
          cleared.current = true;
          form.requestSubmit();
        });
      }}
    >
      {children}
    </form>
  );
}
