import type { Metadata } from 'next';
import { KeyRound, Monitor, Smartphone } from 'lucide-react';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { Badge } from '@/components/ui/money';
import * as repo from '@/modules/identity/repository';
import { isGoogleConfigured } from '@/modules/identity/oauth';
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

  if (!agent) return 'Unknown device';
  if (/android/i.test(agent)) return 'Android browser';
  if (/iphone|ipad/i.test(agent)) return 'iOS browser';
  if (/macintosh/i.test(agent)) return 'Mac browser';
  if (/windows/i.test(agent)) return 'Windows browser';
  if (/linux/i.test(agent)) return 'Linux browser';
  return 'Browser';
}

export default async function SecuritySettingsPage() {
  const user = await requireUser();

  const [sessions, linked] = await Promise.all([
    repo.listSessionsForUser(user.id, new Date()),
    repo.listOAuthAccountsForUser(user.id),
  ]);

  const hasPassword = user.passwordHash !== repo.NO_PASSWORD;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader
          title="Where you are signed in"
          description="Every active session on your account. Signing one out takes effect immediately."
          action={sessions.length > 1 ? <RevokeOthersButton /> : undefined}
        />
        <CardBody className="p-0 sm:px-0">
          {sessions.length === 0 ? (
            <EmptyState
              title="No active sessions"
              description="That is unexpected while you are reading this page — try reloading."
              icon={<Monitor aria-hidden className="size-5" />}
            />
          ) : (
            <ul className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
              {sessions.map((session) => (
                <li
                  key={session.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-surface-overlay/40 sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-surface-overlay text-text-secondary"
                    >
                      {session.client === 'web' ? (
                        <Monitor className="size-4" />
                      ) : (
                        <Smartphone className="size-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-text-primary">
                        {describeSession(session.client, session.userAgent)}
                        {session.client !== 'web' && <Badge tone="accent">{session.client}</Badge>}
                      </p>
                      <p className="numeric mt-0.5 text-xs text-text-muted">
                        Started {session.createdAt.toISOString().slice(0, 16).replace('T', ' ')} UTC
                        {session.ip ? ` · ${session.ip}` : ''}
                      </p>
                    </div>
                  </div>
                  <RevokeSessionButton sessionId={session.id} />
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Connected accounts"
          description="External sign-in methods linked to this account."
        />
        <CardBody className="p-0 sm:px-0">
          {linked.length === 0 ? (
            <EmptyState
              title="Nothing connected"
              description={
                isGoogleConfigured()
                  ? 'You can connect a Google account to sign in with one click.'
                  : 'Google sign-in is not configured on this deployment, so there is nothing to connect yet.'
              }
            />
          ) : (
            <ul className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
              {linked.map((account) => (
                <li
                  key={account.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-surface-overlay/40 sm:px-6"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium capitalize text-text-primary">
                      {account.provider}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-text-muted">
                      {account.providerEmail ?? 'Linked account'}
                    </p>
                  </div>
                  <UnlinkButton
                    accountId={account.id}
                    // Removing the only way in would lock the account.
                    disabled={!hasPassword && linked.length === 1}
                  />
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Sign-in method" />
        <CardBody className="flex flex-col gap-4">
          <div className="flex items-center gap-3 rounded-[var(--radius-card)] border border-border-subtle bg-surface-inset px-4 py-3">
            <span
              aria-hidden
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-surface-overlay text-text-secondary"
            >
              <KeyRound className="size-4" />
            </span>
            <span className="text-sm font-medium text-text-primary">Password</span>
            <span className="ml-auto">
              {hasPassword ? (
                <Badge tone="positive">Set</Badge>
              ) : (
                <Badge tone="warning">Not set</Badge>
              )}
            </span>
          </div>
          <p className="text-sm text-pretty text-text-secondary">
            Password reset by email is not available on this deployment — no email provider is
            configured, and a reset flow that cannot deliver mail would be security theatre rather
            than a feature. Keep your password somewhere safe.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
