import { authenticated } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import { todayFor } from '@/modules/dashboard/service';
import { monthFacts, storyMonth } from '@/modules/review/story';

/** A month of the person's own records, for the phone to tell as a story. */
export const GET = authenticated(async ({ user, request }) => {
  const today = todayFor(user.timezone);
  const asked = new URL(request.url).searchParams.get('month') ?? undefined;
  return ok(await monthFacts(user, storyMonth(today, asked), today));
});
