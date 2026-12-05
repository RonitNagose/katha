import {
  corsHeaders,
  getR2Env,
  jsonResponse,
  presignR2Request,
  requirePhotographerOwnership,
} from '../_shared/r2Client.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { weddingId, objectKey, uploadId, partNumber } = await req.json();

    if (!weddingId || !objectKey || !uploadId || !partNumber) {
      return jsonResponse(
        { error: 'weddingId, objectKey, uploadId, and partNumber are required' },
        400,
      );
    }

    await requirePhotographerOwnership(req, weddingId);
    const env = getR2Env();

    const signedUrl = await presignR2Request({
      env,
      method: 'PUT',
      objectKey,
      query: {
        partNumber: String(partNumber),
        uploadId: String(uploadId),
      },
      expiresSeconds: 900,
    });

    return jsonResponse({ signedUrl });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected error';
    const status = msg.startsWith('UNAUTHORIZED') ? 401 : msg.startsWith('FORBIDDEN') ? 403 : 500;
    return jsonResponse({ error: msg }, status);
  }
});
