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
    const { weddingId, objectKey, uploadId } = await req.json();
    if (!weddingId || !objectKey || !uploadId) {
      return jsonResponse({ error: 'weddingId, objectKey, and uploadId are required' }, 400);
    }

    await requirePhotographerOwnership(req, weddingId);
    const env = getR2Env();

    const res = await signedR2Fetch({
      env,
      method: 'DELETE',
      objectKey,
      query: { uploadId: String(uploadId) },
    });

    if (!res.ok && res.status !== 404) {
      const text = await res.text();
      return jsonResponse({ error: `R2 AbortMultipartUpload failed: ${text}` }, 502);
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected error';
    const status = msg.startsWith('UNAUTHORIZED') ? 401 : msg.startsWith('FORBIDDEN') ? 403 : 500;
    return jsonResponse({ error: msg }, status);
  }
});
