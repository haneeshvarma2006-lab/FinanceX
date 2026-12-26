import { authenticated, readBody } from '@/lib/api/handler';
import { ok } from '@/lib/result';
import * as finance from '@/modules/finance/service';
import { MAX_IMPORT_BYTES, statementImportSchema } from '@/modules/finance/validators';

/** What an import would do with each row, and how each place was filed before. Saves nothing. */
export const POST = authenticated(async ({ user, request }) => {
  const body = await readBody(request, statementImportSchema, MAX_IMPORT_BYTES);
  if (!body.ok) return body;
  const [statuses, known] = await Promise.all([
    finance.previewImport(user.id, body.value),
    finance.knownCategories(user.id),
  ]);
  return statuses.ok ? ok({ statuses: statuses.value, known }) : statuses;
});
