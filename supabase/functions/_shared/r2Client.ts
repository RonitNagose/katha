import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export interface R2Env {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

export function getR2Env(): R2Env {
  const accountId = Deno.env.get('R2_ACCOUNT_ID') ?? '';
  const accessKeyId = Deno.env.get('R2_ACCESS_KEY_ID') ?? '';
  const secretAccessKey = Deno.env.get('R2_SECRET_ACCESS_KEY') ?? '';
  const bucketName = Deno.env.get('R2_BUCKET_NAME') ?? 'katha-wedding-masters';
  const publicUrl = (Deno.env.get('R2_PUBLIC_URL') ?? '').replace(/\/+$/, '');

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      'Missing R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, or R2_SECRET_ACCESS_KEY secrets.',
    );
  }

  return { accountId, accessKeyId, secretAccessKey, bucketName, publicUrl };
}

export async function requirePhotographerOwnership(
  req: Request,
  weddingId?: string,
): Promise<{ userId: string }> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const authHeader = req.headers.get('Authorization') ?? '';

  if (!authHeader) {
    throw new Error('UNAUTHORIZED: Missing Authorization header');
  }

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: userData, error: userErr } = await client.auth.getUser();
  if (userErr || !userData.user) {
    throw new Error('UNAUTHORIZED: Invalid user session');
  }

  if (weddingId) {
    const { data: wedding, error: wErr } = await client
      .from('weddings')
      .select('id, photographer_id')
      .eq('id', weddingId)
      .maybeSingle();

    if (wErr || !wedding || wedding.photographer_id !== userData.user.id) {
      throw new Error('FORBIDDEN: You do not own this wedding project');
    }
  }

  return { userId: userData.user.id };
}

const encoder = new TextEncoder();

async function sha256Hex(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === 'string' ? encoder.encode(data) : data;
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hmacSha256(key: ArrayBuffer | Uint8Array, msg: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(msg));
}

async function getSigningKey(
  secretAccessKey: string,
  dateStamp: string,
  region = 'auto',
  service = 's3',
): Promise<ArrayBuffer> {
  const kDate = await hmacSha256(encoder.encode(`AWS4${secretAccessKey}`), dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  return hmacSha256(kService, 'aws4_request');
}

function encodeR2Path(objectKey: string): string {
  return objectKey
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function formatAmzDate(now = new Date()): { amzDate: string; dateStamp: string } {
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

export async function presignR2Request(params: {
  env: R2Env;
  method: 'PUT' | 'GET';
  objectKey: string;
  query?: Record<string, string>;
  expiresSeconds?: number;
}): Promise<string> {
  const { env, method, objectKey, query = {}, expiresSeconds = 900 } = params;
  const host = `${env.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${env.bucketName}/${encodeR2Path(objectKey)}`;
  const { amzDate, dateStamp } = formatAmzDate();
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;

  const allQuery: Record<string, string> = {
    ...query,
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${env.accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expiresSeconds),
    'X-Amz-SignedHeaders': 'host',
  };

  const canonicalQuery = Object.keys(allQuery)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(allQuery[k])}`)
    .join('&');

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    `host:${host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = await getSigningKey(env.secretAccessKey, dateStamp);
  const sigBuf = await hmacSha256(signingKey, stringToSign);
  const signature = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

export async function signedR2Fetch(params: {
  env: R2Env;
  method: 'POST' | 'DELETE';
  objectKey: string;
  query?: Record<string, string>;
  body?: string;
  contentType?: string;
}): Promise<Response> {
  const { env, method, objectKey, query = {}, body = '', contentType } = params;
  const host = `${env.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = objectKey
    ? `/${env.bucketName}/${encodeR2Path(objectKey)}`
    : `/${env.bucketName}`;
  const { amzDate, dateStamp } = formatAmzDate();
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const payloadHash = await sha256Hex(body);

  const canonicalQuery = Object.keys(query)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`)
    .join('&');

  const headersToSign: Record<string, string> = {
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) headersToSign['content-type'] = contentType;

  const sortedHeaderKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedHeaderKeys
    .map((k) => `${k}:${headersToSign[k]}\n`)
    .join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = await getSigningKey(env.secretAccessKey, dateStamp);
  const sigBuf = await hmacSha256(signingKey, stringToSign);
  const signature = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const authorization = `AWS4-HMAC-SHA256 Credential=${env.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const url = `https://${host}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ''}`;
  return fetch(url, {
    method,
    headers: {
      ...headersToSign,
      Authorization: authorization,
    },
    body: body || undefined,
  });
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
