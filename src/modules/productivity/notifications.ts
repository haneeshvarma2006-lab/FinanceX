import { after } from 'next/server';
import { pushToUser } from '@/modules/push/service';
import * as repo from './repository';

/**
 * In-app notifications.
 *
 * Distinct from email on purpose: these need no provider, so they are the
 * channel that actually works in this build. Every kind is user-switchable,
 * and every raise is deduplicated.
 */

export const NOTIFICATION_KINDS = {
  task_overdue: {
    label: 'Overdue tasks',
    description: 'When something you scheduled has passed its due time.',
  },
  habit_streak_risk: {
    label: 'Streak at risk',
    description: 'When a habit streak is about to break.',
  },
  goal_achieved: {
    label: 'Goal reached',
    description: 'When you hit a target you set.',
  },
  goal_off_track: {
    label: 'Goal falling behind',
    description: 'When a goal needs a faster pace to finish on time.',
  },
  budget_exceeded: {
    label: 'Budget exceeded',
    description: 'When spending in a category passes the budget you set.',
  },
  bill_due: {
    label: 'Bills due',
    description: 'Three days before a recurring bill is due, and when one is overdue.',
  },
  paid_back: {
    label: 'Paid back',
    description: 'When a payment settles money between you and a friend.',
  },
  price_alert: {
    label: 'Price alerts',
    description: 'When a market you set an alert on crosses your price.',
  },
  trading_review_due: {
    label: 'Trading review due',
    description: 'After a run of losing trades, as a prompt to review rather than continue.',
  },
  rule_fired: {
    label: 'Your own rules',
    description: 'When an automation rule you created matches its condition.',
  },
} as const;

export type NotificationKind = keyof typeof NOTIFICATION_KINDS;

export const NOTIFICATION_KIND_KEYS = Object.keys(NOTIFICATION_KINDS) as NotificationKind[];

export function isNotificationKind(value: string): value is NotificationKind {
  return value in NOTIFICATION_KINDS;
}

/**
 * Only same-origin paths are stored as notification targets. A notification is
 * a link the user is invited to click, so an absolute URL here would be an
 * open redirect with the product's own credibility behind it.
 */
function safeHref(href: string | undefined): string | null {
  if (!href) return null;
  const cleaned = href.replace(/[\t\n\r\0]/g, '');
  if (!cleaned.startsWith('/') || cleaned.startsWith('//')) return null;
  if (cleaned.includes('\\')) return null;
  if (/^\/+[a-z][a-z0-9+.-]*:/i.test(cleaned)) return null;
  return cleaned;
}

export type NotifyInput = {
  kind: NotificationKind;
  title: string;
  body?: string;
  href?: string;
  entityType?: string;
  entityId?: string;
  /** Without one, the same condition raises a new row every evaluation. */
  dedupeKey?: string;
};

/**
 * Raise a notification, honouring the user's preference for its kind.
 *
 * Returns whether a row was actually created — false means it was suppressed
 * by preference or by deduplication, both of which are normal.
 */
export async function notify(userId: string, input: NotifyInput): Promise<boolean> {
  if (!(await repo.isNotificationKindEnabled(userId, input.kind))) return false;

  const href = safeHref(input.href);
  const created = await repo.insertNotification({
    userId,
    kind: input.kind,
    title: input.title.slice(0, 200),
    body: input.body?.slice(0, 1000) ?? null,
    href,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    dedupeKey: input.dedupeKey ?? null,
  });

  // A new notification also goes to the person's phones, if they turned that
  // on. Only new ones: deduplication keeps a reminder from buzzing twice.
  if (created) {
    const send = () =>
      pushToUser(userId, {
        title: input.title,
        body: input.body,
        href: href ?? '/notifications',
        tag: input.entityId ? `${input.kind}:${input.entityId}` : input.kind,
        urgency: input.kind === 'price_alert' ? 'high' : 'normal',
      }).then(
        () => undefined,
        // The notification is saved either way; a push failure costs only the buzz.
        (error: unknown) =>
          console.error('push failed', error instanceof Error ? error.name : 'unknown'),
      );
    try {
      // After the response, inside a request, so a slow push service never
      // holds up a page.
      after(send);
    } catch {
      // Outside a request (a job, a test): send now.
      await send();
    }
  }
  return created;
}

/** Defaults for a new account: everything on, since all of it is user-initiated. */
export async function seedNotificationPreferences(userId: string): Promise<void> {
  for (const kind of NOTIFICATION_KIND_KEYS) {
    await repo.setNotificationPreference(userId, kind, true);
  }
}
