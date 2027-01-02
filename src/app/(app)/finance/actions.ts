'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth/current-user';
import { getEnv } from '@/lib/env';
import { fieldErrorsFrom, toFormState, type FormState } from '@/lib/result';

export type { FormState };
import * as repo from '@/modules/finance/repository';
import * as friends from '@/modules/finance/friends';
import * as finance from '@/modules/finance/service';
import {
  accountSchema,
  categorySchema,
  moneyProfileSchema,
  splitSchema,
  subscriptionSchema,
  transactionSchema,
  transferSchema,
} from '@/modules/finance/validators';
import { updateProfile } from '@/modules/identity/repository';
import { todayFor } from '@/modules/dashboard/service';
import { readQuick, usualAccount } from '@nestedflow/domain/finance';
import { formatMoney, parseAmount, type Currency } from '@nestedflow/domain/money';

export async function createAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = accountSchema.safeParse({
    name: formData.get('name'),
    kind: formData.get('kind'),
    currency: formData.get('currency') || user.baseCurrency,
    openingBalance: formData.get('openingBalance') || '0',
  });

  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const result = await finance.createAccount(user.id, parsed.data);
  if (!result.ok) return toFormState(result.error);

  // The whole Finance section: an account added from Scan or Import has to
  // unlock those pages too, not only the overview.
  revalidatePath('/finance', 'layout');
  return { message: 'Account added', tone: 'success' };
}

export async function createCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = categorySchema.safeParse({
    name: formData.get('name'),
    kind: formData.get('kind'),
  });

  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  try {
    await repo.insertCategory(user.id, parsed.data);
  } catch {
    return { fieldErrors: { name: 'You already have a category with that name' } };
  }

  revalidatePath('/finance');
  return { message: 'Category added', tone: 'success' };
}

export async function createTransaction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = transactionSchema.safeParse({
    accountId: formData.get('accountId'),
    categoryId: formData.get('categoryId') || undefined,
    occurredOn: formData.get('occurredOn'),
    amount: formData.get('amount'),
    kind: formData.get('kind'),
    description: formData.get('description'),
    merchant: formData.get('merchant') || undefined,
  });

  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const id = formData.get('id');
  const result = id
    ? await finance.updateTransaction(user.id, String(id), parsed.data)
    : await finance.createTransaction(user.id, parsed.data);
  if (!result.ok) return toFormState(result.error);

  revalidatePath('/finance', 'layout');
  revalidatePath('/today');
  return { message: id ? 'Payment changed' : 'Transaction recorded', tone: 'success' };
}

/** `id`: the payment just saved, so that it can be taken back. */
export type QuickState = FormState & { id?: string };

/** "chai 20": one line, saved today in the account they use most. */
export async function quickAdd(_prev: QuickState, formData: FormData): Promise<QuickState> {
  const user = await requireUser();
  const payment = readQuick(String(formData.get('text') ?? '').slice(0, 260));
  if (!payment) return { message: 'Type a name and an amount, like: chai 20', tone: 'error' };
  const account = usualAccount(await repo.listAccounts(user.id));
  if (!account) return { message: 'Add an account first', tone: 'error' };

  const result = await finance.createTransaction(user.id, {
    ...payment,
    accountId: account.id,
    occurredOn: todayFor(user.timezone),
  });
  if (!result.ok) return { message: result.error.message, tone: 'error' };

  revalidatePath('/finance', 'layout');
  revalidatePath('/today');
  const amount = formatMoney(
    parseAmount(payment.amount, account.currency as Currency),
    account.currency as Currency,
  );
  return {
    message: `${payment.description}, ${amount}${payment.kind === 'income' ? ' in' : ''}. Saved in ${account.name}.`,
    tone: 'success',
    id: result.value.id,
  };
}

export async function createTransfer(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = transferSchema.safeParse({
    fromAccountId: formData.get('fromAccountId'),
    toAccountId: formData.get('toAccountId'),
    occurredOn: formData.get('occurredOn'),
    amount: formData.get('amount'),
    description: formData.get('description') || 'Transfer',
  });

  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const result = await finance.createTransfer(user.id, parsed.data);
  if (!result.ok) return toFormState(result.error);

  revalidatePath('/finance');
  return { message: 'Transfer recorded', tone: 'success' };
}

export async function deleteTransaction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = String(formData.get('id') ?? '');

  const result = await finance.deleteTransaction(user.id, id);
  if (!result.ok) return toFormState(result.error);

  revalidatePath('/finance');
  revalidatePath('/finance/transactions');
  revalidatePath('/finance/insights');
  return { message: 'Deleted', tone: 'success' };
}

/* ------------------------------------------------- payments from a phone --- */

export type CaptureState = { address?: string; error?: string };

export async function turnOnCapture(
  _prev: CaptureState,
  formData: FormData,
): Promise<CaptureState> {
  const user = await requireUser();
  const result = await finance.turnOnCapture(user.id, String(formData.get('accountId') ?? ''));
  if (!result.ok) return { error: result.error.message };

  revalidatePath('/finance/auto');
  return { address: `${getEnv().APP_URL}/api/capture/${result.value}` };
}

