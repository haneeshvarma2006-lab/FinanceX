import { getCloudflareContext } from '@opennextjs/cloudflare';
import { hash, verify } from './argon2';

type Hasher = {
  hash(plaintext: string): Promise<string>;
  verify(digest: string, plaintext: string): Promise<boolean>;
};
type Hashers = { idFromName(name: string): unknown; get(id: unknown): Hasher };

/**
 * Hashing is far more work than Cloudflare's free plan gives a page (10 ms):
 * a few sign-ups close together used up the allowance and the next visitors
 * got an error page. A Durable Object has 30 seconds, so it is done in
 * `PasswordHasher` in cloudflare/worker.ts. Where there is none (tests), or it
 * cannot answer, it is done here.
 *
 * shortcut: one object hashes one password at a time, about ten a second; use
 * several names when more people than that sign in at once.
 */
async function hashing<T>(there: (hasher: Hasher) => Promise<T>, here: () => T): Promise<T> {
  let hashers: Hashers | undefined;
  try {
    hashers = (getCloudflareContext().env as { PASSWORDS?: Hashers }).PASSWORDS;
    if (hashers) return await there(hashers.get(hashers.idFromName('one')));
  } catch (error) {
    if (hashers) console.error('The hashing object did not answer', error);
  }
  return here();
}

export const hashPassword = (plaintext: string): Promise<string> =>
  hashing(
    (hasher) => hasher.hash(plaintext),
    () => hash(plaintext),
  );

export const verifyPassword = (digest: string, plaintext: string): Promise<boolean> =>
  hashing(
    (hasher) => hasher.verify(digest, plaintext),
    () => verify(digest, plaintext),
  );
