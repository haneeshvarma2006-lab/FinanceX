'use server';

import { revalidatePath } from 'next/cache';
import { sayPaid } from '@/modules/finance/friends';

/** No sign-in: the token is what lets the friend say so, and all it can do. */
export async function sayPaidAction(token: string): Promise<string | null> {
  const result = await sayPaid(String(token));
  revalidatePath('/s/[token]', 'page');
  return result.ok ? null : result.error.message;
}
