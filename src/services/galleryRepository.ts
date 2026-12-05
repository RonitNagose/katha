import { supabase, validateSupabaseEnv } from '../lib/supabase';
import type { Database } from '../types/database';
import type {
  DerivedFolderStats,
  Folder,
  GalleryStatus,
  Photo,
  PhotographerProfile,
  SelectionMode,
  SelectionSettings,
  SubmissionStatus,
  Wedding,
} from '../types/gallery';
import { slugifyCoupleName } from '../utils/formatters';

export interface WeddingSummaryRecord {
  wedding: Wedding;
  totalPhotos: number;
  totalSelected: number;
  storageBytes: number;
  albumCount: number;
}

export interface ShowcaseGalleryRecord {
  id: string;
  slug: string;
  coupleName: string;
  weddingDate: string;
  location?: string;
  coverImage: string;
  passwordProtected: boolean;
  selectionMode: SelectionMode;
  overallLimit: number;
  submissionStatus: SubmissionStatus;
  photoCount: number;
}

export interface CreateWeddingInput {
  coupleName: string;
  clientEmail?: string;
  clientPhone?: string;
  weddingDate: string;
  location?: string;
  description?: string;
  coverImage: string;
  galleryPassword?: string;
  expiryDate?: string;
}

export interface CustomerGalleryResponse {
  state: 'not_found' | 'expired' | 'locked' | 'unlocked';
  coupleName?: string;
  coverImage?: string;
  slug?: string;
  expiryDate?: string;
  photographer?: {
    studioName: string;
    photographerName: string;
    email: string;
  };
  wedding?: Wedding;
  totalPhotos?: number;
  totalSelected?: number;
  folderStats?: DerivedFolderStats[];
}

export interface VerifyAccessResponse {
  ok: boolean;
  code?: 'NOT_FOUND' | 'UNAVAILABLE' | 'EXPIRED' | 'INVALID_PASSWORD' | 'TOO_MANY_ATTEMPTS';
  accessToken?: string | null;
  gallery?: CustomerGalleryResponse;
  coupleName?: string;
  expiryDate?: string;
}

export interface SelectionMutationResult {
  allowed: boolean;
  alreadySelected?: boolean;
  selected?: boolean;
  selectedAt?: string | null;
  totalSelected?: number;
  folderSelected?: number;
  submissionStatus?: SubmissionStatus;
  reason?: string;
}

export interface IGalleryRepository {
  // Photographer profile
  getPhotographerProfile(userId: string, fallbackEmail?: string): Promise<PhotographerProfile>;
  updatePhotographerProfile(
    userId: string,
    patch: Partial<Pick<PhotographerProfile, 'studioName' | 'photographerName' | 'email'>>,
  ): Promise<PhotographerProfile>;

  // Photographer dashboard queries (lazy — no bulk photo download at boot)
  listPhotographerWeddingSummaries(): Promise<WeddingSummaryRecord[]>;
  listPhotographerFolderSummaries(weddingId: string): Promise<DerivedFolderStats[]>;
  listFolderPhotos(folderId: string, limit?: number, offset?: number): Promise<Photo[]>;
  listWeddingSelectedPhotos(weddingId: string): Promise<Photo[]>;

  // Wedding CRUD
  createWedding(photographerId: string, input: CreateWeddingInput): Promise<Wedding>;
  updateWedding(weddingId: string, patch: Partial<Wedding>): Promise<Wedding>;
  setWeddingPassword(
    weddingId: string,
    passwordProtected: boolean,
    plainPassword?: string,
  ): Promise<void>;
  updateSelectionSettings(weddingId: string, settings: SelectionSettings): Promise<void>;
  deleteWedding(weddingId: string): Promise<void>;
  reopenClientSelections(weddingId: string): Promise<void>;

  // Folder CRUD
  createFolder(weddingId: string, name: string, coverImage?: string): Promise<Folder>;
  renameFolder(folderId: string, name: string): Promise<void>;
  deleteFolder(folderId: string): Promise<void>;
  updateFolderCover(folderId: string, coverImage: string): Promise<void>;
  reorderFolders(weddingId: string, orderedFolderIds: string[]): Promise<void>;

