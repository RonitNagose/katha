import {
  corsHeaders,
  getR2Env,
  jsonResponse,
  requirePhotographerOwnership,
  signedR2Fetch,
} from '../_shared/r2Client.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { weddingId, objectKeys } = await req.json();
    if (!weddingId || !Array.isArray(objectKeys) || objectKeys.length === 0) {
      return jsonResponse({ error: 'weddingId and objectKeys[] are required' }, 400);
    }

    const { userId } = await requirePhotographerOwnership(req, weddingId);
    const env = getR2Env();

    // Ensure keys belong strictly to this photographer's wedding prefix
    const expectedPrefix = `weddings/${userId}/${weddingId}/`;
    const safeKeys = objectKeys.filter(
      (k): k is string => typeof k === 'string' && k.startsWith(expectedPrefix),
    );

    await Promise.all(
      safeKeys.map((key) =>
        signedR2Fetch({
          env,
          method: 'DELETE',
          objectKey: key,
        }),
      ),
    );

    return jsonResponse({ ok: true, deletedCount: safeKeys.length });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected error';
    const status = msg.startsWith('UNAUTHORIZED') ? 401 : msg.startsWith('FORBIDDEN') ? 403 : 500;
    return jsonResponse({ error: msg }, status);
  }
});
