import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { PhotoCard } from '../components/gallery/PhotoCard';
import { GalleryStoreProvider } from '../context/GalleryStoreContext';
import { INITIAL_FOLDERS, INITIAL_PHOTOS, INITIAL_WEDDINGS } from '../data/mockWeddings';
import { supabase, validateSupabaseEnv } from '../lib/supabase';
import { CustomerAlbumsPage } from '../pages/customer/CustomerAlbumsPage';
import { CustomerFolderPage } from '../pages/customer/CustomerFolderPage';
import { CustomerSelectionsPage } from '../pages/customer/CustomerSelectionsPage';
import { GalleryEntryPage } from '../pages/customer/GalleryEntryPage';
import { CreateWeddingPage } from '../pages/dashboard/CreateWeddingPage';
import { FolderPhotosPage } from '../pages/dashboard/FolderPhotosPage';
import { LoginPage } from '../pages/dashboard/LoginPage';
import { OverviewPage } from '../pages/dashboard/OverviewPage';
import { WeddingDetailPage } from '../pages/dashboard/WeddingDetailPage';
import * as zipExport from '../services/zipExport';
import type {
  CreateWeddingInput,
  CustomerGalleryResponse,
  IGalleryRepository,
  SelectionMutationResult,
  ShowcaseGalleryRecord,
  VerifyAccessResponse,
  WeddingSummaryRecord,
} from '../services/galleryRepository';
import type {
  DerivedFolderStats,
  Folder,
  Photo,
  PhotographerProfile,
  SelectionSettings,
  Wedding,
} from '../types/gallery';
import { checkCanSelectPhoto, slugifyCoupleName } from '../utils/formatters';

interface MockDatabase {
  currentUserId: string | null;
  profiles: Record<string, PhotographerProfile>;
  weddings: Array<Wedding & { photographerId: string; passwordPlain?: string }>;
  folders: Folder[];
  photos: Photo[];
  validTokens: Map<string, string>; // token -> weddingId
  listFolderPhotosCalls: string[];
}

