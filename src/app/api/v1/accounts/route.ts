import { authenticated, readBody } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import { AUTO_CATEGORIES } from '@/modules/finance/categorize';
import * as repo from '@/modules/finance/repository';
import * as finance from '@/modules/finance/service';
import { accountSchema } from '@/modules/finance/validators';

/** Accounts with their balances, and the categories a payment can go under. */
export const GET = authenticated(async ({ user }) => {
  const [accounts, balances, categories, keys] = await Promise.all([
    repo.listAccounts(user.id),
    repo.accountBalances(user.id),
    repo.listCategories(user.id),
    repo.listCaptureKeys(user.id),
  ]);

  const own = categories.filter((c) => c.kind === 'expense').map((c) => c.name);
  const taken = new Set(own.map((name) => name.toLowerCase()));

  return ok({
    accounts: accounts.map(({ id, name, kind, currency }) => ({
      id,
      name,
      kind,
      currency,
      balanceMinor: balances.get(id) ?? 0n,
      /** Whether some phone is saving payments here, and when one last did. */
      tracked: keys.has(id),
      trackedAt: keys.get(id) ?? null,
    })),
    categories: categories.map(({ id, name }) => ({ id, name })),
    /** What spending can be filed under: the person's own, then the usual ones. */
    spendingNames: [...own, ...AUTO_CATEGORIES.filter((name) => !taken.has(name.toLowerCase()))],
  });
});

export const POST = authenticated(async ({ user, request }) => {
  const body = await readBody(request, accountSchema);
  return body.ok ? finance.createAccount(user.id, body.value) : body;
});
