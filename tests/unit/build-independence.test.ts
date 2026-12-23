import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * `next build` imports every route module to read its exported configuration.
 * Anything a route's import graph constructs at module scope therefore has to
 * succeed during the build — with no database and no secrets.
 *
 * This is not hypothetical: the database client was once built at import time,
 * and the production build failed before a single request was served.
 */
describe('invariant: the build needs no runtime secrets', () => {
  const saved = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    for (const key of ['AUTH_SECRET', 'APP_URL', 'TRUST_PROXY_HEADERS']) {
      delete process.env[key];
    }
  });

  afterEach(() => {
    process.env = { ...saved };
    vi.resetModules();
  });

  it('imports the database client without a database', async () => {
    await expect(import('@/lib/db/client')).resolves.toHaveProperty('db');
  });

  it('imports the modules a route pulls in, without secrets', async () => {
    // The exact chain that broke the deployment: the OAuth callback imports
    // the identity repository, which imports the database client.
    await expect(import('@/modules/identity/repository')).resolves.toBeDefined();
    await expect(import('@/modules/identity/oauth')).resolves.toBeDefined();
  });

  it('still fails loudly the moment the database is actually used', async () => {
    const { db } = await import('@/lib/db/client');
    // Deferred, not skipped: with no database bound, first use is an error,
    // never a silent fallback.
    expect(() => db.select()).toThrow();
  });
});
