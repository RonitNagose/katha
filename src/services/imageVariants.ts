export interface GeneratedVariants {
  width: number;
  height: number;
  thumbBlob: Blob | null;
  displayBlob: Blob | null;
}

async function renderResizedWebp(
  source: ImageBitmap,
  maxDimension: number,
  quality: number,
): Promise<Blob | null> {
  const scale = Math.min(1, maxDimension / Math.max(source.width, source.height));
  const targetWidth = Math.max(1, Math.round(source.width * scale));
  const targetHeight = Math.max(1, Math.round(source.height * scale));

  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(targetWidth, targetHeight);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
    return canvas.convertToBlob({ type: 'image/webp', quality });
  }

  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
    return new Promise((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/webp', quality),
    );
  }

  return null;
}

/**
 * Extracts original pixel dimensions and generates lightweight WebP thumb (480px)
 * and display (1800px) derivatives on the client before R2 upload.
 */
export async function generateWebpVariants(file: File): Promise<GeneratedVariants> {
  if (typeof createImageBitmap !== 'function') {
    return { width: 1600, height: 1067, thumbBlob: null, displayBlob: null };
  }

  try {
    const bitmap = await createImageBitmap(file);
    try {
      const [thumbBlob, displayBlob] = await Promise.all([
        renderResizedWebp(bitmap, 480, 0.78),
        renderResizedWebp(bitmap, 1800, 0.86),
      ]);
      return {
        width: bitmap.width,
        height: bitmap.height,
        thumbBlob,
        displayBlob,
      };
    } finally {
      bitmap.close();
    }
  } catch {
    return { width: 1600, height: 1067, thumbBlob: null, displayBlob: null };
  }
}