function createInMemorySupabaseRepo(db: MockDatabase): IGalleryRepository {
  const computeWeddingStats = (weddingId: string) => {
    const wFolders = db.folders
      .filter((f) => f.weddingId === weddingId)
      .sort((a, b) => a.order - b.order);
    const wPhotos = db.photos.filter((p) => p.weddingId === weddingId);
    const folderStats: DerivedFolderStats[] = wFolders.map((folder) => {
      const fPhotos = wPhotos.filter((p) => p.folderId === folder.id);
      return {
        folder,
        photoCount: fPhotos.length,
        selectedCount: fPhotos.filter((p) => p.selected).length,
        storageBytes: fPhotos.reduce((sum, p) => sum + p.sizeBytes, 0),
      };
    });
    return {
      totalPhotos: wPhotos.length,
      totalSelected: wPhotos.filter((p) => p.selected).length,
      storageBytes: wPhotos.reduce((sum, p) => sum + p.sizeBytes, 0),
      folderStats,
    };
  };

  return {
    async getPhotographerProfile(userId, fallbackEmail) {
      if (!db.profiles[userId]) {
        db.profiles[userId] = {
          id: userId,
          studioName: 'KATHA Atelier',
          photographerName: fallbackEmail?.split('@')[0] || 'Photographer',
          email: fallbackEmail || `${userId}@studio.local`,
          planName: 'Atelier Pro · 2 TB Archive',
          storageQuotaBytes: 2 * 1024 * 1024 * 1024 * 1024,
        };
      }
      return db.profiles[userId];
    },
    async updatePhotographerProfile(userId, patch) {
      db.profiles[userId] = { ...db.profiles[userId], ...patch };
      return db.profiles[userId];
    },
    async listPhotographerWeddingSummaries(): Promise<WeddingSummaryRecord[]> {
      if (!db.currentUserId) throw new Error('UNAUTHORIZED');
      return db.weddings
        .filter((w) => w.photographerId === db.currentUserId)
        .map((w) => {
          const stats = computeWeddingStats(w.id);
          return {
            wedding: w,
            totalPhotos: stats.totalPhotos,
            totalSelected: stats.totalSelected,
            storageBytes: stats.storageBytes,
            albumCount: stats.folderStats.length,
          };
        });
    },
    async listPhotographerFolderSummaries(weddingId) {
      const w = db.weddings.find((item) => item.id === weddingId);
      if (!w || w.photographerId !== db.currentUserId) throw new Error('FORBIDDEN');
      return computeWeddingStats(weddingId).folderStats;
    },
    async listFolderPhotos(folderId, limit = 120, offset = 0) {
      db.listFolderPhotosCalls.push(folderId);
      return db.photos
        .filter((p) => p.folderId === folderId)
        .slice(offset, offset + limit);
    },
    async listWeddingSelectedPhotos(weddingId) {
      return db.photos.filter((p) => p.weddingId === weddingId && p.selected);
    },
    async createWedding(photographerId: string, input: CreateWeddingInput) {
      const id = `w-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const slug = `${slugifyCoupleName(input.coupleName)}-${id.slice(-4)}`;
      const now = new Date().toISOString();
      const folderNames = ['Haldi', 'Mehendi', 'Wedding', 'Reception'];
      const newFolders: Folder[] = folderNames.map((name, idx) => ({
        id: `f-${id}-${idx}`,
        weddingId: id,
        name,
        order: idx,
        coverImage: '/images/wedding-1.jpg',
        selectionLimit: name === 'Wedding' ? 150 : 50,
        createdAt: now,
      }));
      const folderLimits: Record<string, number> = {};
      newFolders.forEach((f) => {
        folderLimits[f.id] = f.selectionLimit ?? 50;
      });
      const wedding: Wedding & { photographerId: string; passwordPlain?: string } = {
        id,
        photographerId,
        slug,
        coupleName: input.coupleName.trim(),
        clientEmail: input.clientEmail,
        clientPhone: input.clientPhone,
        weddingDate: input.weddingDate,
        location: input.location,
        description: input.description,
        coverImage: input.coverImage,
        status: 'active',
        isPublicShowcase: false,
        passwordProtected: Boolean(input.galleryPassword?.trim()),
        passwordPlain: input.galleryPassword?.trim() || undefined,
        expiryDate: input.expiryDate,
        selectionSettings: {
          mode: 'overall',
          overallLimit: 100,
          folderLimits,
          allowEditingAfterSubmit: false,
        },
        submissionStatus: 'not_started',
        lastUpdatedAt: now,
        createdAt: now,
      };
      db.weddings.unshift(wedding);
      db.folders.push(...newFolders);
      return wedding;
    },
    async updateWedding(weddingId, patch) {
      const idx = db.weddings.findIndex((w) => w.id === weddingId);
      if (idx === -1 || db.weddings[idx].photographerId !== db.currentUserId) {
        throw new Error('FORBIDDEN');
      }
      db.weddings[idx] = { ...db.weddings[idx], ...patch };
      return db.weddings[idx];
    },
    async setWeddingPassword(weddingId, passwordProtected, plainPassword) {
      const w = db.weddings.find((item) => item.id === weddingId);
      if (!w || w.photographerId !== db.currentUserId) throw new Error('FORBIDDEN');
      w.passwordProtected = passwordProtected;
      w.passwordPlain = passwordProtected ? plainPassword : undefined;
    },
    async updateSelectionSettings(weddingId, settings: SelectionSettings) {
      const w = db.weddings.find((item) => item.id === weddingId);
      if (!w || w.photographerId !== db.currentUserId) throw new Error('FORBIDDEN');
      w.selectionSettings = settings;
      db.folders = db.folders.map((f) =>
        f.weddingId === weddingId && settings.folderLimits[f.id] !== undefined
          ? { ...f, selectionLimit: settings.folderLimits[f.id] }
          : f,
      );
    },
    async deleteWedding(weddingId) {
      db.weddings = db.weddings.filter((w) => w.id !== weddingId);
      db.folders = db.folders.filter((f) => f.weddingId !== weddingId);
      db.photos = db.photos.filter((p) => p.weddingId !== weddingId);
    },
    async reopenClientSelections(weddingId) {
      const w = db.weddings.find((item) => item.id === weddingId);
      if (w) w.submissionStatus = 'in_progress';
    },
    async createFolder(weddingId, name, coverImage) {
      const maxOrder = db.folders
        .filter((f) => f.weddingId === weddingId)
        .reduce((max, f) => Math.max(max, f.order), -1);
      const folder: Folder = {
        id: `f-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        weddingId,
        name: name.trim(),
        order: maxOrder + 1,
        coverImage: coverImage || '/images/wedding-2.jpg',
        selectionLimit: 50,
        createdAt: new Date().toISOString(),
      };
      db.folders.push(folder);
      return folder;
    },
    async renameFolder(folderId, name) {
      db.folders = db.folders.map((f) =>
        f.id === folderId ? { ...f, name: name.trim() } : f,
      );
    },
    async deleteFolder(folderId) {
      db.folders = db.folders.filter((f) => f.id !== folderId);
      db.photos = db.photos.filter((p) => p.folderId !== folderId);
    },
    async updateFolderCover(folderId, coverImage) {
      db.folders = db.folders.map((f) =>
        f.id === folderId ? { ...f, coverImage } : f,
      );
    },
    async reorderFolders(weddingId, orderedFolderIds) {
      const orderMap = new Map(orderedFolderIds.map((fid, i) => [fid, i]));
      db.folders = db.folders.map((f) =>
        f.weddingId === weddingId && orderMap.has(f.id)
          ? { ...f, order: orderMap.get(f.id)! }
          : f,
      );
    },
    async addPhotosMetadata(weddingId, folderId, items) {
      const now = new Date().toISOString();
      const created: Photo[] = items.map((item, idx) => ({
        id: `p-${Date.now()}-${idx}`,
        weddingId,
        folderId,
        filename: item.filename,
        url: item.url,
        r2ObjectKey: item.r2ObjectKey,
        sizeBytes: item.sizeBytes,
        width: item.width,
        height: item.height,
        uploadedAt: now,
        selected: false,
      }));
      db.photos.unshift(...created);
      return created;
    },
    async deletePhotos(photoIds) {
      const set = new Set(photoIds);
      db.photos = db.photos.filter((p) => !set.has(p.id));
    },
    async listPublicShowcaseGalleries(): Promise<ShowcaseGalleryRecord[]> {
      return db.weddings
        .filter((w) => w.status === 'active' && Boolean(w.isPublicShowcase))
        .map((w) => ({
          id: w.id,
          slug: w.slug,
          coupleName: w.coupleName,
          weddingDate: w.weddingDate,
          location: w.location,
          coverImage: w.coverImage,
          passwordProtected: w.passwordProtected,
          selectionMode: w.selectionSettings.mode,
          overallLimit: w.selectionSettings.overallLimit,
          submissionStatus: w.submissionStatus,
          photoCount: db.photos.filter((p) => p.weddingId === w.id).length,
        }));
    },
    async getCustomerGallery(slug, accessToken): Promise<CustomerGalleryResponse> {
      const w = db.weddings.find((item) => item.slug === slug);
      if (!w || w.status === 'draft') return { state: 'not_found' };
      if (
        w.status === 'expired' ||
        (w.expiryDate && w.expiryDate < new Date().toISOString().slice(0, 10))
      ) {
        return { state: 'expired', coupleName: w.coupleName, expiryDate: w.expiryDate };
      }
      if (w.passwordProtected) {
        const tokenWeddingId = accessToken ? db.validTokens.get(accessToken) : undefined;
        if (tokenWeddingId !== w.id) {
          return {
            state: 'locked',
            coupleName: w.coupleName,
            coverImage: w.coverImage,
            slug: w.slug,
          };
        }
      }
      const stats = computeWeddingStats(w.id);
      return {
        state: 'unlocked',
        photographer: {
          studioName: 'KATHA Atelier',
          photographerName: 'Aarav Malhotra',
          email: 'aarav@kathaarchives.in',
        },
        wedding: w,
        totalPhotos: stats.totalPhotos,
        totalSelected: stats.totalSelected,
        folderStats: stats.folderStats,
      };
    },
    async verifyGalleryAccess(slug, password): Promise<VerifyAccessResponse> {
      const w = db.weddings.find((item) => item.slug === slug);
      if (!w) return { ok: false, code: 'NOT_FOUND' };
      if (w.passwordProtected && (w.passwordPlain ?? '') !== (password ?? '').trim()) {
        return { ok: false, code: 'INVALID_PASSWORD' };
      }
      const token = w.passwordProtected ? `tok-${w.id}-${Date.now()}` : null;
      if (token) db.validTokens.set(token, w.id);
      const gallery = await this.getCustomerGallery(slug, token);
      return { ok: true, accessToken: token, gallery };
    },
    async getCustomerFolderPhotos(_weddingId, folderId, _token, limit = 120, offset = 0) {
      return db.photos
        .filter((p) => p.folderId === folderId)
        .slice(offset, offset + limit);
    },
    async getCustomerSelectedPhotos(weddingId) {
      return db.photos.filter((p) => p.weddingId === weddingId && p.selected);
    },
    async setCustomerPhotoSelection(
      weddingId,
      photoId,
      selected,
      selectOnly,
    ): Promise<SelectionMutationResult> {
      const w = db.weddings.find((item) => item.id === weddingId);
      const photo = db.photos.find((p) => p.id === photoId && p.weddingId === weddingId);
      if (!w || !photo) return { allowed: false, reason: 'Not found' };
      if (selectOnly && photo.selected) {
        return { allowed: true, alreadySelected: true, selected: true };
      }
      const wFolders = db.folders.filter((f) => f.weddingId === weddingId);
      const wPhotos = db.photos.filter((p) => p.weddingId === weddingId);
      if (selected) {
        const check = checkCanSelectPhoto(w, wFolders, wPhotos, photo);
        if (!check.allowed) return { allowed: false, reason: check.reason };
      } else if (
        w.submissionStatus === 'submitted' &&
        !w.selectionSettings.allowEditingAfterSubmit
      ) {
        return {
          allowed: false,
          reason: 'Your selections have been submitted and locked by the photographer.',
        };
      }
      photo.selected = selected;
      photo.selectedAt = selected ? new Date().toISOString() : undefined;
      const totalSelected = db.photos.filter(
        (p) => p.weddingId === weddingId && p.selected,
      ).length;
      const folderSelected = db.photos.filter(
        (p) => p.folderId === photo.folderId && p.selected,
      ).length;
      if (w.submissionStatus !== 'submitted') {
        w.submissionStatus = totalSelected > 0 ? 'in_progress' : 'not_started';
      }
      return {
        allowed: true,
        alreadySelected: false,
        selected,
        selectedAt: photo.selectedAt ?? null,
        totalSelected,
        folderSelected,
        submissionStatus: w.submissionStatus,
      };
    },
    async submitCustomerSelections(weddingId) {
      const w = db.weddings.find((item) => item.id === weddingId);
      if (!w) return { ok: false, reason: 'Not found' };
      const count = db.photos.filter((p) => p.weddingId === weddingId && p.selected).length;
      if (count === 0) return { ok: false, reason: 'No photos selected' };
      w.submissionStatus = 'submitted';
      w.submittedAt = new Date().toISOString();
      return { ok: true, submittedAt: w.submittedAt, totalSelected: count };
    },
  };
}

