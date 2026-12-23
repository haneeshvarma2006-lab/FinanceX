import { getCloudflareContext } from '@opennextjs/cloudflare';

/**
 * Where bill photos live: a private Cloudflare R2 bucket. Nothing in it has a
 * public URL; every read goes through the app, which checks the photo is yours.
 */
type BillStore = {
  put(
    key: string,
    value: Uint8Array,
    options: { httpMetadata: { contentType: string } },
  ): Promise<unknown>;
  /** Null when the photo is not there. */
  get(key: string): Promise<{ body: ReadableStream<Uint8Array> } | null>;
  delete(keys: string[]): Promise<void>;
};

/** The `BILLS` binding in wrangler.jsonc, or null when photos are not kept. */
export function billStore(): BillStore | null {
  return (getCloudflareContext().env as { BILLS?: BillStore }).BILLS ?? null;
}
