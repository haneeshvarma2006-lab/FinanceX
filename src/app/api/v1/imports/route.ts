import { authenticated, readBody } from '@/lib/api/handler';
import * as finance from '@/modules/finance/service';
import { MAX_IMPORT_BYTES, statementImportSchema } from '@/modules/finance/validators';

/** Save the ticked rows of a statement the phone has read. The file itself stays there. */
export const POST = authenticated(async ({ user, request }) => {
  const body = await readBody(request, statementImportSchema, MAX_IMPORT_BYTES);
  return body.ok ? finance.importStatement(user.id, body.value) : body;
});
