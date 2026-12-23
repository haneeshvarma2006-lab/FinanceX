import { getCloudflareContext } from '@opennextjs/cloudflare';

/** The one Cloudflare binding the app uses: a private R2 bucket (wrangler.jsonc). */
export type BillsBucket = {
  put(
    key: string,
    value: Uint8Array,
    options: { httpMetadata: { contentType: string } },
  ): Promise<unknown>;
  get(
    key: string,
  ): Promise<{ body: ReadableStream<Uint8Array>; httpMetadata?: { contentType?: string } } | null>;
  delete(keys: string[]): Promise<void>;
};

type Context = { ctx: object; env: { BILLS?: BillsBucket } };

/** This request's Cloudflare context, or null on any other host. */
export function cloudflare(): Context | null {
  if (globalThis.navigator?.userAgent !== 'Cloudflare-Workers') return null;
  return getCloudflareContext() as unknown as Context;
}