  // Photo metadata CRUD
  addPhotosMetadata(
    weddingId: string,
    folderId: string,
    items: Array<{
      filename: string;
      url: string;
      thumbUrl?: string;
      displayUrl?: string;
      sizeBytes: number;
      width: number;
      height: number;
      r2ObjectKey?: string;
      r2ThumbKey?: string;
      r2DisplayKey?: string;
    }>,
  ): Promise<Photo[]>;
  deletePhotos(photoIds: string[]): Promise<void>;

  // Public & Customer Gallery RPCs (server-verified)
  listPublicShowcaseGalleries(): Promise<ShowcaseGalleryRecord[]>;
  getCustomerGallery(slug: string, accessToken: string | null): Promise<CustomerGalleryResponse>;
  verifyGalleryAccess(slug: string, password: string | null): Promise<VerifyAccessResponse>;
  getCustomerFolderPhotos(
    weddingId: string,
    folderId: string,
    accessToken: string | null,
    limit?: number,
    offset?: number,
  ): Promise<Photo[]>;
  getCustomerSelectedPhotos(
    weddingId: string,
    accessToken: string | null,
  ): Promise<Photo[]>;
  setCustomerPhotoSelection(
    weddingId: string,
    photoId: string,
    selected: boolean,
    selectOnly: boolean,
    accessToken: string | null,
  ): Promise<SelectionMutationResult>;
  submitCustomerSelections(
    weddingId: string,
    accessToken: string | null,
  ): Promise<{ ok: boolean; submittedAt?: string; totalSelected?: number; reason?: string }>;
}

const TOKEN_STORAGE_PREFIX = 'katha_gallery_token:';

export function getStoredGalleryToken(slug: string): string | null {
  try {
    return window.sessionStorage.getItem(`${TOKEN_STORAGE_PREFIX}${slug}`);
  } catch {
    return null;
  }
}

export function setStoredGalleryToken(slug: string, token: string | null): void {
  try {
    if (!token) {
      window.sessionStorage.removeItem(`${TOKEN_STORAGE_PREFIX}${slug}`);
    } else {
      window.sessionStorage.setItem(`${TOKEN_STORAGE_PREFIX}${slug}`, token);
    }
  } catch {
    // Ignore storage errors
  }
}

function mapRpcWedding(
  raw: Record<string, unknown>,
  folderStats?: DerivedFolderStats[],
): Wedding {
  const folderLimits: Record<string, number> = {};
  (folderStats ?? []).forEach((fs) => {
    if (typeof fs.folder.selectionLimit === 'number') {
      folderLimits[fs.folder.id] = fs.folder.selectionLimit;
    }
  });

  return {
    id: String(raw.id),
    photographerId: raw.photographerId ? String(raw.photographerId) : undefined,
    slug: String(raw.slug),
    coupleName: String(raw.coupleName),
    clientEmail: raw.clientEmail ? String(raw.clientEmail) : undefined,
    clientPhone: raw.clientPhone ? String(raw.clientPhone) : undefined,
    weddingDate: String(raw.weddingDate),
    location: raw.location ? String(raw.location) : undefined,
    description: raw.description ? String(raw.description) : undefined,
    coverImage: String(raw.coverImage),
    status: raw.status as GalleryStatus,
    isPublicShowcase: Boolean(raw.isPublicShowcase),
    passwordProtected: Boolean(raw.passwordProtected),
    expiryDate: raw.expiryDate ? String(raw.expiryDate) : undefined,
    selectionSettings: {
      mode: (raw.selectionMode as SelectionMode) ?? 'overall',
      overallLimit: Number(raw.overallLimit ?? 100),
      folderLimits,
      allowEditingAfterSubmit: Boolean(raw.allowEditingAfterSubmit),
    },
    submissionStatus: (raw.submissionStatus as SubmissionStatus) ?? 'not_started',
    submittedAt: raw.submittedAt ? String(raw.submittedAt) : undefined,
    lastUpdatedAt: String(raw.lastUpdatedAt ?? raw.createdAt ?? new Date().toISOString()),
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
  };
}

