import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getEnv, resetEnvCache } from '@/lib/env';

/**
 * M0 acceptance: the process must refuse to start on a missing or malformed
 * secret, with a message that says which one.
 */

const original = { ...process.env };

beforeEach(resetEnvCache);
afterEach(() => {
  process.env = { ...original };
  resetEnvCache();
});

describe('environment contract', () => {
  it('accepts a complete environment', () => {
    expect(() => getEnv()).not.toThrow();
  });

  it('refuses a short AUTH_SECRET', () => {
    process.env.AUTH_SECRET = 'too-short';
    expect(() => getEnv()).toThrow(/AUTH_SECRET.*32/s);
  });

  it('refuses a missing AUTH_SECRET', () => {
    delete process.env.AUTH_SECRET;
    expect(() => getEnv()).toThrow(/AUTH_SECRET/);
  });

  it('points the reader at the fix', () => {
    delete process.env.AUTH_SECRET;
    expect(() => getEnv()).toThrow(/\.env\.example/);
  });

  it('defaults the optional settings', () => {
    delete process.env.SESSION_ABSOLUTE_DAYS;
    delete process.env.SESSION_IDLE_HOURS;
    delete process.env.TRUST_PROXY_HEADERS;

    const env = getEnv();
    expect(env.SESSION_ABSOLUTE_DAYS).toBe(30);
    expect(env.SESSION_IDLE_HOURS).toBe(72);
    expect(env.TRUST_PROXY_HEADERS).toBe(false);
  });

  it('does not trust proxy headers unless explicitly enabled', () => {
    process.env.TRUST_PROXY_HEADERS = 'yes';
    // Anything other than the literal "true" is rejected rather than coerced,
    // so a typo cannot silently enable header spoofing.
    expect(() => getEnv()).toThrow(/TRUST_PROXY_HEADERS/);
  });

  it('memoises after a successful parse', () => {
    expect(getEnv()).toBe(getEnv());
  });
});

describe('origin validation', () => {
  it('refuses an APP_URL that is not an http origin', () => {
    process.env.APP_URL = 'javascript:alert(1)';
    expect(() => getEnv()).toThrow(/APP_URL/);
  });
});

describe('blank values from a hosting platform', () => {
  it('treats an empty string as unset, so the default applies', () => {
    // A platform variable added with the value left blank. Without this, the
    // enum rejects '' and the whole build fails on a variable nobody set.
    process.env.TRUST_PROXY_HEADERS = '';
    process.env.SESSION_IDLE_HOURS = '';
    resetEnvCache();

    const env = getEnv();
    expect(env.TRUST_PROXY_HEADERS).toBe(false);
    expect(env.SESSION_IDLE_HOURS).toBe(72);
  });

  it('still refuses a blank value where there is no default', () => {
    process.env.AUTH_SECRET = '';
    resetEnvCache();
    expect(() => getEnv()).toThrow(/AUTH_SECRET/);
  });
});
