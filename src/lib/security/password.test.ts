import { afterEach, describe, expect, it, vi } from 'vitest';
import { hashPassword, verifyPassword } from './password';

describe('password hashing', () => {
  it('verifies a correct password', async () => {
    const digest = await hashPassword('correct horse battery staple');
    expect(await verifyPassword(digest, 'correct horse battery staple')).toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const digest = await hashPassword('correct horse battery staple');
    expect(await verifyPassword(digest, 'Correct horse battery staple')).toBe(false);
    expect(await verifyPassword(digest, '')).toBe(false);
  });

  it('uses argon2id with a per-hash salt', async () => {
    const a = await hashPassword('same password');
    const b = await hashPassword('same password');

    expect(a).toMatch(/^\$argon2id\$/);
    expect(a).not.toBe(b); // distinct salts
    expect(await verifyPassword(b, 'same password')).toBe(true);
  });

  it('still verifies a digest written by the old native library', async () => {
    const digest =
      '$argon2id$v=19$m=39936,t=3,p=1$+7cArYhXqo5jL6D1JQ+d1w$nVcsrg5gU2eaHGyj1QTfqBvocfd5aX5DP5naUqTFdbA';
    expect(await verifyPassword(digest, 'correct horse battery staple')).toBe(true);
    expect(await verifyPassword(digest, 'wrong')).toBe(false);
  });

  it('never embeds the plaintext', async () => {
    const digest = await hashPassword('hunter2');
    expect(digest).not.toContain('hunter2');
  });

  it('treats a corrupt digest as a failed verification, not an error', async () => {
    expect(await verifyPassword('not-a-hash', 'anything')).toBe(false);
    expect(await verifyPassword('', 'anything')).toBe(false);
  });

  it('handles unicode and long passphrases', async () => {
    const pass = '🔐 गोपनीय passphrase with spaces ' + 'x'.repeat(200);
    const digest = await hashPassword(pass);
    expect(await verifyPassword(digest, pass)).toBe(true);
  });
});

describe('where the hashing is done', () => {
  const context = Symbol.for('__cloudflare-context__');
  const globals = globalThis as Record<symbol, unknown>;
  const before = globals[context];
  afterEach(() => {
    globals[context] = before;
    vi.restoreAllMocks();
  });
  const bind = (hasher: object) => {
    globals[context] = {
      env: { PASSWORDS: { idFromName: (name: string) => name, get: () => hasher } },
    };
  };

  it('asks the Durable Object when there is one', async () => {
    bind({ hash: async () => 'from there', verify: async () => true });
    expect(await hashPassword('x')).toBe('from there');
    expect(await verifyPassword('any', 'x')).toBe(true);
  });

  it('does it here when the Durable Object fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const down = async () => {
      throw new Error('overloaded');
    };
    bind({ hash: down, verify: down });
    const digest = await hashPassword('correct horse');
    expect(await verifyPassword(digest, 'correct horse')).toBe(true);
    expect(await verifyPassword(digest, 'wrong')).toBe(false);
  });
});
