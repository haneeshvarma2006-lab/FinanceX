'use client';

import { useActionState, useState, type ReactNode } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { Field, FormAlert, SelectField } from '@/components/ui/form';
import { usualAccount } from '@nestedflow/domain/finance';
import { SUPPORTED_CURRENCIES } from '@nestedflow/domain/money';
import { ACCOUNT_KINDS } from '@/modules/finance/validators';
import {
  addRecurring,
  createAccount,
  createTransaction,
  createTransfer,
  deleteBudget,
  deleteRecurring,
  deleteTransaction,
  payRecurring,
  setBudget,
  type FormState,
} from './actions';
import { CADENCE_LABEL, type Cadence } from '@/modules/finance/recurring';

type Account = { id: string; name: string; currency: string };
type Category = { id: string; name: string; kind: string };

function Status({ state }: { state: FormState }) {
  if (!state.message) return null;
  return (
    <FormAlert tone={state.tone === 'success' ? 'success' : 'error'}>{state.message}</FormAlert>
  );
}

export function AddAccountForm({ defaultCurrency }: { defaultCurrency: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createAccount, {});
  const [kind, setKind] = useState('bank');
  const owed = kind === 'card' || kind === 'loan';

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Status state={state} />

      <Field label="Name" name="name" required maxLength={120} error={state.fieldErrors?.name} />

      <div className="grid grid-cols-2 gap-4">
        <SelectField
          label="Type"
          name="kind"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          error={state.fieldErrors?.kind}
        >
          {ACCOUNT_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {kind[0]!.toUpperCase() + kind.slice(1)}
            </option>
          ))}
        </SelectField>

        <SelectField
          label="Currency"
          name="currency"
          defaultValue={defaultCurrency}
          error={state.fieldErrors?.currency}
        >
          {SUPPORTED_CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </SelectField>
      </div>

      <Field
        label={owed ? 'What you owe on it now' : 'Money in it now'}
        name="openingBalance"
        defaultValue="0"
        inputMode="decimal"
        hint={
          owed
            ? 'It is taken off your money, not added to it.'
            : 'What your bank app says today, or what is in your wallet.'
        }
        error={state.fieldErrors?.openingBalance}
      />

      <Button type="submit" loading={pending} className="mt-1 w-full sm:w-auto sm:self-start">
        Add account
      </Button>
    </form>
  );
}

export function AddTransactionForm({
  accounts,
  categories,
  today,
  payment,
}: {
  accounts: Account[];
  categories: Category[];
  /** The person's own calendar day. */
  today: string;
  /** One that exists, to correct. */
  payment?: {
    id: string;
    description: string;
    amount: string;
    kind: string;
    accountId: string;
    categoryId: string | null;
    occurredOn: string;
  };
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createTransaction, {});

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Status state={state} />
      {payment && <input type="hidden" name="id" value={payment.id} />}

      <Field
        label="Description"
        name="description"
        required
        maxLength={240}
        defaultValue={payment?.description}
        error={state.fieldErrors?.description}
      />

      <div className="grid grid-cols-2 gap-4">
        <SelectField
          label="Type"
          name="kind"
          defaultValue={payment?.kind ?? 'expense'}
          error={state.fieldErrors?.kind}
        >
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </SelectField>

        <Field
          label="Amount"
          name="amount"
          required
          inputMode="decimal"
          placeholder="0.00"
          defaultValue={payment?.amount}
          error={state.fieldErrors?.amount}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Account"
          name="accountId"
          defaultValue={payment?.accountId}
          error={state.fieldErrors?.accountId}
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </SelectField>

        <SelectField
          label="Category"
          name="categoryId"
          defaultValue={payment?.categoryId ?? ''}
          error={state.fieldErrors?.categoryId}
        >
          <option value="">{payment ? 'Not sorted' : 'Choose for me'}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.kind})
            </option>
          ))}
        </SelectField>
      </div>

      <Field
        label="Date"
        name="occurredOn"
        type="date"
        defaultValue={payment?.occurredOn ?? today}
        required
        error={state.fieldErrors?.occurredOn}
      />

      <Button type="submit" loading={pending} className="mt-1 w-full sm:w-auto sm:self-start">
        {payment ? 'Save changes' : 'Record transaction'}
      </Button>
    </form>
  );
}

export function AddTransferForm({
  accounts,
  today,
}: {
  accounts: Account[];
  /** The person's own calendar day. */
  today: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createTransfer, {});

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Status state={state} />

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="From" name="fromAccountId" error={state.fieldErrors?.fromAccountId}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.currency})
            </option>
          ))}
        </SelectField>

        <SelectField
          label="To"
          name="toAccountId"
          defaultValue={accounts[1]?.id}
          error={state.fieldErrors?.toAccountId}
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.currency})
            </option>
          ))}
        </SelectField>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Amount"
          name="amount"
          required
          inputMode="decimal"
          error={state.fieldErrors?.amount}
        />
        <Field
          label="Date"
          name="occurredOn"
          type="date"
          defaultValue={today}
          required
          error={state.fieldErrors?.occurredOn}
        />
      </div>

      <Field label="Description" name="description" defaultValue="Transfer" maxLength={240} />

      <Button type="submit" loading={pending} className="mt-1 w-full sm:w-auto sm:self-start">
        Record transfer
      </Button>
    </form>
  );
}