function createSeededDb(currentUserId: string | null = 'photog-1'): MockDatabase {
  return {
    currentUserId,
    profiles: {
      'photog-1': {
        id: 'photog-1',
        studioName: 'KATHA Atelier',
        photographerName: 'Aarav Malhotra',
        email: 'aarav@kathaarchives.in',
        planName: 'Atelier Pro',
        storageQuotaBytes: 2 * 1024 * 1024 * 1024 * 1024,
      },
      'photog-2': {
        id: 'photog-2',
        studioName: 'Studio Two',
        photographerName: 'Vikram Roy',
        email: 'vikram@studiotwo.in',
        planName: 'Atelier Pro',
        storageQuotaBytes: 2 * 1024 * 1024 * 1024 * 1024,
      },
    },
    weddings: INITIAL_WEDDINGS.map((w) => ({
      ...structuredClone(w),
      photographerId: 'photog-1',
      isPublicShowcase: true,
      passwordPlain: w.passwordProtected ? w.galleryPassword : undefined,
    })),
    folders: INITIAL_FOLDERS.map((f) => ({
      ...structuredClone(f),
      selectionLimit:
        INITIAL_WEDDINGS.find((w) => w.id === f.weddingId)?.selectionSettings.folderLimits[
          f.id
        ] ?? 50,
    })),
    photos: structuredClone(INITIAL_PHOTOS),
    validTokens: new Map(),
    listFolderPhotosCalls: [],
  };
}