function mapWeddingRow(
  row: {
    id: string;
    photographer_id: string;
    slug: string;
    couple_name: string;
    client_email: string | null;
    client_phone: string | null;
    wedding_date: string;
    location: string | null;
    description: string | null;
    cover_image: string;
    status: GalleryStatus;
    is_public_showcase: boolean;
    password_protected: boolean;
    expiry_date: string | null;
    selection_mode: SelectionMode;
    overall_limit: number;
    allow_editing_after_submit: boolean;
    submission_status: SubmissionStatus;
    submitted_at: string | null;
    last_updated_at: string;
    created_at: string;
  },
  folderLimits: Record<string, number> = {},
): Wedding {
  return {
    id: row.id,
    photographerId: row.photographer_id,
    slug: row.slug,
    coupleName: row.couple_name,
    clientEmail: row.client_email ?? undefined,
    clientPhone: row.client_phone ?? undefined,
    weddingDate: row.wedding_date,
    location: row.location ?? undefined,
    description: row.description ?? undefined,
    coverImage: row.cover_image,
    status: row.status,
    isPublicShowcase: row.is_public_showcase,
    passwordProtected: row.password_protected,
    expiryDate: row.expiry_date ?? undefined,
    selectionSettings: {
      mode: row.selection_mode,
      overallLimit: row.overall_limit,
      folderLimits,
      allowEditingAfterSubmit: row.allow_editing_after_submit,
    },
    submissionStatus: row.submission_status,
    submittedAt: row.submitted_at ?? undefined,
    lastUpdatedAt: row.last_updated_at,
    createdAt: row.created_at,
  };
}

function assertEnvValid() {
  const check = validateSupabaseEnv();
  if (!check.valid) {
    throw new Error(check.errors.join(' '));
  }
}

const WEDDING_PUBLIC_COLUMNS =
  'id, photographer_id, slug, couple_name, client_email, client_phone, wedding_date, location, description, cover_image, status, is_public_showcase, password_protected, expiry_date, selection_mode, overall_limit, allow_editing_after_submit, submission_status, submitted_at, last_updated_at, created_at';