export function DeleteButton({ id, bill }: { id: string; /** Its name. */ bill?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    bill ? deleteRecurring : deleteTransaction,
    {},
  );
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={bill ? `Remove ${bill}` : 'Delete transaction'}
        title="Delete"
        onClick={() => setConfirming(true)}
      >
        <Trash2 aria-hidden className="size-3.5" />
      </Button>
    );
  }
  return (
    <form action={action} className="flex items-center gap-1">
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="danger" size="sm" loading={pending}>
        Delete
      </Button>
      {/* The button that had focus is gone; land on the harmless choice. */}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        autoFocus
        onClick={() => setConfirming(false)}
      >
        Keep
      </Button>
      {state.message && state.tone !== 'success' && (
        <span role="alert" className="text-xs text-negative">
          {state.message}
        </span>
      )}
    </form>
  );
}

/* ------------------------------------------------------------- budgets --- */

export function AddBudgetForm({
  suggestions,
  currency,
}: {
  /** Existing expense categories first, then the common ones. */
  suggestions: string[];
  currency: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(setBudget, {});

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Status state={state} />
      <Field
        label="Category"
        name="category"
        required
        maxLength={80}
        list="budget-categories"
        placeholder="Food, Fuel, Shopping…"
        hint="Pick one or type your own. Setting one again changes its limit."
        error={state.fieldErrors?.category}
      />
      <datalist id="budget-categories">
        {suggestions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <Field
        label={`Monthly limit (${currency})`}
        name="amount"
        required
        inputMode="decimal"
        placeholder="8000"
        error={state.fieldErrors?.amount}
      />
      <Button type="submit" loading={pending} className="mt-1 w-full sm:w-auto sm:self-start">
        Save budget
      </Button>
    </form>
  );
}

export function DeleteBudgetButton({ id, name }: { id: string; name: string }) {
  const [, action, pending] = useActionState<FormState, FormData>(deleteBudget, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        loading={pending}
        aria-label={`Remove the ${name} budget`}
      >
        <Trash2 aria-hidden className="size-3.5" />
      </Button>
    </form>
  );
}

/* ------------------------------------------------------ recurring bills --- */

export function AddRecurringForm({
  accounts,
  categories,
  today: day,
  bill,
}: {
  accounts: (Account & { kind: string })[];
  categories: Category[];
  today: string;
  /** One that exists, to change. */
  bill?: {
    id: string;
    name: string;
    amount: string;
    cadence: string;
    nextDueOn: string;
    accountId: string | null;
    categoryId: string | null;
  };
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(addRecurring, {});

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Status state={state} />
      {bill && <input type="hidden" name="id" value={bill.id} />}
      <Field
        label="What is it?"
        name="name"
        required
        maxLength={120}
        defaultValue={bill?.name}
        placeholder="Netflix, rent, phone bill, gym…"
        error={state.fieldErrors?.name}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Amount"
          name="amount"
          required
          inputMode="decimal"
          placeholder="649"
          defaultValue={bill?.amount}
          error={state.fieldErrors?.amount}
        />
        <SelectField label="How often" name="cadence" defaultValue={bill?.cadence ?? 'monthly'}>
          {(Object.keys(CADENCE_LABEL) as Cadence[]).map((c) => (
            <option key={c} value={c}>
              {CADENCE_LABEL[c]}
            </option>
          ))}
        </SelectField>
      </div>
      <Field
        label="Next due"
        name="nextDueOn"
        type="date"
        defaultValue={bill?.nextDueOn ?? day}
        required
        error={state.fieldErrors?.nextDueOn}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Paid from"
          name="accountId"
          defaultValue={bill ? (bill.accountId ?? '') : usualAccount(accounts)?.id}
          hint={
            accounts.length
              ? 'Marking the bill paid records the expense here.'
              : 'Add an account to record payments.'
          }
          error={state.fieldErrors?.accountId}
        >
          <option value="">No account</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Category"
          name="categoryId"
          defaultValue={bill?.categoryId ?? ''}
          error={state.fieldErrors?.categoryId}
        >
          <option value="">Uncategorised</option>
          {categories
            .filter((c) => c.kind === 'expense')
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </SelectField>
      </div>
      <Button type="submit" loading={pending} className="mt-1 w-full sm:w-auto sm:self-start">
        {bill ? 'Save changes' : 'Add recurring bill'}
      </Button>
    </form>
  );
}

export function RecurringActions({
  id,
  name,
  children,
}: {
  id: string;
  name: string;
  children?: ReactNode;
}) {
  const [payState, pay, paying] = useActionState<FormState, FormData>(payRecurring, {});

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
      {payState.message && (
        <p
          role="status"
          className={cn(
            'basis-full text-right text-xs',
            payState.tone === 'error' ? 'text-negative' : 'text-text-secondary',
          )}
        >
          {payState.message}
        </p>
      )}
      <form action={pay}>
        <input type="hidden" name="id" value={id} />
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          loading={paying}
          aria-label={`Mark ${name} paid`}
        >
          <Check aria-hidden className="size-3.5" />
          Paid
        </Button>
      </form>
      {children}
      <DeleteButton id={id} bill={name} />
    </div>
  );
}
