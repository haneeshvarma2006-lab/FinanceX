import { authenticated } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import { weatherIn } from '@/lib/weather';

/** The weather now, in `city` or around the phone. Null when it is not known. */
export const GET = authenticated(async ({ request }) => {
  const city = new URL(request.url).searchParams.get('city')?.trim().slice(0, 80);
  return ok({ weather: await weatherIn(city || undefined) });
});
