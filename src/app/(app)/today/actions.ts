'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth/current-user';
import { getEnv } from '@/lib/env';
import * as productivity from '@/modules/productivity/service';

/** The lock-screen reminders card's "Not now": this browser stops showing it. */
export async function hidePushNudge(): Promise<void> {
  const user = await requireUser();
  (await cookies()).set(`nf-push-nudge-hidden-${user.id.slice(0, 8)}`, '1', {
    httpOnly: true,
    sameSite: 'lax',
    secure: getEnv().APP_URL.startsWith('https://'),
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath('/today');
}

/*
 * The focus timer's buttons. A refusal needs no message: a start while a block
 * runs, or a stop after it ended, reloads the page showing the block as it is.
 */
export async function startFocusAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  await productivity.startFocus(user.id, Number(formData.get('minutes')));
  revalidatePath('/today');
}

export async function stopFocusAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  await productivity.stopFocus(user.id, String(formData.get('id') ?? ''));
  revalidatePath('/today');
}

/** The setup guide's "Hide" button: this browser stops showing it. */
export async function hideSetupGuide(): Promise<void> {
  const user = await requireUser();
  (await cookies()).set(`nf-setup-hidden-${user.id.slice(0, 8)}`, '1', {
    httpOnly: true,
    sameSite: 'lax',
    secure: getEnv().APP_URL.startsWith('https://'),
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath('/today');
}