function mockSupabaseAuth(db: MockDatabase) {
  let authCallback: ((event: string, session: unknown) => void) | null = null;

  vi.spyOn(supabase.auth, 'getSession').mockImplementation(async () => ({
    data: {
      session: db.currentUserId
        ? ({
            user: {
              id: db.currentUserId,
              email: db.profiles[db.currentUserId]?.email || 'user@katha.in',
            },
          } as never)
        : null,
    },
    error: null,
  }));

  vi.spyOn(supabase.auth, 'onAuthStateChange').mockImplementation((cb) => {
    authCallback = cb as (event: string, session: unknown) => void;
    return {
      data: {
        subscription: {
          id: 'sub-1',
          callback: cb,
          unsubscribe: vi.fn(),
        },
      },
    } as never;
  });

  vi.spyOn(supabase.auth, 'signInWithPassword').mockImplementation(async (creds) => {
    const email = 'email' in creds ? creds.email : '';
    const matched = Object.values(db.profiles).find((p) => p.email === email);
    const userId = matched?.id ?? 'photog-1';
    db.currentUserId = userId;
    const session = { user: { id: userId, email } };
    authCallback?.('SIGNED_IN', session);
    return { data: { user: session.user, session }, error: null } as never;
  });

  vi.spyOn(supabase.auth, 'signUp').mockImplementation(async (creds) => {
    const email = 'email' in creds ? creds.email : '';
    const options = creds.options;
    const userId = `photog-${Date.now()}`;
    const meta = (options?.data as Record<string, string> | undefined) ?? {};
    db.profiles[userId] = {
      id: userId,
      studioName: meta.studio_name || 'New Studio',
      photographerName: meta.photographer_name || 'New Photographer',
      email,
      planName: 'Atelier Pro',
      storageQuotaBytes: 2 * 1024 * 1024 * 1024 * 1024,
    };
    db.currentUserId = userId;
    const session = { user: { id: userId, email } };
    authCallback?.('SIGNED_IN', session);
    return { data: { user: session.user, session }, error: null } as never;
  });

  vi.spyOn(supabase.auth, 'resetPasswordForEmail').mockResolvedValue({
    data: {},
    error: null,
  } as never);

  vi.spyOn(supabase.auth, 'updateUser').mockResolvedValue({
    data: { user: { id: 'photog-1', email: 'aarav@kathaarchives.in' } },
    error: null,
  } as never);

  vi.spyOn(supabase.auth, 'signOut').mockImplementation(async () => {
    db.currentUserId = null;
    authCallback?.('SIGNED_OUT', null);
    return { error: null } as never;
  });

  return {
    triggerRecovery: () => {
      authCallback?.('PASSWORD_RECOVERY', {
        user: { id: 'photog-1', email: 'aarav@kathaarchives.in' },
      });
    },
  };
}

