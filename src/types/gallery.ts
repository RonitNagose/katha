import type {
  GalleryStatus,
  SelectionMode,
  SubmissionStatus,
} from './database';

export type { GalleryStatus, SelectionMode, SubmissionStatus };

export interface SelectionSettings {
  mode: SelectionMode;
  overallLimit: number;
  /** Map of folderId -> maximum selections allowed in that folder */
  folderLimits: Record<string, number>;
  /** Whether client can edit selections after submitting */
  allowEditingAfterSubmit: boolean;
}

export interface Wedding {
  id: string;
  photographerId?: string;
  slug: string;
  coupleName: string;
  clientEmail?: string;
  clientPhone?: string;
  weddingDate: string; // ISO YYYY-MM-DD
  location?: string;
  description?: string;
  coverImage: string;
  status: GalleryStatus;
  isPublicShowcase?: boolean;
  passwordProtected: boolean;
  /** Never populated from DB reads; only passed transiently when setting a new password */
  galleryPassword?: string;
  expiryDate?: string; // ISO YYYY-MM-DD
  selectionSettings: SelectionSettings;
  submissionStatus: SubmissionStatus;
  submittedAt?: string; // ISO timestamp
  lastUpdatedAt: string; // ISO timestamp
  createdAt: string; // ISO timestamp
}

export interface Folder {
  id: string;
  weddingId: string;
  name: string;
  order: number;
  coverImage: string;
  selectionLimit?: number | null;
  createdAt: string;
}

export interface Photo {
  id: string;
  weddingId: string;
  folderId: string;
  filename: string;
  url: string;
  /** Lightweight WebP thumbnail for grids */
  thumbUrl?: string;
  /** Optimized WebP display derivative for lightbox */
  displayUrl?: string;
  /** File size in bytes */
  sizeBytes: number;
  width: number;
  height: number;
  uploadedAt: string; // ISO timestamp
  /** Derived from photo_selections table (virtual collection, no file duplication) */
  selected: boolean;
  selectedAt?: string;
  /** R2 object keys for master & WebP derivatives */
  r2ObjectKey?: string;
  r2ThumbKey?: string;
  r2DisplayKey?: string;
}

export interface PhotoSelection {
  id: string;
  weddingId: string;
  folderId: string;
  photoId: string;
  selectedAt: string;
}

export interface GalleryAccessSession {
  id: string;
  weddingId: string;
  expiresAt: string;
  createdAt: string;
}

export type UploadStatus =
  | 'queued'
  | 'uploading'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface UploadQueueItem {
  id: string;
  weddingId: string;
  folderId: string;
  filename: string;
  sizeBytes: number;
  /** Simulated or actual multipart progress 0..100 */
  progress: number;
  totalParts: number;
  completedParts: number;
  speedMbps: number;
  status: UploadStatus;
  errorMessage?: string;
  previewUrl: string;
  /** Metadata-only URL persisted to Supabase photos table (never blob:/data: bytes) */
  metadataUrl: string;
  width: number;
  height: number;
  /** Optional deterministic simulation flag for testing retry UX */
  simulateFailure?: boolean;
}

export interface PhotographerProfile {
  id: string;
  studioName: string;
  photographerName: string;
  email: string;
  planName: string;
  storageQuotaBytes: number;
}

export interface DerivedFolderStats {
  folder: Folder;
  photoCount: number;
  selectedCount: number;
  storageBytes: number;
}

export interface DerivedWeddingStats {
  totalPhotos: number;
  totalSelected: number;
  storageBytes: number;
  folderStats: DerivedFolderStats[];
}
