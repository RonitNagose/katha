export interface Env {
  MEDIA_BUCKET: R2Bucket;
  ALLOWED_ORIGIN: string;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
}

function withCors(headers: Headers, origin: string) {
  headers.set('Access-Control-Allow-Origin', origin || '*');
  headers.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Authorization, x-gallery-token, Content-Type');
  headers.set('Vary', 'Origin');
}

async function verifyWeddingMediaAccess(
  env: Env,
  weddingId: string,
  galleryToken: string | null,
  authHeader: string | null,
): Promise<boolean> {
  // 1. If photographer JWT is present, verify ownership via Supabase PostgREST
  if (authHeader) {
    const res = await fetch(
      `${env.SUPABASE_URL}/rest/v1/weddings?id=eq.${encodeURIComponent(weddingId)}&select=id`,
      {
        headers: {
          apikey: env.SUPABASE_ANON_KEY,
          Authorization: authHeader,
        },
      },
    );
    if (res.ok) {
      const rows = (await res.json()) as Array<{ id: string }>;
      if (rows.length > 0) return true;
    }
  }

  // 2. Otherwise verify client gallery access (passwordless active OR valid token)
  const rpcRes = await fetch(
    `${env.SUPABASE_URL}/rest/v1/rpc/get_customer_selected_photos`,
    {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_wedding_id: weddingId,
        p_access_token: galleryToken,
      }),
    },
  );

  // _assert_customer_gallery_access succeeds with 200 when active, non-expired, and unlocked
  return rpcRes.ok;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      const headers = new Headers();
      withCors(headers, env.ALLOWED_ORIGIN);
      return new Response(null, { status: 204, headers });
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    const url = new URL(request.url);
    const objectKey = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
    if (!objectKey) {
      return new Response('Not Found', { status: 404 });
    }

    // Object keys follow: weddings/{photographerId}/{weddingId}/...
    const parts = objectKey.split('/');
    if (parts[0] === 'weddings' && parts.length >= 4) {
      const weddingId = parts[2];
      const isCover = parts[3] === 'covers';

      if (!isCover) {
        const galleryToken =
          url.searchParams.get('token') ?? request.headers.get('x-gallery-token');
        const authHeader = request.headers.get('Authorization');

        const allowed = await verifyWeddingMediaAccess(
          env,
          weddingId,
          galleryToken,
          authHeader,
        );
        if (!allowed) {
          const headers = new Headers();
          withCors(headers, env.ALLOWED_ORIGIN);
          return new Response('Forbidden', { status: 403, headers });
        }
      }
    }

    const object = await env.MEDIA_BUCKET.get(objectKey);
    if (!object) {
      const headers = new Headers();
      withCors(headers, env.ALLOWED_ORIGIN);
      return new Response('Object Not Found', { status: 404, headers });
    }

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set(
      'Cache-Control',
      objectKey.endsWith('.webp')
        ? 'private, max-age=86400'
        : 'private, max-age=3600',
    );
    withCors(headers, env.ALLOWED_ORIGIN);

    return new Response(request.method === 'HEAD' ? null : object.body, {
      status: 200,
      headers,
    });
  },
};