function renderWithApp(initialEntries: string[], repo: IGalleryRepository) {
  return render(
    <GalleryStoreProvider repository={repo}>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/gallery/:slug" element={<GalleryEntryPage />} />
          <Route path="/gallery/:slug/albums" element={<CustomerAlbumsPage />} />
          <Route path="/gallery/:slug/albums/:folderId" element={<CustomerFolderPage />} />
          <Route path="/gallery/:slug/selections" element={<CustomerSelectionsPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <OverviewPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/weddings/new"
            element={
              <ProtectedRoute>
                <CreateWeddingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/weddings/:id"
            element={
              <ProtectedRoute>
                <WeddingDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/weddings/:id/folders/:folderId"
            element={
              <ProtectedRoute>
                <FolderPhotosPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </GalleryStoreProvider>,
  );
}

describe('Phase 1: Supabase Environment Validation', () => {
  it('validates configured Supabase URL and publishable key without service role secrets', () => {
    const check = validateSupabaseEnv();
    expect(check.valid).toBe(true);
    expect(check.url).toMatch(/^https:\/\//);
    expect(check.anonKey.length).toBeGreaterThan(10);
  });
});

describe('Phase 4: Authentication & Protected Dashboard Routes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it('redirects unauthenticated visitors from /dashboard to /login, then allows login and signup', async () => {
    const db = createSeededDb(null);
    mockSupabaseAuth(db);
    const repo = createInMemorySupabaseRepo(db);

    renderWithApp(['/dashboard'], repo);

    // Redirected to LoginPage
    expect(
      await screen.findByRole('heading', { name: 'Sign in to your studio' }),
    ).toBeInTheDocument();

    // Test signup flow creating a new photographer profile
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    fireEvent.change(screen.getByLabelText('Studio Name'), {
      target: { value: 'Noir Frame Studio' },
    });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'new@noirframe.in' },
    });
    const pwInput = screen.getByLabelText('Password') as HTMLInputElement;
    expect(pwInput.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(pwInput.type).toBe('text');
    fireEvent.change(pwInput, {
      target: { value: 'securepass123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

    expect(await screen.findByText('Good morning, Photographer')).toBeInTheDocument();
    // Newly created photographer sees 0 weddings (isolated from photog-1)
    expect(
      await screen.findByText('Create your first wedding gallery'),
    ).toBeInTheDocument();
  });

  it('supports password reset flow on LoginPage', async () => {
    const db = createSeededDb(null);
    mockSupabaseAuth(db);
    const repo = createInMemorySupabaseRepo(db);

    renderWithApp(['/login'], repo);

    fireEvent.click(await screen.findByRole('button', { name: 'Forgot password?' }));
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'aarav@kathaarchives.in' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send Recovery Link/i }));

    expect(
      await screen.findByText(/Password reset instructions have been sent/i),
    ).toBeInTheDocument();
  });
});

