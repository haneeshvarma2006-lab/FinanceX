import type { Metadata } from 'next';
import Link from 'next/link';
import { Bell, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/cn';
import { dayIn, shortDay } from '@/lib/dates';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { PageHeader } from '@/components/ui/money';
import * as repo from '@/modules/productivity/repository';
import { MarkAllReadButton, MarkReadButton } from './views';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: 'Notifications' };

export default async function NotificationsPage() {
  const user = await requireUser();

  const [items, unread] = await Promise.all([
    repo.listNotifications(user.id, { limit: 50 }),
    repo.countUnreadNotifications(user.id),
  ]);

  const today = dayIn(new Date(), user.timezone);
  const time = new Intl.DateTimeFormat(user.locale || 'en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: user.timezone,
  });
  // Newest first already, so each day's notifications arrive together.
  const days = new Map<string, typeof items>();
  for (const item of items) {
    const day = dayIn(item.createdAt, user.timezone);
    days.set(day, [...(days.get(day) ?? []), item]);
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Notifications"
        description="Alerts raised from your own data."
        action={
          <Link
            href="/settings/notifications"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] border border-border-strong bg-surface-raised px-4.5 text-sm font-medium text-text-primary transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay sm:w-auto"
          >
            <SlidersHorizontal aria-hidden className="size-4 text-text-muted" />
            Preferences
          </Link>
        }
      />

      <Card>
        {items.length === 0 ? (
          <EmptyState
            icon={<Bell aria-hidden className="size-5" />}
            title="Nothing yet"
            description={`${brand.name} raises a notification when something in your own records changes state: a streak at risk, a budget passed, a run of losing trades.`}
          />
        ) : (
          <>
            <CardHeader
              title={unread > 0 ? `${unread} unread` : 'All caught up'}
              action={unread > 0 ? <MarkAllReadButton /> : undefined}
            />
            {[...days].map(([day, dayItems]) => (
              <section key={day} aria-labelledby={`day-${day}`}>
                <h3
                  id={`day-${day}`}
                  className="border-y border-border-subtle/70 bg-surface-sunken px-5 py-2 text-xs font-medium text-text-secondary"
                >
                  {shortDay(day, today)}
                </h3>
                <ul className="divide-y divide-border-subtle/70">
                  {dayItems.map((item) => (
                    <li
                      key={item.id}
                      className={cn(
                        'relative flex items-start gap-3 px-5 py-3.5',
                        item.href &&
                          'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay/40',
                      )}
                    >
                      {/* The gutter is kept on read rows, so every title starts on one line. */}
                      <span
                        className={cn(
                          'mt-2 size-2 shrink-0 rounded-full',
                          !item.readAt && 'bg-accent',
                        )}
                      >
                        {!item.readAt && <span className="sr-only">Unread</span>}
                      </span>
                      <div className="min-w-0 flex-1 sm:flex sm:items-start sm:gap-6">
                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              'text-sm leading-6 break-words',
                              item.readAt
                                ? 'text-text-secondary'
                                : 'font-semibold text-text-primary',
                            )}
                          >
                            {item.href ? (
                              <Link
                                href={item.href as '/tasks'}
                                className="underline-offset-4 before:absolute before:inset-0 hover:underline"
                              >
                                {item.title}
                              </Link>
                            ) : (
                              item.title
                            )}
                          </p>
                          {item.body && (
                            <p
                              className={cn(
                                'max-w-prose text-sm text-pretty break-words',
                                item.readAt ? 'text-text-muted' : 'text-text-secondary',
                              )}
                            >
                              {item.body}
                            </p>
                          )}
                        </div>
                        <div className="flex min-h-6 items-center justify-between gap-2 max-sm:mt-0.5">
                          <time
                            dateTime={item.createdAt.toISOString()}
                            className="numeric text-xs whitespace-nowrap text-text-muted"
                          >
                            {time.format(item.createdAt)}
                          </time>
                          {unread > 0 && (
                            <div className="relative -my-2 flex justify-end sm:w-24">
                              {!item.readAt && <MarkReadButton id={item.id} title={item.title} />}
                            </div>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </Card>
    </div>
  );
}
