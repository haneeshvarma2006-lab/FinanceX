import { randomBytes, timingSafeEqual } from 'node:crypto';
import { argon2id } from '@noble/hashes/argon2.js';

/**
 * argon2id at OWASP's floor: 19 MiB, t=2, p=1. A Worker has 128 MB for every
 * request it is serving, so a heavier hash is paid for in crashed sign-ins.
 * The synchronous version for the same reason: hashes run one after another,
 * where the async one interleaves them and holds all their memory at once.
 *
 * Plain JavaScript rather than a native addon, because Cloudflare Workers can
 * load neither a `.node` binary nor WebAssembly compiled at run time.
 */
const MEMORY_KIB = 19_456;
const PASSES = 2;
const LANES = 1;

/** The standard digest format, so hashes written by any argon2 library verify. */
const DIGEST = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64').replace(/=+$/, '');

export async function hashPassword(plaintext: string): Promise<string> {
  const salt = randomBytes(16);
  const key = argon2id(plaintext, salt, {
    m: MEMORY_KIB,
    t: PASSES,
    p: LANES,
    dkLen: 32,
  });
  return `$argon2id$v=19$m=${MEMORY_KIB},t=${PASSES},p=${LANES}$${base64(salt)}$${base64(key)}`;
}

/**
 * Returns false rather than throwing on a malformed digest, so a corrupt row
 * reads as "wrong password" instead of a 500 that tells the caller the account
 * exists and is broken.
 */
export async function verifyPassword(digest: string, plaintext: string): Promise<boolean> {
  const [, m, t, p, salt, key] = DIGEST.exec(digest) ?? [];
  if (!salt || !key) return false;
  try {
    const expected = Buffer.from(key, 'base64');
    const actual = argon2id(plaintext, Buffer.from(salt, 'base64'), {
      m: Number(m),
      t: Number(t),
      p: Number(p),
      dkLen: expected.length,
    });
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
