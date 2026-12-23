import { headers } from 'next/headers';
import { getEnv } from '@/lib/env';
import type { RequestContext } from '@/modules/identity/service';

/**
 * CF-Connecting-IP is the address Cloudflare itself saw. X-Forwarded-For is
 * not used: Cloudflare appends to it, so its first entry is whatever the
 * caller typed, which would walk straight past a per-IP rate limit.
 */
export async function getRequestContext(): Promise<RequestContext> {
  const h = await headers();

  const userAgent = h.get('user-agent')?.slice(0, 512) ?? null;

  const ip = getEnv().TRUST_PROXY_HEADERS ? h.get('cf-connecting-ip') : null;

  return { ip: ip && ip.length <= 45 ? ip : null, userAgent };
}
