import {
  corsHeaders,
  getR2Env,
  jsonResponse,
  presignR2Request,
  requirePhotographerOwnership,
  signedR2Fetch,
} from '../_shared/r2Client.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { weddingId, folderId, filename, contentType = 'image/jpeg', kind = 'photo' } = body;

    if (!weddingId || !filename) {
      return jsonResponse({ error: 'weddingId and filename are required' }, 400);
    }

    const { userId } = await requirePhotographerOwnership(req, weddingId);
    const env = getR2Env();
    const safeFilename = String(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
    const photoUuid = crypto.randomUUID();

    if (kind === 'cover') {
      const coverKey = `weddings/${userId}/${weddingId}/covers/${photoUuid}-${safeFilename}`;
      const uploadUrl = await presignR2Request({
        env,
        method: 'PUT',
        objectKey: coverKey,
        expiresSeconds: 900,
      });
      return jsonResponse({
        objectKey: coverKey,
        uploadUrl,
        publicUrl: env.publicUrl ? `${env.publicUrl}/${coverKey}` : coverKey,
      });
    }

    if (!folderId) {
      return jsonResponse({ error: 'folderId is required for photo uploads' }, 400);
    }

    const basePrefix = `weddings/${userId}/${weddingId}/${folderId}/${photoUuid}`;
    const objectKey = `${basePrefix}/${safeFilename}`;
    const thumbKey = `${basePrefix}/thumb.webp`;
    const displayKey = `${basePrefix}/display.webp`;

    const initRes = await signedR2Fetch({
      env,
      method: 'POST',
      objectKey,
      query: { uploads: '' },
      contentType,
    });

    if (!initRes.ok) {
      const text = await initRes.text();
      return jsonResponse({ error: `R2 CreateMultipartUpload failed: ${text}` }, 502);
    }

    const xml = await initRes.text();
    const match = xml.match(/<UploadId>([^<]+)<\/UploadId>/);
    const uploadId = match?.[1];
    if (!uploadId) {
      return jsonResponse({ error: 'UploadId missing in R2 response' }, 502);
    }

    const [thumbUploadUrl, displayUploadUrl] = await Promise.all([
      presignR2Request({ env, method: 'PUT', objectKey: thumbKey, expiresSeconds: 900 }),
      presignR2Request({ env, method: 'PUT', objectKey: displayKey, expiresSeconds: 900 }),
    ]);

    return jsonResponse({
      uploadId,
      objectKey,
      thumbKey,
      displayKey,
      thumbUploadUrl,
      displayUploadUrl,
      publicUrl: env.publicUrl ? `${env.publicUrl}/${objectKey}` : objectKey,
      thumbPublicUrl: env.publicUrl ? `${env.publicUrl}/${thumbKey}` : thumbKey,
      displayPublicUrl: env.publicUrl ? `${env.publicUrl}/${displayKey}` : displayKey,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected error';
    const status = msg.startsWith('UNAUTHORIZED') ? 401 : msg.startsWith('FORBIDDEN') ? 403 : 500;
    return jsonResponse({ error: msg }, status);
  }
});
