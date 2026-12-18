import type { Metadata } from 'next';
import Link from 'next/link';
import { Bell, CheckCheck, Inbox, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/cn';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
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

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Inbox"
        accent="accent"
        icon={<Bell />}
        title="Notifications"
        description="Alerts raised from your own data."
        action={
          <Link
            href="/settings/notifications"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-border-subtle bg-surface-overlay/70 px-4.5 text-sm text-text-primary shadow-(--shadow-edge) transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:border-border-strong hover:bg-surface-overlay sm:w-auto"
          >
            <SlidersHorizontal aria-hidden className="size-4 text-text-muted" />
            Preferences
          </Link>
        }
      />

      <Card>
        <CardHeader
          title={unread > 0 ? `${unread} unread` : 'All caught up'}
          icon={unread > 0 ? <Inbox /> : <CheckCheck />}
          action={unread > 0 ? <MarkAllReadButton /> : undefined}
        />
        <CardBody className="p-0 pb-2 sm:p-0 sm:pb-2">
          {items.length === 0 ? (
            <EmptyState
              icon={<Bell aria-hidden className="size-5" />}
              title="Nothing yet"
              description={`${brand.name} raises a notification when something in your own records changes state — a streak at risk, a budget passed, a run of losing trades.`}
            />
          ) : (
            <ul className="divide-y divide-border-subtle/70">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    'flex items-start gap-3.5 px-5 py-4 sm:px-6',
                    'transition-colors duration-[var(--duration-fast)] ease-(--ease-out-soft) hover:bg-surface-overlay/40',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'relative mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset',
                      item.readAt
                        ? 'bg-surface-inset text-text-muted ring-border-subtle'
                        : 'bg-surface-overlay text-text-primary ring-border-strong',
                    )}
                  >
                    <Bell className="size-3.5" />
                    {!item.readAt && (
                      <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-accent ring-2 ring-surface-raised" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        'text-sm leading-6',
                        item.readAt ? 'text-text-secondary' : 'font-medium text-text-primary',
                      )}
                    >
                      {item.href ? (
                        <Link
                          href={item.href as '/tasks'}
                          className="underline-offset-4 hover:underline"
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
                          'mt-0.5 max-w-prose text-xs leading-5 text-pretty',
                          item.readAt ? 'text-text-muted' : 'text-text-secondary',
                        )}
                      >
                        {item.body}
                      </p>
                    )}
                    <p className="numeric mt-1.5 text-xs text-text-muted">
                      {item.createdAt.toISOString().slice(0, 16).replace('T', ' ')} UTC
                    </p>
                  </div>

                  {!item.readAt && (
                    <div className="-my-0.5 shrink-0">
                      <MarkReadButton id={item.id} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
