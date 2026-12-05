import { downloadZip } from 'client-zip';
import type { Folder, Photo } from '../types/gallery';

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function streamZipToDiskOrDownload(
  zipResponse: Response,
  suggestedName: string,
): Promise<void> {
  const pickerWindow = window as Window & {
    showSaveFilePicker?: (opts: {
      suggestedName: string;
      types?: Array<{ description: string; accept: Record<string, string[]> }>;
    }) => Promise<{
      createWritable: () => Promise<WritableStream<Uint8Array>>;
    }>;
  };

  if (typeof pickerWindow.showSaveFilePicker === 'function' && zipResponse.body) {
    try {
      const handle = await pickerWindow.showSaveFilePicker({
        suggestedName,
        types: [{ description: 'ZIP Archive', accept: { 'application/zip': ['.zip'] } }],
      });
      const writable = await handle.createWritable();
      await zipResponse.body.pipeTo(writable);
      return;
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return;
      // Fallback to standard download if file picker fails
    }
  }

  const blob = await zipResponse.blob();
  triggerBlobDownload(blob, suggestedName);
}

export async function downloadSinglePhoto(photo: Photo): Promise<void> {
  const response = await fetch(photo.url);
  if (!response.ok) throw new Error(`Failed to fetch ${photo.filename}`);
  const blob = await response.blob();
  triggerBlobDownload(blob, photo.filename);
}

/**
 * Streams a single folder's selected photos into a .zip archive without buffering all files in RAM.
 */
export async function exportFolderSelectionsAsZip(
  coupleName: string,
  folder: Folder,
  selectedPhotos: Photo[],
): Promise<void> {
  if (selectedPhotos.length === 0) return;

  const safeCouple = coupleName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const safeFolder = folder.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const filename = `${safeCouple}-${safeFolder}-selections.zip`;

  const manifest = [
    `KATHA — Client Photo Selection Manifest`,
    `Wedding: ${coupleName}`,
    `Folder: ${folder.name}`,
    `Selected Photos: ${selectedPhotos.length}`,
    ``,
    ...selectedPhotos.map((p, idx) => `${idx + 1}. ${p.filename}`),
  ].join('\n');

  async function* entries() {
    yield {
      name: 'selection-manifest.txt',
      lastModified: new Date(),
      input: manifest,
    };

    for (const photo of selectedPhotos) {
      const response = await fetch(photo.url);
      if (!response.ok) continue;
      yield {
        name: `${folder.name}/${photo.filename}`,
        lastModified: new Date(photo.uploadedAt),
        input: response,
      };
    }
  }

  const zipResponse = downloadZip(entries());
  await streamZipToDiskOrDownload(zipResponse, filename);
}

/**
 * Streams all selected photos across every folder organized into subfolders.
 */
export async function exportAllSelectionsAsZip(
  coupleName: string,
  folders: Folder[],
  selectedPhotos: Photo[],
): Promise<void> {
  if (selectedPhotos.length === 0) return;

  const safeCouple = coupleName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const filename = `${safeCouple}-all-selections.zip`;
  const folderMap = new Map(folders.map((f) => [f.id, f.name]));

  const summaryLines = folders.map((f) => {
    const count = selectedPhotos.filter((p) => p.folderId === f.id).length;
    return `- ${f.name}: ${count} selected`;
  });

  const manifest = [
    `KATHA — Complete Client Selection Export`,
    `Wedding: ${coupleName}`,
    `Total Selected: ${selectedPhotos.length}`,
    ``,
    `Folder Breakdown:`,
    ...summaryLines,
  ].join('\n');

  async function* entries() {
    yield {
      name: 'selection-summary.txt',
      lastModified: new Date(),
      input: manifest,
    };

    for (const photo of selectedPhotos) {
      const folderName = folderMap.get(photo.folderId) ?? 'Uncategorized';
      const response = await fetch(photo.url);
      if (!response.ok) continue;
      yield {
        name: `${folderName}/${photo.filename}`,
        lastModified: new Date(photo.uploadedAt),
        input: response,
      };
    }
  }

  const zipResponse = downloadZip(entries());
  await streamZipToDiskOrDownload(zipResponse, filename);
}
