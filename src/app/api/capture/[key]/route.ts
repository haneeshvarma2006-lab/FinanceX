import { NextResponse } from 'next/server';
import { errorResponse, jsonResponse, MAX_BODY_BYTES } from '@/lib/api/handler';
import { captureAlert } from '@/modules/finance/service';

/** Shortcuts on an iPhone sends JSON, `{"text": "…"}`; Android apps the words themselves. */
function messageIn(body: string): string {
  try {
    const text: unknown = JSON.parse(body)?.text;
    return typeof text === 'string' ? text : body;
  } catch {
    return body;
  }
}

/**
 * Where a phone's automation app sends each bank message. The
 * key is in the address because that is the one thing such apps all let you
 * paste. It can only add payments to one account, and is replaced or turned
 * off from Finance.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ key: string }> },
): Promise<NextResponse> {
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) {
    return errorResponse({ kind: 'invalid', message: 'That message is too long.' });
  }
  const result = await captureAlert((await params).key, messageIn(await request.text()));
  return result.ok ? jsonResponse({ result: result.value }) : errorResponse(result.error);
}