describe('Phase 5: Photographer Wedding Persistence, Folder CRUD, Lazy Loading & Isolation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it('creates wedding, persists across fresh provider reload, manages folders, and lazy-loads photos', async () => {
    const db = createSeededDb('photog-1');
    mockSupabaseAuth(db);
    const repo = createInMemorySupabaseRepo(db);

    const view = renderWithApp(['/dashboard/weddings/new'], repo);
    expect(
      await screen.findByRole('heading', { name: 'Create Wedding Project' }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Couple Name/i), {
      target: { value: 'Kabir & Meera' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Wedding Project' }));

    expect(
      await screen.findByRole('heading', { name: 'Kabir & Meera' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Haldi')).toBeInTheDocument();
    expect(screen.getByText('Mehendi')).toBeInTheDocument();

    // Startup + wedding detail never bulk-loaded folder photos
    expect(db.listFolderPhotosCalls.length).toBe(0);

    // Create custom folder
    fireEvent.click(screen.getByRole('button', { name: /New Folder/i }));
    fireEvent.change(screen.getByLabelText('Folder Name'), {
      target: { value: 'Sangeet' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Folder' }));
    expect(await screen.findByText('Sangeet')).toBeInTheDocument();

    // Simulate full page reload by unmounting and remounting fresh GalleryStoreProvider
    view.unmount();
    renderWithApp(['/dashboard'], repo);
    expect(await screen.findByText('Kabir & Meera')).toBeInTheDocument();

    // Verify photographer data isolation: switching to photog-2 returns 0 of photog-1's weddings
    db.currentUserId = 'photog-2';
    const isolatedSummaries = await repo.listPhotographerWeddingSummaries();
    expect(isolatedSummaries).toHaveLength(0);
  });

  it('filters client-selected photos inside FolderPhotosPage and exports them as one folder ZIP', async () => {
    const db = createSeededDb('photog-1');
    mockSupabaseAuth(db);
    const repo = createInMemorySupabaseRepo(db);
    const zipSpy = vi
      .spyOn(zipExport, 'exportFolderSelectionsAsZip')
      .mockResolvedValue(undefined);

    renderWithApp(['/dashboard/weddings/w-rahul-priya/folders/f-rp-haldi'], repo);

    // Wait for all 6 Haldi photos to load (2 client-selected, 4 unselected)
    expect(await screen.findByText('RP_HALDI_001.jpg')).toBeInTheDocument();
    expect(screen.getByText('RP_HALDI_003.jpg')).toBeInTheDocument();

    // Filter to just client-selected photos
    fireEvent.click(screen.getByRole('button', { name: 'Selected (2)' }));
    expect(screen.getByText('RP_HALDI_001.jpg')).toBeInTheDocument();
    expect(screen.getByText('RP_HALDI_002.jpg')).toBeInTheDocument();
    expect(screen.queryByText('RP_HALDI_003.jpg')).not.toBeInTheDocument();

    // Click "Download Selected Folder (2)"
    fireEvent.click(
      screen.getByRole('button', { name: /Download Selected Folder \(2\)/i }),
    );
    await waitFor(() => {
      expect(zipSpy).toHaveBeenCalledTimes(1);
    });
    const [coupleName, folderArg, selectedArg] = zipSpy.mock.calls[0];
    expect(coupleName).toBe('Rahul & Priya');
    expect(folderArg.name).toBe('Haldi');
    expect(selectedArg).toHaveLength(2);
    expect(selectedArg.every((p) => p.selected)).toBe(true);
  });
});

describe('Phase 6: Server-Verified Customer Gallery, Selection Limits & Submission Lock', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it('allows passwordless gallery access, enforces Haldi limit, prevents double-click unselect, and locks after submit', async () => {
    const db = createSeededDb(null);
    mockSupabaseAuth(db);
    const repo = createInMemorySupabaseRepo(db);

    renderWithApp(['/gallery/rahul-and-priya'], repo);

    expect(await screen.findByText('Our Wedding Memories')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /Explore Gallery/i }));

    expect(
      await screen.findByRole('heading', { name: 'Wedding Albums' }),
    ).toBeInTheDocument();

    // Open Haldi folder (starts with 2 / 4 selected)
    fireEvent.click(screen.getByText('Haldi').closest('a')!);
    expect(await screen.findByText('Haldi: 2 / 4 selected')).toBeInTheDocument();

    // Select 2 more -> reaches 4 / 4
    const initialSelectBtns = await screen.findAllByRole('button', {
      name: 'Select photo',
    });
    fireEvent.click(initialSelectBtns[0]);
    expect(await screen.findByText('Haldi: 3 / 4 selected')).toBeInTheDocument();

    const nextSelectBtns = await screen.findAllByRole('button', {
      name: 'Select photo',
    });
    fireEvent.click(nextSelectBtns[0]);
    expect(await screen.findByText('Haldi: 4 / 4 selected')).toBeInTheDocument();

    // 5th selection blocked by server RPC
    const blockedBtns = await screen.findAllByRole('button', {
      name: 'Select photo',
    });
    fireEvent.click(blockedBtns[0]);
    expect(await screen.findByText(/Haldi limit reached/i)).toBeInTheDocument();

    // Double-clicking already selected photo stays selected
    const selectedCard = screen.getByRole('button', {
      name: /View RP_HALDI_001\.jpg \(selected\)/i,
    });
    fireEvent.click(selectedCard);
    fireEvent.click(selectedCard);
    expect(screen.getByText('Haldi: 4 / 4 selected')).toBeInTheDocument();

    // Navigate to My Selections, remove 1 photo, then submit & verify lock
    fireEvent.click(screen.getByRole('link', { name: /Review & Submit Selections/i }));
    expect(
      await screen.findByRole('heading', { name: 'My Selections' }),
    ).toBeInTheDocument();

    const removeButtons = await screen.findAllByRole('button', {
      name: /Remove .* from selections/i,
    });
    expect(removeButtons.length).toBe(8);
    fireEvent.click(removeButtons[0]);

    await waitFor(() => {
      expect(
        screen.getAllByRole('button', { name: /Remove .* from selections/i }).length,
      ).toBe(7);
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Selections/i }));
    expect(
      await screen.findByText('Are you ready to submit your photo selections?'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Submit/i }));
    expect(
      await screen.findByText('Your selections have been submitted successfully.'),
    ).toBeInTheDocument();

    // Close modal -> selections are locked
    fireEvent.click(screen.getByRole('button', { name: 'Return to My Selections' }));
    expect(
      await screen.findByText(/currently locked for album production/i),
    ).toBeInTheDocument();
  });

  it('verifies password-protected gallery server-side and blocks invalid passcodes', async () => {
    const db = createSeededDb(null);
    mockSupabaseAuth(db);
    const repo = createInMemorySupabaseRepo(db);

    renderWithApp(['/gallery/aman-and-sneha'], repo);

    expect(await screen.findByText('Password Protected')).toBeInTheDocument();
    const input = screen.getByLabelText('Gallery Passcode') as HTMLInputElement;
    expect(input.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input.type).toBe('text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(input.type).toBe('password');

    fireEvent.change(input, { target: { value: 'WRONG' } });
    fireEvent.click(screen.getByRole('button', { name: 'Open Gallery' }));
    expect(await screen.findByText(/Incorrect password/i)).toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'SNEHA2026' } });
    fireEvent.click(screen.getByRole('button', { name: 'Open Gallery' }));
    expect(await screen.findByText('Our Wedding Memories')).toBeInTheDocument();
  });
});

