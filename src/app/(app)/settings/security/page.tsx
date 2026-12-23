import type { Metadata } from 'next';
import { Monitor, Smartphone } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { readSessionCookie } from '@/lib/auth/cookies';
import { hashToken } from '@/lib/security/tokens';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { Badge } from '@/components/ui/money';
import { canDeliverToUsers } from '@/modules/email/service';
import * as repo from '@/modules/identity/repository';
import { isGoogleConfigured } from '@/modules/identity/oauth';
import { deviceLabel } from '@/modules/push/endpoint';
import { RevokeSessionButton, RevokeOthersButton, UnlinkButton } from './controls';

export const metadata: Metadata = { title: 'Security' };

/**
 * Name a session well enough that a user can decide whether to revoke it.
 *
 * A native client sends the device name it was given at sign-in, which is far
 * more useful than a user-agent string — so when the session came from one,
 * that name is used verbatim rather than pattern-matched.
 */
function describeSession(client: string, agent: string | null): string {
  if (client !== 'web') return agent ?? 'Mobile device';

  return deviceLabel(agent) ?? 'Unknown device';
}

export default async function SecuritySettingsPage() {
  const user = await requireUser();

  const token = await readSessionCookie();
  const [sessions, linked, currentId] = await Promise.all([
    repo.listSessionsForUser(user.id, new Date()),
    repo.listOAuthAccountsForUser(user.id),
    token ? repo.findSessionIdByTokenHash(hashToken(token)) : null,
  ]);

  const hasPassword = user.passwordHash !== repo.NO_PASSWORD;
  const when = new Intl.DateTimeFormat(user.locale || 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: user.timezone,
  });

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader
          title="Where you are signed in"
          description="Every active session on your account. Signing one out takes effect immediately."
        />
        <CardBody className="p-0">
          {sessions.length === 0 ? (
            <EmptyState
              title="No active sessions"
              description="That is unexpected while you are reading this page — try reloading."
              icon={<Monitor aria-hidden className="size-5" />}
            />
          ) : (
            <ul className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
              {sessions.map((session) => {
                const label = describeSession(session.client, session.userAgent);
                const phone = session.client !== 'web' || /Android|iPhone|iPad/.test(label);
                const Icon = phone ? Smartphone : Monitor;
                return (
                  <li
                    key={session.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon aria-hidden className="size-4.5 shrink-0 text-text-muted" />
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-text-primary">
                          <span className="min-w-0 break-words">{label}</span>
                          {session.id === currentId && <Badge tone="accent">This device</Badge>}
                          {session.client !== 'web' && (
                            <Badge tone="accent">{session.client}</Badge>
                          )}
                        </p>
                        <p className="numeric mt-0.5 text-xs text-text-muted">
                          Started {when.format(session.createdAt)}
                          {session.ip ? ` · ${session.ip}` : ''}
                        </p>
                      </div>
                    </div>
                    <RevokeSessionButton sessionId={session.id} />
                  </li>
                );
              })}
            </ul>
          )}
          {sessions.length > 1 && (
            <div className="border-t border-border-subtle/70 px-5 py-4">
              <RevokeOthersButton />
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="How you sign in"
          description="Your password and any connected accounts."
        />
        <CardBody className="p-0">
          <ul className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
            <li className="flex items-start justify-between gap-4 px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-text-primary">Password</p>
                <p className="mt-0.5 max-w-prose text-xs text-pretty text-text-muted">
                  {canDeliverToUsers()
                    ? 'To choose a new one, sign out and use “Forgot your password?” on the sign-in page.'
                    : 'A forgotten password cannot be reset by email here yet, so keep yours somewhere safe.'}
                </p>
              </div>
              {hasPassword ? (
                <Badge tone="positive">Set</Badge>
              ) : (
                <Badge tone="warning">Not set</Badge>
              )}
            </li>

            {linked.length === 0 && (
              <li className="px-5 py-3.5">
                <p className="text-sm font-medium text-text-primary">Google</p>
                <p className="mt-0.5 max-w-prose text-xs text-pretty text-text-muted">
                  {isGoogleConfigured()
                    ? 'Not connected. You can connect a Google account to sign in with one click.'
                    : 'Not connected. Google sign-in is not available here yet.'}
                </p>
              </li>
            )}
            {linked.map((account) => {
              // Removing the only way in would lock the account.
              const onlyWayIn = !hasPassword && linked.length === 1;
              return (
                <li
                  key={account.id}
                  className="flex items-center justify-between gap-4 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-text-primary capitalize">
                      {account.provider}
                    </p>
                    <p className="mt-0.5 text-xs break-words text-text-muted">
                      {account.providerEmail ?? 'Linked account'}
                    </p>
                    {onlyWayIn && (
                      <p className="mt-0.5 text-xs text-pretty text-text-muted">
                        This is your only way to sign in, so it cannot be disconnected.
                      </p>
                    )}
                  </div>
                  <UnlinkButton accountId={account.id} disabled={onlyWayIn} />
                </li>
              );
            })}
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}
