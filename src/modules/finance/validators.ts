import { z } from 'zod';
import { namesIn } from '@nestedflow/domain/finance';
import { SUPPORTED_CURRENCIES } from '@nestedflow/domain/money';

/** Bounded so an oversized payload is rejected before it reaches the database. */
const shortText = z.string().trim().min(1, 'Give it a name').max(120);
const description = z.string().trim().min(1, 'Describe this transaction').max(240);
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((v) => !Number.isNaN(Date.parse(v)), 'That is not a real date');

/** Money that has moved. Latest: the day it is now in the first time zone to get there. */
const pastDate = isoDate.refine(
  (v) => v <= new Date(Date.now() + 14 * 3_600_000).toISOString().slice(0, 10),
  'That day has not come yet. Write it down once the money has moved.',
);

/**
 * Amounts arrive as strings and stay strings until the money module parses
 * them into minor units. A z.number() here would put the value through a
 * double before it ever reached the exact path.
 */
const amountString = z.string().trim().min(1, 'Enter an amount').max(24, 'That amount is too long');

export const ACCOUNT_KINDS = ['cash', 'bank', 'card', 'investment', 'broker', 'loan'] as const;

export const accountSchema = z.object({
  name: shortText,
  kind: z.enum(ACCOUNT_KINDS),
  currency: z.enum(SUPPORTED_CURRENCIES),
  openingBalance: amountString.default('0'),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Give it a name').max(80),
  kind: z.enum(['income', 'expense']),
  color: z.string().trim().max(16).optional(),
});

export const transactionSchema = z.object({
  accountId: z.string().length(36),
  categoryId: z.string().length(36).optional().or(z.literal('')),
  occurredOn: pastDate,
  amount: amountString,
  kind: z.enum(['income', 'expense']),
  description,
  merchant: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const transferSchema = z
  .object({
    fromAccountId: z.string().length(36),
    toAccountId: z.string().length(36),
    occurredOn: pastDate,
    amount: amountString,
    description: description.default('Transfer'),
  })
  .refine((v) => v.fromAccountId !== v.toAccountId, {
    message: 'Choose two different accounts',
    path: ['toAccountId'],
  });

export const budgetSchema = z.object({
  categoryId: z.string().length(36),
  period: z.enum(['monthly', 'weekly']),
  amount: amountString,
  startsOn: isoDate,
});

export const subscriptionSchema = z.object({
  name: shortText,
  amount: amountString,
  cadence: z.enum(['weekly', 'monthly', 'quarterly', 'yearly']),
  nextDueOn: isoDate,
  accountId: z.string().length(36).optional().or(z.literal('')),
  categoryId: z.string().length(36).optional().or(z.literal('')),
});

/** From the phone, which names a category: one that does not exist yet is made. */
const byName = { category: z.string().trim().min(1).max(80).optional() };
export const namedTransactionSchema = transactionSchema.extend(byName);
export const namedSubscriptionSchema = subscriptionSchema.extend(byName);

export type AccountInput = z.infer<typeof accountSchema>;
export type SubscriptionInput = z.infer<typeof subscriptionSchema>;
export type TransactionInput = z.infer<typeof transactionSchema>;
export type TransferInput = z.infer<typeof transferSchema>;

/** Room for 2,000 rows, each with the bank's own line. */
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

/**
 * A statement as the browser or the phone read it. Every row is re-checked here: the
 * preview is a convenience, never a source of truth.
 */
export const statementImportSchema = z.object({
  accountId: z.string().length(36),
  rows: z
    .array(
      z.object({
        occurredOn: isoDate,
        amountMinor: z
          .string()
          .regex(/^-?\d{1,15}$/, 'Not an amount')
          // A pattern, not BigInt(): refinements still run after a failed regex.
          .refine((v) => !/^-?0+$/.test(v), 'No amount'),
        description: z.string().trim().min(1).max(240),
        /** The bank's own line, kept with the transaction when it was tidied. */
        narration: z.string().trim().max(500).optional(),
        /** A category name for money out, made if the person has none by that name. */
        category: z.string().trim().min(1).max(60).optional(),
        /** Unticked rows still count towards the import ids of the rows after them. */
        selected: z.boolean().default(true),
      }),
    )
    .min(1, 'There is nothing to import')
    .max(2000, 'Import at most 2,000 rows at a time'),
});

/** Filing everything paid to one place: its merchant key, and the category's name. */
export const sortPayeeSchema = z.object({
  key: z.string().regex(/^[a-z0-9]{1,12}$/, 'That place could not be found'),
  category: z.string().trim().min(1, 'Pick a category').max(60),
});

export type StatementImportInput = z.infer<typeof statementImportSchema>;

/** A bill split with friends, or money borrowed. */
export const splitSchema = z.object({
  people: z
    // Three names typed into one box are three people.
    .preprocess(
      (v) => (Array.isArray(v) ? v.flatMap((n) => (typeof n === 'string' ? namesIn(n) : n)) : v),
      z
        .array(z.string().trim().min(1).max(80))
        .min(1, 'Add at least one name')
        .max(20, 'Split between at most 20 people'),
    ),
  amount: z.string().trim().min(1, 'Enter an amount').max(20),
  note: z.string().trim().max(120).optional(),
  /** `split`: equally, the user included. `they-owe`: the others owe all of it. */
  how: z.enum(['split', 'they-owe', 'i-owe']),
});
/** The numbers "left today" is counted from. */
export const balanceSchema = z.object({
  balance: z.string().trim().min(1, 'Enter what is in it now').max(20),
});
export const moneyProfileSchema = z.object({
  payday: z.number().int().min(1).max(31).nullable().optional(),
  upiId: z
    .string()
    .trim()
    .max(80)
    .regex(/^[\w.-]{2,}@[a-z][a-z0-9]+$/i, 'A UPI ID looks like name@bank')
    .nullable()
    .optional(),
});

export type SplitInput = z.infer<typeof splitSchema>;