export const supabaseGalleryRepository: IGalleryRepository = {
  async getPhotographerProfile(userId, fallbackEmail) {
    assertEnvValid();
    const { data, error } = await supabase
      .from('photographers')
      .select('id, studio_name, photographer_name, email, plan_name, storage_quota_bytes')
      .eq('id', userId)
      .maybeSingle();

    if (error) throw new Error(error.message);

    if (!data) {
      const insertPayload = {
        id: userId,
        studio_name: 'KATHA Atelier',
        photographer_name: fallbackEmail ? fallbackEmail.split('@')[0] : 'Photographer',
        email: fallbackEmail || `${userId}@studio.local`,
      };
      const { data: created, error: insertError } = await supabase
        .from('photographers')
        .upsert(insertPayload, { onConflict: 'id' })
        .select('id, studio_name, photographer_name, email, plan_name, storage_quota_bytes')
        .single();

      if (insertError) throw new Error(insertError.message);
      return {
        id: created.id,
        studioName: created.studio_name,
        photographerName: created.photographer_name,
        email: created.email,
        planName: created.plan_name,
        storageQuotaBytes: Number(created.storage_quota_bytes),
      };
    }

    return {
      id: data.id,
      studioName: data.studio_name,
      photographerName: data.photographer_name,
      email: data.email,
      planName: data.plan_name,
      storageQuotaBytes: Number(data.storage_quota_bytes),
    };
  },

  async updatePhotographerProfile(userId, patch) {
    assertEnvValid();
    const updatePayload: Database['public']['Tables']['photographers']['Update'] = {};
    if (patch.studioName !== undefined) updatePayload.studio_name = patch.studioName;
    if (patch.photographerName !== undefined) {
      updatePayload.photographer_name = patch.photographerName;
    }
    if (patch.email !== undefined) updatePayload.email = patch.email;

    const { data, error } = await supabase
      .from('photographers')
      .update(updatePayload)
      .eq('id', userId)
      .select('id, studio_name, photographer_name, email, plan_name, storage_quota_bytes')
      .single();

    if (error) throw new Error(error.message);
    return {
      id: data.id,
      studioName: data.studio_name,
      photographerName: data.photographer_name,
      email: data.email,
      planName: data.plan_name,
      storageQuotaBytes: Number(data.storage_quota_bytes),
    };
  },

  async listPhotographerWeddingSummaries() {
    assertEnvValid();
    const { data, error } = await supabase.rpc('get_photographer_wedding_summaries');
    if (error) throw new Error(error.message);

    const rows = Array.isArray(data) ? data : [];
    return rows.map((entry: Record<string, unknown>) => ({
      wedding: mapRpcWedding(entry.wedding as Record<string, unknown>),
      totalPhotos: Number(entry.totalPhotos ?? 0),
      totalSelected: Number(entry.totalSelected ?? 0),
      storageBytes: Number(entry.storageBytes ?? 0),
      albumCount: Number(entry.albumCount ?? 0),
    }));
  },

  async listPhotographerFolderSummaries(weddingId) {
    assertEnvValid();
    const { data, error } = await supabase.rpc('get_photographer_folder_summaries', {
      p_wedding_id: weddingId,
    });
    if (error) throw new Error(error.message);

    const rows = Array.isArray(data) ? data : [];
    return rows.map((entry: Record<string, unknown>) => {
      const f = entry.folder as Record<string, unknown>;
      return {
        folder: {
          id: String(f.id),
          weddingId: String(f.weddingId),
          name: String(f.name),
          order: Number(f.order ?? 0),
          coverImage: String(f.coverImage),
          selectionLimit:
            f.selectionLimit === null || f.selectionLimit === undefined
              ? null
              : Number(f.selectionLimit),
          createdAt: String(f.createdAt),
        },
        photoCount: Number(entry.photoCount ?? 0),
        selectedCount: Number(entry.selectedCount ?? 0),
        storageBytes: Number(entry.storageBytes ?? 0),
      };
    });
  },

  async listFolderPhotos(folderId, limit = 120, offset = 0) {
    assertEnvValid();
    const { data: photoRows, error } = await supabase
      .from('photos')
      .select('id, wedding_id, folder_id, filename, url, thumb_url, display_url, r2_object_key, r2_thumb_key, r2_display_key, size_bytes, width, height, uploaded_at')
      .eq('folder_id', folderId)
      .order('uploaded_at', { ascending: false })
      .order('id', { ascending: true })
      .range(offset, offset + limit - 1);

    if (error) throw new Error(error.message);
    if (!photoRows || photoRows.length === 0) return [];

    const photoIds = photoRows.map((p) => p.id);
    const { data: selectionRows, error: selErr } = await supabase
      .from('photo_selections')
      .select('photo_id, selected_at')
      .eq('folder_id', folderId)
      .in('photo_id', photoIds);

    if (selErr) throw new Error(selErr.message);

    const selectionMap = new Map(
      (selectionRows ?? []).map((s) => [s.photo_id, s.selected_at]),
    );

    return photoRows.map((p) => ({
      id: p.id,
      weddingId: p.wedding_id,
      folderId: p.folder_id,
      filename: p.filename,
      url: p.url,
      thumbUrl: p.thumb_url ?? undefined,
      displayUrl: p.display_url ?? undefined,
      r2ObjectKey: p.r2_object_key ?? undefined,
      r2ThumbKey: p.r2_thumb_key ?? undefined,
      r2DisplayKey: p.r2_display_key ?? undefined,
      sizeBytes: Number(p.size_bytes),
      width: p.width,
      height: p.height,
      uploadedAt: p.uploaded_at,
      selected: selectionMap.has(p.id),
      selectedAt: selectionMap.get(p.id),
    }));
  },

  async listWeddingSelectedPhotos(weddingId) {
    assertEnvValid();
    const { data: selectionRows, error: selErr } = await supabase
      .from('photo_selections')
      .select('photo_id, selected_at')
      .eq('wedding_id', weddingId)
      .order('selected_at', { ascending: true });

    if (selErr) throw new Error(selErr.message);
    if (!selectionRows || selectionRows.length === 0) return [];

    const ids = selectionRows.map((s) => s.photo_id);
    const { data: photoRows, error: photoErr } = await supabase
      .from('photos')
      .select('id, wedding_id, folder_id, filename, url, thumb_url, display_url, r2_object_key, r2_thumb_key, r2_display_key, size_bytes, width, height, uploaded_at')
      .in('id', ids);

    if (photoErr) throw new Error(photoErr.message);

    const selectedAtMap = new Map(selectionRows.map((s) => [s.photo_id, s.selected_at]));
    return (photoRows ?? []).map((p) => ({
      id: p.id,
      weddingId: p.wedding_id,
      folderId: p.folder_id,
      filename: p.filename,
      url: p.url,
      thumbUrl: p.thumb_url ?? undefined,
      displayUrl: p.display_url ?? undefined,
      r2ObjectKey: p.r2_object_key ?? undefined,
      r2ThumbKey: p.r2_thumb_key ?? undefined,
      r2DisplayKey: p.r2_display_key ?? undefined,
      sizeBytes: Number(p.size_bytes),
      width: p.width,
      height: p.height,
      uploadedAt: p.uploaded_at,
      selected: true,
      selectedAt: selectedAtMap.get(p.id),
    }));
  },

  async createWedding(photographerId, input) {
    assertEnvValid();
    const baseSlug = slugifyCoupleName(input.coupleName) || `wedding-${Date.now()}`;
    const uniqueSuffix = Math.random().toString(36).slice(2, 6);
    const slug = `${baseSlug}-${uniqueSuffix}`;

    const { data: createdRow, error } = await supabase
      .from('weddings')
      .insert({
        photographer_id: photographerId,
        slug,
        couple_name: input.coupleName.trim(),
        client_email: input.clientEmail?.trim() || null,
        client_phone: input.clientPhone?.trim() || null,
        wedding_date: input.weddingDate,
        location: input.location?.trim() || null,
        description: input.description?.trim() || null,
        cover_image: input.coverImage,
        status: 'active',
        password_protected: false,
        expiry_date: input.expiryDate || null,
        selection_mode: 'overall',
        overall_limit: 100,
        allow_editing_after_submit: false,
        submission_status: 'not_started',
      })
      .select(WEDDING_PUBLIC_COLUMNS)
      .single();

    if (error) throw new Error(error.message);

    if (input.galleryPassword?.trim()) {
      const { error: pwErr } = await supabase.rpc('set_wedding_gallery_password', {
        p_wedding_id: createdRow.id,
        p_password_protected: true,
        p_plain_password: input.galleryPassword.trim(),
      });
      if (pwErr) throw new Error(pwErr.message);
      createdRow.password_protected = true;
    }

    const defaultFolders = [
      { name: 'Haldi', cover: '/images/haldi-2.jpg', limit: 50 },
      { name: 'Mehendi', cover: '/images/mehendi-1.jpg', limit: 50 },
      { name: 'Wedding', cover: '/images/wedding-1.jpg', limit: 150 },
      { name: 'Reception', cover: '/images/couple-after.jpg', limit: 50 },
    ];

    const { data: folderRows, error: folderErr } = await supabase
      .from('folders')
      .insert(
        defaultFolders.map((item, idx) => ({
          wedding_id: createdRow.id,
          name: item.name,
          sort_order: idx,
          cover_image: item.cover,
          selection_limit: item.limit,
        })),
      )
      .select('id, selection_limit');

    if (folderErr) throw new Error(folderErr.message);

    const folderLimits: Record<string, number> = {};
    (folderRows ?? []).forEach((f) => {
      if (typeof f.selection_limit === 'number') {
        folderLimits[f.id] = f.selection_limit;
      }
    });

    return mapWeddingRow(createdRow, folderLimits);
  },

  async updateWedding(weddingId, patch) {
    assertEnvValid();
    const updatePayload: Database['public']['Tables']['weddings']['Update'] = {
      last_updated_at: new Date().toISOString(),
    };
    if (patch.coupleName !== undefined) updatePayload.couple_name = patch.coupleName;
    if (patch.clientEmail !== undefined) updatePayload.client_email = patch.clientEmail || null;
    if (patch.clientPhone !== undefined) updatePayload.client_phone = patch.clientPhone || null;
    if (patch.weddingDate !== undefined) updatePayload.wedding_date = patch.weddingDate;
    if (patch.location !== undefined) updatePayload.location = patch.location || null;
    if (patch.description !== undefined) updatePayload.description = patch.description || null;
    if (patch.coverImage !== undefined) updatePayload.cover_image = patch.coverImage;
    if (patch.status !== undefined) updatePayload.status = patch.status;
    if (patch.isPublicShowcase !== undefined) {
      updatePayload.is_public_showcase = patch.isPublicShowcase;
    }
    if ('expiryDate' in patch) updatePayload.expiry_date = patch.expiryDate || null;

    const { data, error } = await supabase
      .from('weddings')
      .update(updatePayload)
      .eq('id', weddingId)
      .select(WEDDING_PUBLIC_COLUMNS)
      .single();

    if (error) throw new Error(error.message);
    return mapWeddingRow(data);
  },

  async setWeddingPassword(weddingId, passwordProtected, plainPassword) {
    assertEnvValid();
    const { error } = await supabase.rpc('set_wedding_gallery_password', {
      p_wedding_id: weddingId,
      p_password_protected: passwordProtected,
      p_plain_password: plainPassword?.trim() || null,
    });
    if (error) throw new Error(error.message);
  },

  async updateSelectionSettings(weddingId, settings) {
    assertEnvValid();
    const { error: wErr } = await supabase
      .from('weddings')
      .update({
        selection_mode: settings.mode,
        overall_limit: settings.overallLimit,
        allow_editing_after_submit: settings.allowEditingAfterSubmit,
        last_updated_at: new Date().toISOString(),
      })
      .eq('id', weddingId);

    if (wErr) throw new Error(wErr.message);

    const updates = Object.entries(settings.folderLimits).map(([folderId, limit]) =>
      supabase
        .from('folders')
        .update({ selection_limit: limit })
        .eq('id', folderId)
        .eq('wedding_id', weddingId),
    );

    const results = await Promise.all(updates);
    const failed = results.find((r) => r.error);
    if (failed?.error) throw new Error(failed.error.message);
  },

  async deleteWedding(weddingId) {
    assertEnvValid();
    const { error } = await supabase.from('weddings').delete().eq('id', weddingId);
    if (error) throw new Error(error.message);
  },

  async reopenClientSelections(weddingId) {
    assertEnvValid();
    const { error } = await supabase
      .from('weddings')
      .update({
        submission_status: 'in_progress',
        last_updated_at: new Date().toISOString(),
      })
      .eq('id', weddingId);
    if (error) throw new Error(error.message);
  },

  async createFolder(weddingId, name, coverImage) {
    assertEnvValid();
    const { data: existing, error: listErr } = await supabase
      .from('folders')
      .select('sort_order')
      .eq('wedding_id', weddingId)
      .order('sort_order', { ascending: false })
      .limit(1);

    if (listErr) throw new Error(listErr.message);
    const nextOrder = (existing?.[0]?.sort_order ?? -1) + 1;

    const { data, error } = await supabase
      .from('folders')
      .insert({
        wedding_id: weddingId,
        name: name.trim(),
        sort_order: nextOrder,
        cover_image: coverImage || '/images/wedding-2.jpg',
        selection_limit: 50,
      })
      .select('id, wedding_id, name, sort_order, cover_image, selection_limit, created_at')
      .single();

    if (error) throw new Error(error.message);
    return {
      id: data.id,
      weddingId: data.wedding_id,
      name: data.name,
      order: data.sort_order,
      coverImage: data.cover_image,
      selectionLimit: data.selection_limit,
      createdAt: data.created_at,
    };
  },

  async renameFolder(folderId, name) {
    assertEnvValid();
    const { error } = await supabase
      .from('folders')
      .update({ name: name.trim() })
      .eq('id', folderId);
    if (error) throw new Error(error.message);
  },

  async deleteFolder(folderId) {
    assertEnvValid();
    const { error } = await supabase.from('folders').delete().eq('id', folderId);
    if (error) throw new Error(error.message);
  },

  async updateFolderCover(folderId, coverImage) {
    assertEnvValid();
    const { error } = await supabase
      .from('folders')
      .update({ cover_image: coverImage })
      .eq('id', folderId);
    if (error) throw new Error(error.message);
  },

  async reorderFolders(weddingId, orderedFolderIds) {
    assertEnvValid();
    const { error } = await supabase.rpc('reorder_wedding_folders', {
      p_wedding_id: weddingId,
      p_folder_ids: orderedFolderIds,
    });
    if (error) throw new Error(error.message);
  },

  async addPhotosMetadata(weddingId, folderId, items) {
    assertEnvValid();
    const rows = items.map((item) => ({
      wedding_id: weddingId,
      folder_id: folderId,
      filename: item.filename,
      url: item.url,
      thumb_url: item.thumbUrl ?? null,
      display_url: item.displayUrl ?? null,
      r2_object_key: item.r2ObjectKey ?? `${weddingId}/${folderId}/${item.filename}`,
      r2_thumb_key: item.r2ThumbKey ?? null,
      r2_display_key: item.r2DisplayKey ?? null,
      size_bytes: item.sizeBytes,
      width: item.width,
      height: item.height,
    }));

    const { data, error } = await supabase
      .from('photos')
      .insert(rows)
      .select('id, wedding_id, folder_id, filename, url, thumb_url, display_url, r2_object_key, r2_thumb_key, r2_display_key, size_bytes, width, height, uploaded_at');

    if (error) throw new Error(error.message);

    await supabase
      .from('weddings')
      .update({ last_updated_at: new Date().toISOString() })
      .eq('id', weddingId);

    return (data ?? []).map((p) => ({
      id: p.id,
      weddingId: p.wedding_id,
      folderId: p.folder_id,
      filename: p.filename,
      url: p.url,
      thumbUrl: p.thumb_url ?? undefined,
      displayUrl: p.display_url ?? undefined,
      r2ObjectKey: p.r2_object_key ?? undefined,
      r2ThumbKey: p.r2_thumb_key ?? undefined,
      r2DisplayKey: p.r2_display_key ?? undefined,
      sizeBytes: Number(p.size_bytes),
      width: p.width,
      height: p.height,
      uploadedAt: p.uploaded_at,
      selected: false,
    }));
  },

  async deletePhotos(photoIds) {
    assertEnvValid();
    if (photoIds.length === 0) return;
    const { error } = await supabase.from('photos').delete().in('id', photoIds);
    if (error) throw new Error(error.message);
  },

  async listPublicShowcaseGalleries() {
    assertEnvValid();
    const { data, error } = await supabase.rpc('get_public_showcase_galleries');
    if (error) throw new Error(error.message);
    return (Array.isArray(data) ? data : []) as ShowcaseGalleryRecord[];
  },

  async getCustomerGallery(slug, accessToken) {
    assertEnvValid();
    const { data, error } = await supabase.rpc('get_customer_gallery', {
      p_slug: slug,
      p_access_token: accessToken,
    });
    if (error) throw new Error(error.message);
    const payload = data as Record<string, unknown>;
    if (payload.state !== 'unlocked') {
      return payload as unknown as CustomerGalleryResponse;
    }

    const folderStats = ((payload.folderStats as Array<Record<string, unknown>>) ?? []).map(
      (entry) => {
        const f = entry.folder as Record<string, unknown>;
        return {
          folder: {
            id: String(f.id),
            weddingId: String(f.weddingId),
            name: String(f.name),
            order: Number(f.order ?? 0),
            coverImage: String(f.coverImage),
            selectionLimit:
              f.selectionLimit === null || f.selectionLimit === undefined
                ? null
                : Number(f.selectionLimit),
            createdAt: String(f.createdAt),
          },
          photoCount: Number(entry.photoCount ?? 0),
          selectedCount: Number(entry.selectedCount ?? 0),
          storageBytes: Number(entry.storageBytes ?? 0),
        } satisfies DerivedFolderStats;
      },
    );

    return {
      state: 'unlocked',
      photographer: payload.photographer as CustomerGalleryResponse['photographer'],
      wedding: mapRpcWedding(payload.wedding as Record<string, unknown>, folderStats),
      totalPhotos: Number(payload.totalPhotos ?? 0),
      totalSelected: Number(payload.totalSelected ?? 0),
      folderStats,
    };
  },

  async verifyGalleryAccess(slug, password) {
    assertEnvValid();
    const { data, error } = await supabase.rpc('verify_gallery_access', {
      p_slug: slug,
      p_password: password,
    });
    if (error) throw new Error(error.message);
    const res = data as Record<string, unknown>;
    if (!res.ok) {
      return res as unknown as VerifyAccessResponse;
    }

    const rawGallery = res.gallery as Record<string, unknown>;
    const folderStats = ((rawGallery.folderStats as Array<Record<string, unknown>>) ?? []).map(
      (entry) => {
        const f = entry.folder as Record<string, unknown>;
        return {
          folder: {
            id: String(f.id),
            weddingId: String(f.weddingId),
            name: String(f.name),
            order: Number(f.order ?? 0),
            coverImage: String(f.coverImage),
            selectionLimit:
              f.selectionLimit === null || f.selectionLimit === undefined
                ? null
                : Number(f.selectionLimit),
            createdAt: String(f.createdAt),
          },
          photoCount: Number(entry.photoCount ?? 0),
          selectedCount: Number(entry.selectedCount ?? 0),
          storageBytes: Number(entry.storageBytes ?? 0),
        } satisfies DerivedFolderStats;
      },
    );

    return {
      ok: true,
      accessToken: res.accessToken ? String(res.accessToken) : null,
      gallery: {
        state: 'unlocked',
        photographer: rawGallery.photographer as CustomerGalleryResponse['photographer'],
        wedding: mapRpcWedding(rawGallery.wedding as Record<string, unknown>, folderStats),
        totalPhotos: Number(rawGallery.totalPhotos ?? 0),
        totalSelected: Number(rawGallery.totalSelected ?? 0),
        folderStats,
      },
    };
  },

  async getCustomerFolderPhotos(weddingId, folderId, accessToken, limit = 120, offset = 0) {
    assertEnvValid();
    const { data, error } = await supabase.rpc('get_customer_folder_photos', {
      p_wedding_id: weddingId,
      p_folder_id: folderId,
      p_access_token: accessToken,
      p_limit: limit,
      p_offset: offset,
    });
    if (error) throw new Error(error.message);
    return (Array.isArray(data) ? data : []) as Photo[];
  },

  async getCustomerSelectedPhotos(weddingId, accessToken) {
    assertEnvValid();
    const { data, error } = await supabase.rpc('get_customer_selected_photos', {
      p_wedding_id: weddingId,
      p_access_token: accessToken,
    });
    if (error) throw new Error(error.message);
    return (Array.isArray(data) ? data : []) as Photo[];
  },

  async setCustomerPhotoSelection(weddingId, photoId, selected, selectOnly, accessToken) {
    assertEnvValid();
    const { data, error } = await supabase.rpc('client_set_photo_selection', {
      p_wedding_id: weddingId,
      p_photo_id: photoId,
      p_selected: selected,
      p_select_only: selectOnly,
      p_access_token: accessToken,
    });
    if (error) throw new Error(error.message);
    return data as SelectionMutationResult;
  },

  async submitCustomerSelections(weddingId, accessToken) {
    assertEnvValid();
    const { data, error } = await supabase.rpc('client_submit_selections', {
      p_wedding_id: weddingId,
      p_access_token: accessToken,
    });
    if (error) throw new Error(error.message);
    return data as {
      ok: boolean;
      submittedAt?: string;
      totalSelected?: number;
      reason?: string;
    };
  },
};
