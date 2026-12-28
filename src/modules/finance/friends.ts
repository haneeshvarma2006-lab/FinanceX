import { settledBy } from '@nestedflow/domain/finance';
import { allocate, formatMoney, parseAmount, type Currency } from '@nestedflow/domain/money';
import { conflict, invalid, notFound, ok, type Result } from '@/lib/result';
import { dayIn } from '@/lib/dates';
import { getEnv } from '@/lib/env';
import { consume, RULES } from '@/lib/security/rate-limit';
import { generateSessionToken, hashToken } from '@/lib/security/tokens';
import { findUserById } from '@/modules/identity/repository';
import { notify } from '@/modules/productivity/notifications';
import * as repo from './repository';
import type { Iou } from './schema';
import type { SplitInput } from './validators';

/** Money between friends: splitting a bill, and ticking it off when it is paid. */

/** Save who owes what for one bill. An odd paisa goes to the first share, which is the user's own. */
export async function splitBill(
  userId: string,
  input: SplitInput,
  currency: Currency,
  today: string,
): Promise<Result<Iou[]>> {
  const people = [
    ...new Map(input.people.map((name) => [name.toLowerCase(), name] as const)).values(),
  ];
  if (input.how === 'i-owe' && people.length > 1) {
    return invalid('people', 'Pick one person you owe');
  }
  let total: bigint;
  try {
    total = parseAmount(input.amount, currency);
  } catch (error) {
    return invalid('amount', error instanceof Error ? error.message : 'Invalid amount');
  }
  const shares = people.length + (input.how === 'split' ? 1 : 0);
  if (total < BigInt(shares)) return invalid('amount', 'Enter an amount above zero');

  const parts = allocate(total, shares);
  const theirs = input.how === 'split' ? parts.slice(1) : parts;
  return ok(
    await repo.insertIous(
      userId,
      people.map((person, i) => ({
        person,
        note: input.note || null,
        amountMinor: input.how === 'i-owe' ? -theirs[i]! : theirs[i]!,
        currency,
        createdOn: today,
      })),
    ),
  );
}

export async function markPaid(
  userId: string,
  id: string,
  paidOn: string | null,
): Promise<Result<Iou>> {
  const [row] = await repo.settleIous(userId, [id], paidOn);
  return row ? ok(row) : notFound();
}

export async function removeIou(userId: string, id: string): Promise<Result<null>> {
  return (await repo.deleteIou(userId, id)) ? ok(null) : notFound();
}

/** Tick off whatever these new payments settle, and say so. */
export async function settleFrom(userId: string, payments: readonly repo.Saved[]): Promise<void> {
  if (payments.length === 0) return;
  let open = await repo.listOpenIous(userId);
  for (const payment of payments) {
    if (open.length === 0) return;
    const settled = settledBy(
      {
        name: payment.description,
        amountMinor: payment.amountMinor,
        currency: payment.currency,
        day: payment.occurredOn,
      },
      open,
    );
    if (settled.length === 0) continue;
    const ids = settled.map((s) => s.id);
    await repo.settleIous(userId, ids, payment.occurredOn, payment.id);
    open = open.filter((o) => !ids.includes(o.id));

    const { person } = settled[0]!;
    const came = payment.amountMinor > 0n;
    const amount = formatMoney(
      came ? payment.amountMinor : -payment.amountMinor,
      payment.currency as Currency,
    ).replace(/\.00$/, '');
    await notify(userId, {
      kind: 'paid_back',
      title: came ? `${person} paid you back ${amount}` : `You paid ${person} back ${amount}`,
      body: 'Ticked off by itself.',
      href: '/finance/friends',
      dedupeKey: `paid_back:${payment.id}`,
    });
  }
}

const LINK_DAYS = 30;

/** An address to send one friend: what is open between them, with no account needed. */
export async function linkFor(
  userId: string,
  person: string,
  now = new Date(),
): Promise<Result<{ url: string }>> {
  const open = await repo.listOpenIous(userId);
  const theirs = open.find((i) => i.person.toLowerCase() === person.toLowerCase());
  if (!theirs) return notFound();
  const token = generateSessionToken();
  await repo.insertFriendLink(
    {
      tokenHash: hashToken(token),
      userId,
      person: theirs.person,
      expiresAt: new Date(now.getTime() + LINK_DAYS * 86_400_000),
    },
    now,
  );
  return ok({ url: `${getEnv().APP_URL}/s/${token}` });
}

/**
 * What a friend's link shows: only what is open with them, the user's first
 * name, and the UPI ID when the user gave one. Null when the link is not one of
 * ours or has run out.
 */
export async function sharedWith(token: string, now = new Date()) {
  const link = await repo.findFriendLink(hashToken(token), now);
  const owner = link && (await findUserById(link.userId));
  if (!link || !owner) return null;
  const open = (await repo.listOpenIous(link.userId)).filter(
    (i) => i.person.toLowerCase() === link.person.toLowerCase(),
  );
  return {
    from: owner.displayName.trim().split(/\s+/)[0]!,
    userId: owner.id,
    today: dayIn(now, owner.timezone),
    person: link.person,
    upiId: owner.upiId,
    open,
  };
}

/** The friend pressed "I have paid". Nothing is settled: the user is told and decides. */
export async function sayPaid(token: string, now = new Date()): Promise<Result<null>> {
  const shared = await sharedWith(token, now);
  if (!shared) return notFound();
  const limit = await consume(`said-paid:${hashToken(token)}`, RULES.saidPaidPerHour, now);
  if (!limit.allowed) return conflict('Pressed too many times. Try again later.');
  const owed = shared.open.filter((i) => i.amountMinor > 0n);
  if (owed.length === 0) return ok(null);
  const said = await repo.saidPaid(
    shared.userId,
    owed.map((i) => i.id),
    shared.today,
  );
  if (said.length > 0) {
    await notify(shared.userId, {
      kind: 'paid_back',
      title: `${shared.person} says they paid you`,
      body: 'Check that it arrived, then tick it off.',
      href: '/finance/friends',
      // One for each thing they say they paid, however often the button is pressed.
      dedupeKey: `said_paid:${said[0]!.id}`,
    });
  }
  return ok(null);
}

/** Everything the friends page shows. Names already used come first among those offered. */
export async function friendsOf(userId: string) {
  const [open, settled, paid] = await Promise.all([
    repo.listOpenIous(userId),
    repo.listSettledIous(userId),
    repo.namesIn(userId, 'Friends & family'),
  ]);
  const names = new Map(
    [...open, ...settled]
      .map((i) => i.person)
      .concat(paid)
      .map((name) => [name.toLowerCase(), name] as const)
      .reverse(),
  );
  return { open, settled, names: [...names.values()].reverse().slice(0, 12) };
}