export async function turnOffCapture(formData: FormData): Promise<void> {
  const user = await requireUser();
  await repo.deleteCaptureKey(user.id, String(formData.get('accountId') ?? ''));
  revalidatePath('/finance/auto');
}

/* ------------------------------------------------------------- budgets --- */

export async function setBudget(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const result = await finance.setMonthlyBudget(
    user.id,
    {
      category: String(formData.get('category') ?? ''),
      amount: String(formData.get('amount') ?? ''),
    },
    todayFor(user.timezone),
    user.baseCurrency as Currency,
  );
  if (!result.ok) return toFormState(result.error);

  revalidatePath('/finance', 'layout');
  revalidatePath('/today');
  return { message: 'Budget saved', tone: 'success' };
}

export async function deleteBudget(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const removed = await repo.deleteBudget(user.id, String(formData.get('id') ?? ''));
  if (!removed) return { message: 'That budget no longer exists', tone: 'error' };

  revalidatePath('/finance');
  return { message: 'Budget removed', tone: 'success' };
}

/* ------------------------------------------------------ recurring bills --- */

export async function addRecurring(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = subscriptionSchema.safeParse({
    name: formData.get('name'),
    amount: formData.get('amount'),
    cadence: formData.get('cadence'),
    nextDueOn: formData.get('nextDueOn'),
    accountId: formData.get('accountId') ?? '',
    categoryId: formData.get('categoryId') ?? '',
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const id = formData.get('id');
  const result = await finance.saveRecurring(
    user.id,
    parsed.data,
    user.baseCurrency as Currency,
    id ? String(id) : undefined,
  );
  if (!result.ok) return toFormState(result.error);

  revalidatePath('/finance');
  revalidatePath('/today');
  return { message: id ? 'Bill changed' : 'Recurring bill added', tone: 'success' };
}

export async function payRecurring(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const result = await finance.payRecurring(
    user.id,
    String(formData.get('id') ?? ''),
    todayFor(user.timezone),
  );
  if (!result.ok) return toFormState(result.error);

  revalidatePath('/finance');
  revalidatePath('/today');
  return {
    message: result.value.recorded
      ? 'Paid, and saved as a payment'
      : 'Marked paid. No payment was saved, as this bill has no account.',
    tone: 'success',
  };
}

export async function deleteRecurring(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const removed = await repo.deleteSubscription(user.id, String(formData.get('id') ?? ''));
  if (!removed) return { message: 'That bill no longer exists', tone: 'error' };

  revalidatePath('/finance');
  revalidatePath('/today');
  return { message: 'Recurring bill removed', tone: 'success' };
}

export async function splitAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = splitSchema.safeParse({
    people: [String(formData.get('people') ?? '')],
    amount: formData.get('amount'),
    note: formData.get('note') || undefined,
    how: formData.get('how'),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const result = await friends.splitBill(
    user.id,
    parsed.data,
    user.baseCurrency as Currency,
    todayFor(user.timezone),
  );
  if (!result.ok) return toFormState(result.error);
  revalidatePath('/finance', 'layout');
  return { message: 'Saved', tone: 'success' };
}

/** A link to send one friend, made when it is about to be sent. */
export async function friendLinkAction(person: string): Promise<string | null> {
  const user = await requireUser();
  const result = await friends.linkFor(user.id, String(person));
  return result.ok ? result.value.url : null;
}

export async function upiAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = moneyProfileSchema.safeParse({ upiId: formData.get('upiId') || null });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  await updateProfile(user.id, parsed.data);
  revalidatePath('/finance', 'layout');
  return { message: 'Saved', tone: 'success' };
}

/** The numbers "left today" is counted from: what is in each account, and payday. */
export async function setRightAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const day = String(formData.get('payday') ?? '').trim();
  const parsed = moneyProfileSchema.safeParse({ payday: day ? Number(day) : null });
  if (!parsed.success) return { fieldErrors: { payday: 'A day of the month, 1 to 31' } };

  for (const [name, value] of formData) {
    // Only the balances that were changed: the rest keep their history as it is.
    if (!name.startsWith('balance:') || value === formData.get(`was:${name.slice(8)}`)) continue;
    const result = await finance.setBalance(
      user.id,
      name.slice(8),
      String(value),
      todayFor(user.timezone),
    );
    if (!result.ok) return { fieldErrors: { [name]: result.error.message } };
  }
  await updateProfile(user.id, parsed.data);
  revalidatePath('/', 'layout');
  return { message: 'Saved. Your numbers are counted again.', tone: 'success' };
}

/** Paid, not paid after all, or never happened. */
export async function iouAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = String(formData.get('id') ?? '');
  const what = formData.get('do');
  const result =
    what === 'delete'
      ? await friends.removeIou(user.id, id)
      : await friends.markPaid(user.id, id, what === 'paid' ? todayFor(user.timezone) : null);
  if (!result.ok) return toFormState(result.error);
  revalidatePath('/finance', 'layout');
  return { message: 'Saved', tone: 'success' };
}
