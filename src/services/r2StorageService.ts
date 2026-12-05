import { supabase } from '../lib/supabase';
import { generateWebpVariants } from './imageVariants';
import { DEFAULT_BACKEND_CONFIG } from './supabaseArchitecture';
import {
  buildUploadFingerprint,
  deleteMultipartSession,
  getMultipartSession,
  saveMultipartSession,
  type MultipartPartRecord,
} from './uploadPersistence';

export function isR2Enabled(): boolean {
  return (
    import.meta.env.VITE_R2_ENABLED === 'true' &&
    Boolean(import.meta.env.VITE_R2_PUBLIC_URL)
  );
}

export function appendGalleryTokenToMediaUrl(
  url: string,
  accessToken: string | null,
): string {
  if (!accessToken || !url) return url;
  if (!url.startsWith('http://') && !url.startsWith('https://')) return url;
  try {
    const parsed = new URL(url);
    if (!parsed.searchParams.has('token')) {
      parsed.searchParams.set('token', accessToken);
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

function uploadBlobWithXhr(
  url: string,
  blob: Blob,
  contentType: string,
  onLoadedBytes?: (loaded: number) => void,
  signal?: AbortSignal,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    xhr.setRequestHeader('Content-Type', contentType);

    if (signal) {
      if (signal.aborted) {
        reject(new DOMException('Upload aborted', 'AbortError'));
        return;
      }
      signal.addEventListener(
        'abort',
        () => {
          xhr.abort();
          reject(new DOMException('Upload aborted', 'AbortError'));
        },
        { once: true },
      );
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onLoadedBytes) {
        onLoadedBytes(ev.loaded);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const etag = xhr.getResponseHeader('ETag') || xhr.getResponseHeader('etag') || '';
        resolve(etag);
      } else {
        reject(new Error(`R2 upload failed with HTTP ${xhr.status}`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error uploading part to Cloudflare R2'));
    xhr.send(blob);
  });
}

export interface MultipartUploadResult {
  url: string;
  thumbUrl: string;
  displayUrl: string;
  r2ObjectKey: string;
  r2ThumbKey: string;
  r2DisplayKey: string;
  width: number;
  height: number;
  sizeBytes: number;
}

export async function uploadFileMultipartToR2(params: {
  file: File;
  weddingId: string;
  folderId: string;
  onProgress: (info: {
    progress: number;
    completedParts: number;
    totalParts: number;
    speedMbps: number;
  }) => void;
  signal?: AbortSignal;
}): Promise<MultipartUploadResult> {
  const { file, weddingId, folderId, onProgress, signal } = params;
  const chunkSize = DEFAULT_BACKEND_CONFIG.multipartChunkSizeBytes;
  const totalParts = Math.max(1, Math.ceil(file.size / chunkSize));
  const fingerprint = buildUploadFingerprint(weddingId, folderId, file.name, file.size);

  const variants = await generateWebpVariants(file);

  let session = await getMultipartSession(fingerprint);
  if (!session) {
    const { data, error } = await supabase.functions.invoke('r2-create-multipart', {
      body: {
        weddingId,
        folderId,
        filename: file.name,
        contentType: file.type || 'image/jpeg',
        kind: 'photo',
      },
    });
    if (error || !data?.uploadId) {
      throw new Error(error?.message || 'Failed to initiate R2 multipart upload');
    }

    // Upload lightweight WebP thumb & display derivatives first
    await Promise.all([
      variants.thumbBlob && data.thumbUploadUrl
        ? uploadBlobWithXhr(data.thumbUploadUrl, variants.thumbBlob, 'image/webp', undefined, signal)
        : Promise.resolve(''),
      variants.displayBlob && data.displayUploadUrl
        ? uploadBlobWithXhr(data.displayUploadUrl, variants.displayBlob, 'image/webp', undefined, signal)
        : Promise.resolve(''),
    ]);

    session = {
      fingerprint,
      weddingId,
      folderId,
      filename: file.name,
      sizeBytes: file.size,
      uploadId: data.uploadId,
      objectKey: data.objectKey,
      thumbKey: data.thumbKey,
      displayKey: data.displayKey,
      publicUrl: data.publicUrl,
      thumbPublicUrl: data.thumbPublicUrl,
      displayPublicUrl: data.displayPublicUrl,
      totalParts,
      completedParts: [],
      updatedAt: new Date().toISOString(),
    };
    await saveMultipartSession(session);
  }

  const completedMap = new Map<number, MultipartPartRecord>(
    session.completedParts.map((p) => [p.partNumber, p]),
  );

  for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
    if (signal?.aborted) {
      throw new DOMException('Upload aborted', 'AbortError');
    }

    if (completedMap.has(partNumber)) {
      const completedCount = completedMap.size;
      onProgress({
        progress: Math.round((completedCount / totalParts) * 100),
        completedParts: completedCount,
        totalParts,
        speedMbps: 0,
      });
      continue;
    }

    const start = (partNumber - 1) * chunkSize;
    const end = Math.min(file.size, start + chunkSize);
    const slice = file.slice(start, end);

    const { data: signData, error: signErr } = await supabase.functions.invoke('r2-sign-part', {
      body: {
        weddingId,
        objectKey: session.objectKey,
        uploadId: session.uploadId,
        partNumber,
      },
    });

    if (signErr || !signData?.signedUrl) {
      throw new Error(signErr?.message || `Failed to sign R2 part ${partNumber}`);
    }

    const partStartedAt = performance.now();
    const etag = await uploadBlobWithXhr(
      signData.signedUrl,
      slice,
      file.type || 'application/octet-stream',
      (loadedInPart) => {
        const elapsedSec = Math.max(0.1, (performance.now() - partStartedAt) / 1000);
        const speedMbps = Math.round((loadedInPart / (1024 * 1024) / elapsedSec) * 10) / 10;
        const baseBytes = completedMap.size * chunkSize;
        const pct = Math.min(99, Math.round(((baseBytes + loadedInPart) / file.size) * 100));
        onProgress({
          progress: pct,
          completedParts: completedMap.size,
          totalParts,
          speedMbps,
        });
      },
      signal,
    );

    completedMap.set(partNumber, { partNumber, etag });
    session.completedParts = Array.from(completedMap.values());
    session.updatedAt = new Date().toISOString();
    await saveMultipartSession(session);

    onProgress({
      progress: Math.round((completedMap.size / totalParts) * 100),
      completedParts: completedMap.size,
      totalParts,
      speedMbps: 0,
    });
  }

  const { error: completeErr } = await supabase.functions.invoke('r2-complete-multipart', {
    body: {
      weddingId,
      objectKey: session.objectKey,
      uploadId: session.uploadId,
      parts: session.completedParts,
    },
  });

  if (completeErr) {
    throw new Error(completeErr.message || 'Failed to complete R2 multipart upload');
  }

  await deleteMultipartSession(fingerprint);

  return {
    url: session.publicUrl,
    thumbUrl: variants.thumbBlob ? session.thumbPublicUrl : session.publicUrl,
    displayUrl: variants.displayBlob ? session.displayPublicUrl : session.publicUrl,
    r2ObjectKey: session.objectKey,
    r2ThumbKey: session.thumbKey,
    r2DisplayKey: session.displayKey,
    width: variants.width,
    height: variants.height,
    sizeBytes: file.size,
  };
}

export async function abortR2MultipartUpload(
  weddingId: string,
  fingerprint: string,
): Promise<void> {
  const session = await getMultipartSession(fingerprint);
  if (!session) return;
  try {
    await supabase.functions.invoke('r2-abort-multipart', {
      body: {
        weddingId,
        objectKey: session.objectKey,
        uploadId: session.uploadId,
      },
    });
  } finally {
    await deleteMultipartSession(fingerprint);
  }
}

export async function uploadCoverToR2(
  weddingId: string,
  file: File,
): Promise<{ publicUrl: string; objectKey: string }> {
  const variants = await generateWebpVariants(file);
  const uploadBlob = variants.displayBlob ?? file;
  const contentType = variants.displayBlob ? 'image/webp' : file.type || 'image/jpeg';
  const targetFilename = variants.displayBlob
    ? file.name.replace(/\.[^.]+$/, '.webp')
    : file.name;

  const { data, error } = await supabase.functions.invoke('r2-create-multipart', {
    body: {
      weddingId,
      filename: targetFilename,
      contentType,
      kind: 'cover',
    },
  });

  if (error || !data?.uploadUrl) {
    throw new Error(error?.message || 'Unable to sign cover upload URL');
  }

  await uploadBlobWithXhr(data.uploadUrl, uploadBlob, contentType);
  return {
    publicUrl: data.publicUrl,
    objectKey: data.objectKey,
  };
}

export async function deleteR2Objects(
  weddingId: string,
  objectKeys: string[],
): Promise<void> {
  const filtered = objectKeys.filter((k) => Boolean(k) && k.startsWith('weddings/'));
  if (filtered.length === 0) return;

  const { error } = await supabase.functions.invoke('r2-delete-objects', {
    body: { weddingId, objectKeys: filtered },
  });
  if (error) {
    console.warn('[KATHA R2 Cleanup Warning]', error.message);
  }
}
