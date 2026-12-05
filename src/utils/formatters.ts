import type { Folder, Photo, SelectionSettings, Wedding } from '../types/gallery';

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const k = 1024;
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), units.length - 1);
  const value = bytes / Math.pow(k, i);
  return `${value >= 100 || i <= 1 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate.includes('T') ? isoDate : `${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatRelativeTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '—';
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function slugifyCoupleName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getSelectionLimitSummary(
  settings: SelectionSettings,
  folders: Folder[],
): string {
  if (settings.mode === 'unlimited') return 'Unlimited selections';
  if (settings.mode === 'overall') return `Overall limit: ${settings.overallLimit} photos`;
  if (settings.mode === 'folder') {
    const sum = folders.reduce((acc, f) => acc + (settings.folderLimits[f.id] ?? 0), 0);
    return `Folder-wise limits (up to ${sum} total)`;
  }
  return `Overall: ${settings.overallLimit} · Folder caps active`;
}

export function isGalleryExpired(wedding: Wedding): boolean {
  if (wedding.status === 'expired') return true;
  if (!wedding.expiryDate) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${wedding.expiryDate}T23:59:59`);
  return exp.getTime() < today.getTime();
}

export function canClientEditSelections(wedding: Wedding): boolean {
  if (wedding.submissionStatus !== 'submitted') return true;
  return wedding.selectionSettings.allowEditingAfterSubmit;
}

export interface SelectionCheckResult {
  allowed: boolean;
  reason?: string;
}

export function checkCanSelectPhoto(
  wedding: Wedding,
  folders: Folder[],
  weddingPhotos: Photo[],
  targetPhoto: Photo,
): SelectionCheckResult {
  if (!canClientEditSelections(wedding)) {
    return {
      allowed: false,
      reason: 'Your selections have been submitted and locked by the photographer.',
    };
  }

  if (targetPhoto.selected) {
    return { allowed: true };
  }

  const { mode, overallLimit, folderLimits } = wedding.selectionSettings;
  if (mode === 'unlimited') {
    return { allowed: true };
  }

  const totalSelected = weddingPhotos.filter((p) => p.selected).length;
  const folderSelected = weddingPhotos.filter(
    (p) => p.folderId === targetPhoto.folderId && p.selected,
  ).length;
  const folderName =
    folders.find((f) => f.id === targetPhoto.folderId)?.name ?? 'this folder';
  const folderLimit = folderLimits[targetPhoto.folderId];

  if ((mode === 'overall' || mode === 'both') && totalSelected >= overallLimit) {
    return {
      allowed: false,
      reason: `Overall selection limit reached (${totalSelected} / ${overallLimit} photos). Unselect an existing photo to choose another.`,
    };
  }

  if (
    (mode === 'folder' || mode === 'both') &&
    typeof folderLimit === 'number' &&
    folderSelected >= folderLimit
  ) {
    return {
      allowed: false,
      reason: `${folderName} limit reached (${folderSelected} / ${folderLimit} photos). Unselect a photo in ${folderName} to select this one.`,
    };
  }

  return { allowed: true };
}