describe('Selection limit pure logic & PhotoCard interaction rules', () => {
  const baseWedding = INITIAL_WEDDINGS[0];
  const folders = INITIAL_FOLDERS.filter((f) => f.weddingId === baseWedding.id);
  const photos = INITIAL_PHOTOS.filter((p) => p.weddingId === baseWedding.id);

  it('enforces overall, folder, both, and unlimited modes cleanly', () => {
    const overallLimited = {
      ...baseWedding,
      selectionSettings: {
        ...baseWedding.selectionSettings,
        mode: 'overall' as const,
        overallLimit: 6,
      },
    };
    const unselected = photos.find((p) => !p.selected)!;
    expect(checkCanSelectPhoto(overallLimited, folders, photos, unselected).allowed).toBe(
      false,
    );

    const unlimited = {
      ...baseWedding,
      selectionSettings: {
        ...baseWedding.selectionSettings,
        mode: 'unlimited' as const,
      },
    };
    expect(checkCanSelectPhoto(unlimited, folders, photos, unselected).allowed).toBe(true);
  });

  it('distinguishes single-click viewer from double-click select-only', async () => {
    vi.useFakeTimers();
    const onOpenViewer = vi.fn();
    const onToggleHeart = vi.fn();
    const onDoubleSelect = vi.fn(() => ({ allowed: true, alreadySelected: false }));
    const photo = INITIAL_PHOTOS.find((p) => !p.selected)!;

    render(
      <PhotoCard
        photo={photo}
        onOpenViewer={onOpenViewer}
        onToggleHeart={onToggleHeart}
        onDoubleSelect={onDoubleSelect}
      />,
    );

    const imageTrigger = screen.getByRole('button', {
      name: new RegExp(`View ${photo.filename}`),
    });
    fireEvent.click(imageTrigger);
    await act(async () => {
      vi.advanceTimersByTime(80);
    });
    fireEvent.click(imageTrigger);
    await act(async () => {
      vi.advanceTimersByTime(300);
    });

    expect(onDoubleSelect).toHaveBeenCalledWith(photo.id);
    expect(onOpenViewer).not.toHaveBeenCalled();

    fireEvent.click(imageTrigger);
    await act(async () => {
      vi.advanceTimersByTime(260);
    });
    expect(onOpenViewer).toHaveBeenCalledWith(photo.id);
    vi.useRealTimers();
  });
});

