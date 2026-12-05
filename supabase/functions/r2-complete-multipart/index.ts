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
    const { weddingId, objectKey, uploadId, parts } = await req.json();

    if (!weddingId || !objectKey || !uploadId || !Array.isArray(parts) || parts.length === 0) {
      return jsonResponse(
        { error: 'weddingId, objectKey, uploadId, and parts[] are required' },
        400,
      );
    }

    await requirePhotographerOwnership(req, weddingId);
    const env = getR2Env();

    const sortedParts = [...parts].sort((a, b) => a.partNumber - b.partNumber);
    const xmlBody = [
      '<CompleteMultipartUpload>',
      ...sortedParts.map(
        (p: { partNumber: number; etag: string }) =>
          `<Part><PartNumber>${p.partNumber}</PartNumber><ETag>${p.etag}</ETag></Part>`,
      ),
      '</CompleteMultipartUpload>',
    ].join('');

    const res = await signedR2Fetch({
      env,
      method: 'POST',
      objectKey,
      query: { uploadId: String(uploadId) },
      body: xmlBody,
      contentType: 'application/xml',
    });

    if (!res.ok) {
      const text = await res.text();
      return jsonResponse({ error: `R2 CompleteMultipartUpload failed: ${text}` }, 502);
    }

    return jsonResponse({ ok: true, objectKey });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected error';
    const status = msg.startsWith('UNAUTHORIZED') ? 401 : msg.startsWith('FORBIDDEN') ? 403 : 500;
    return jsonResponse({ error: msg }, status);
  }
});
