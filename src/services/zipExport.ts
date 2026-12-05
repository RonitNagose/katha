import JSZip from 'jszip';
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

export async function downloadSinglePhoto(photo: Photo): Promise<void> {
  const response = await fetch(photo.url);
  const blob = await response.blob();
  triggerBlobDownload(blob, photo.filename);
}

/**
 * Exports a single folder's selected photos as a real .zip file.
 */
export async function exportFolderSelectionsAsZip(
  coupleName: string,
  folder: Folder,
  selectedPhotos: Photo[],
): Promise<void> {
  if (selectedPhotos.length === 0) return;

  const zip = new JSZip();
  const safeCouple = coupleName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const safeFolder = folder.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const root = zip.folder(folder.name) ?? zip;

  await Promise.all(
    selectedPhotos.map(async (photo) => {
      const response = await fetch(photo.url);
      const blob = await response.blob();
      root.file(photo.filename, blob);
    }),
  );

  const manifest = [
    `KATHA — Client Photo Selection Manifest`,
    `Wedding: ${coupleName}`,
    `Folder: ${folder.name}`,
    `Selected Photos: ${selectedPhotos.length}`,
    ``,
    ...selectedPhotos.map((p, idx) => `${idx + 1}. ${p.filename}`),
  ].join('\n');
  zip.file('selection-manifest.txt', manifest);

  const content = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(content, `${safeCouple}-${safeFolder}-selections.zip`);
}

/**
 * Exports all selected photos across every folder organized into subfolders.
 */
export async function exportAllSelectionsAsZip(
  coupleName: string,
  folders: Folder[],
  selectedPhotos: Photo[],
): Promise<void> {
  if (selectedPhotos.length === 0) return;

  const zip = new JSZip();
  const safeCouple = coupleName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const folderMap = new Map(folders.map((f) => [f.id, f.name]));

  await Promise.all(
    selectedPhotos.map(async (photo) => {
      const folderName = folderMap.get(photo.folderId) ?? 'Uncategorized';
      const response = await fetch(photo.url);
      const blob = await response.blob();
      zip.file(`${folderName}/${photo.filename}`, blob);
    }),
  );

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
  zip.file('selection-summary.txt', manifest);

  const content = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(content, `${safeCouple}-all-selections.zip`);
}