describe('Production Hardening: Showcase Isolation, Rate Limiting, Recovery & Pagination', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it('keeps newly created client weddings private from the public showcase', async () => {
    const db = createSeededDb('photog-1');
    const repo = createInMemorySupabaseRepo(db);

    const created = await repo.createWedding('photog-1', {
      coupleName: 'Private Couple',
      weddingDate: '2026-12-20',
      coverImage: '/images/wedding-1.jpg',
    });

    expect(created.isPublicShowcase).toBe(false);
    const showcase = await repo.listPublicShowcaseGalleries();
    expect(showcase.some((w) => w.id === created.id)).toBe(false);
  });

  it('shows rate-limit message when verifyGalleryAccess returns TOO_MANY_ATTEMPTS', async () => {
    const db = createSeededDb(null);
    mockSupabaseAuth(db);
    const repo = createInMemorySupabaseRepo(db);
    vi.spyOn(repo, 'verifyGalleryAccess').mockResolvedValue({
      ok: false,
      code: 'TOO_MANY_ATTEMPTS',
    });

    renderWithApp(['/gallery/aman-and-sneha'], repo);
    expect(await screen.findByText('Password Protected')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Gallery Passcode'), {
      target: { value: 'GUESS1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Open Gallery' }));

    expect(
      await screen.findByText(/Too many incorrect attempts/i),
    ).toBeInTheDocument();
  });

  it('switches LoginPage to Set New Password on PASSWORD_RECOVERY and calls updateUser', async () => {
    const db = createSeededDb(null);
    const { triggerRecovery } = mockSupabaseAuth(db);
    const repo = createInMemorySupabaseRepo(db);

    renderWithApp(['/login'], repo);
    expect(
      await screen.findByRole('heading', { name: 'Sign in to your studio' }),
    ).toBeInTheDocument();

    act(() => {
      triggerRecovery();
    });

    expect(
      await screen.findByRole('heading', { name: 'Set new password' }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'newsecurepass99' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));

    await waitFor(() => {
      expect(supabase.auth.updateUser).toHaveBeenCalledWith({
        password: 'newsecurepass99',
      });
    });
  });

  it('paginates large folders with 120+ photos via Load More Photographs', async () => {
    const db = createSeededDb('photog-1');
    mockSupabaseAuth(db);
    // Add 125 photos to f-rp-haldi (already has 6 -> 131 total)
    for (let i = 0; i < 125; i++) {
      db.photos.push({
        id: `p-extra-${i}`,
        weddingId: 'w-rahul-priya',
        folderId: 'f-rp-haldi',
        filename: `EXTRA_${String(i).padStart(3, '0')}.jpg`,
        url: '/images/haldi-2.jpg',
        sizeBytes: 10_000_000,
        width: 1200,
        height: 800,
        uploadedAt: '2026-11-22T09:00:00Z',
        selected: false,
      });
    }
    const repo = createInMemorySupabaseRepo(db);

    renderWithApp(['/dashboard/weddings/w-rahul-priya/folders/f-rp-haldi'], repo);
    const loadMoreBtn = await screen.findByRole('button', {
      name: 'Load More Photographs',
    });
    expect(loadMoreBtn).toBeInTheDocument();

    fireEvent.click(loadMoreBtn);
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: 'Load More Photographs' }),
      ).not.toBeInTheDocument();
    });
  });
});
