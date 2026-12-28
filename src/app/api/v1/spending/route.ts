import { authenticated } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import { todayFor } from '@/modules/dashboard/service';
import { isMonthKey, monthRange } from '@/modules/finance/insights';
import * as repo from '@/modules/finance/repository';
import { spendingByPlace } from '@/modules/finance/service';

/** What a month went on, by category, by place and by day, in the person's main currency. */
export const GET = authenticated(async ({ user, request }) => {
  const asked = new URL(request.url).searchParams.get('month') ?? undefined;
  const month = isMonthKey(asked) ? asked : todayFor(user.timezone).slice(0, 7);
  const { from, to } = monthRange(month);
  const [byCategory, places, days, categories] = await Promise.all([
    repo.spendingByCategoryIn(user.id, from, to, user.baseCurrency),
    spendingByPlace(user.id, from, to, user.baseCurrency),
    repo.dailySpending(user.id, from, to, user.baseCurrency),
    repo.listCategories(user.id),
  ]);
  const name = new Map(categories.map((c) => [c.id, c.name]));

  return ok({
    spentMinor: byCategory.reduce((sum, c) => sum + c.spentMinor, 0n),
    categories: byCategory
      .sort((a, b) => Number(b.spentMinor - a.spentMinor))
      .map(({ categoryId, spentMinor }) => ({
        id: categoryId ?? 'none',
        name: categoryId ? (name.get(categoryId) ?? 'Category') : 'No category',
        spentMinor,
      })),
    places: places.map(({ name: place, categoryId, count, spentMinor }) => ({
      name: place,
      category: categoryId ? (name.get(categoryId) ?? null) : null,
      count,
      spentMinor,
    })),
    days,
  });
});
