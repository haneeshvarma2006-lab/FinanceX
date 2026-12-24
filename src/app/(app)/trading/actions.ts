'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth/current-user';
import { fromLocalField } from '@/lib/dates';
import { fieldErrorsFrom, toFormState, type FormState } from '@/lib/result';

export type { FormState };
import * as repo from '@/modules/trading/repository';
import * as trading from '@/modules/trading/service';
import {
  executionSchema,
  noteSchema,
  strategySchema,
  tradeSchema,
  tradingAccountSchema,
} from '@/modules/trading/validators';

export async function createTradingAccount(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();

  const parsed = tradingAccountSchema.safeParse({
    name: formData.get('name'),
    broker: formData.get('broker') || undefined,
    currency: formData.get('currency') || user.baseCurrency,
    startingBalance: formData.get('startingBalance') || '0',
    riskPerTradePercent: formData.get('riskPerTradePercent') || 1,
    environment: formData.get('environment') || 'live',
  });

  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const result = await trading.createTradingAccount(user.id, parsed.data);
  if (!result.ok) return toFormState(result.error);

  revalidatePath('/trading');
  return { message: 'Trading account added', tone: 'success' };
}

export async function createStrategy(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = strategySchema.safeParse({
    name: formData.get('name'),
    description: formData.get('description') || undefined,
    rules: formData.get('rules') || undefined,
  });

  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  try {
    await repo.insertStrategy(user.id, {
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      rules: parsed.data.rules ?? null,
    });
  } catch {
    return { fieldErrors: { name: 'You already have a setup with that name' } };
  }

  revalidatePath('/trading');
  return { message: 'Setup added', tone: 'success' };
}

export async function createTrade(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = tradeSchema.safeParse({
    tradingAccountId: formData.get('tradingAccountId'),
    strategyId: formData.get('strategyId') || undefined,
    symbol: formData.get('symbol'),
    assetClass: formData.get('assetClass') || 'equity',
    direction: formData.get('direction'),
    stopPrice: formData.get('stopPrice') || undefined,
    targetPrice: formData.get('targetPrice') || undefined,
    plannedRisk: formData.get('plannedRisk') || undefined,
    chartUrl: formData.get('chartUrl') || undefined,
  });

  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const result = await trading.createTrade(user.id, parsed.data);
  if (!result.ok) return toFormState(result.error);

  revalidatePath('/trading');
  return { message: 'Trade created — add executions to open it', tone: 'success' };
}

export async function addExecution(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const tradeId = String(formData.get('tradeId') ?? '');

  const parsed = executionSchema.safeParse({
    side: formData.get('side'),
    quantity: formData.get('quantity'),
    price: formData.get('price'),
    fee: formData.get('fee') || '0',
    executedAt: fromLocalField(String(formData.get('executedAt') ?? ''), user.timezone),
  });

  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const result = await trading.addExecution(user.id, tradeId, parsed.data);
  if (!result.ok) return toFormState(result.error);

  revalidatePath('/trading');
  return { message: 'Execution recorded', tone: 'success' };
}

export async function addNoteAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const tradeId = String(formData.get('tradeId') ?? '');

  const parsed = noteSchema.safeParse({
    kind: formData.get('kind') || 'review',
    body: formData.get('body'),
    emotionTag: formData.get('emotionTag') || undefined,
    confidence: formData.get('confidence') || undefined,
  });

  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const result = await trading.addNote(user.id, tradeId, parsed.data);
  if (!result.ok) return toFormState(result.error);

  revalidatePath('/trading');
  revalidatePath('/review');
  return { message: 'Added to the journal', tone: 'success' };
}
