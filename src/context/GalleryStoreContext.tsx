import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { DEFAULT_PHOTOGRAPHER } from '../data/mockWeddings';
import { supabase } from '../lib/supabase';
import {
  appendGalleryTokenToMediaUrl,
  deleteR2Objects,
  isR2Enabled,
} from '../services/r2StorageService';
import {
  getStoredGalleryToken,
  setStoredGalleryToken,
  supabaseGalleryRepository,
  type CreateWeddingInput,
  type CustomerGalleryResponse,
  type IGalleryRepository,
  type SelectionMutationResult,
  type ShowcaseGalleryRecord,
  type VerifyAccessResponse,
  type WeddingSummaryRecord,
} from '../services/galleryRepository';
import type {
  DerivedFolderStats,
  DerivedWeddingStats,
  Folder,
  Photo,
  PhotographerProfile,
  SelectionSettings,
  Wedding,
} from '../types/gallery';

interface GalleryStoreContextValue {
  // Auth state (Supabase Auth)
  authLoading: boolean;
  isAuthenticated: boolean;
  passwordRecoveryPending: boolean;
  authUserId: string | null;
  photographer: PhotographerProfile;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (params: {
    email: string;
    password: string;
    studioName: string;
    photographerName?: string;
  }) => Promise<{ error?: string }>;
  resetPassword: (email: string) => Promise<{ error?: string }>;
  updateRecoveredPassword: (newPassword: string) => Promise<{ error?: string }>;
  logout: () => Promise<void>;
  updatePhotographer: (
    patch: Partial<Pick<PhotographerProfile, 'studioName' | 'photographerName' | 'email'>>,
  ) => Promise<void>;

  // Dashboard summaries & lazy caches
  dashboardLoading: boolean;
  dashboardError: string | null;
  weddings: Wedding[];
  foldersByWedding: Record<string, Folder[]>;
  photosByFolder: Record<string, Photo[]>;
  selectedPhotosByWedding: Record<string, Photo[]>;
  refreshPhotographerWeddings: () => Promise<void>;
  loadWeddingFolders: (weddingId: string) => Promise<DerivedFolderStats[]>;
  loadFolderPhotos: (
    folderId: string,
    options?: { limit?: number; offset?: number; append?: boolean },
  ) => Promise<Photo[]>;
  loadWeddingSelectedPhotos: (weddingId: string) => Promise<Photo[]>;

  // Selectors
  getWeddingById: (id: string) => Wedding | undefined;
  getFoldersForWedding: (weddingId: string) => Folder[];
  getPhotosForFolder: (folderId: string) => Photo[];
  getSelectedPhotosForWedding: (weddingId: string) => Photo[];
  getWeddingStats: (weddingId: string) => DerivedWeddingStats;

  // Photographer CRUD
  createWedding: (input: CreateWeddingInput) => Promise<Wedding>;
  updateWedding: (weddingId: string, patch: Partial<Wedding>) => Promise<void>;
  setWeddingPassword: (
    weddingId: string,
    passwordProtected: boolean,
    plainPassword?: string,
  ) => Promise<void>;
  updateSelectionSettings: (weddingId: string, settings: SelectionSettings) => Promise<void>;
  deleteWedding: (weddingId: string) => Promise<void>;
  reopenClientSelections: (weddingId: string) => Promise<void>;

  createFolder: (weddingId: string, name: string, coverImage?: string) => Promise<Folder>;
  renameFolder: (weddingId: string, folderId: string, name: string) => Promise<void>;
  deleteFolder: (weddingId: string, folderId: string) => Promise<void>;
  updateFolderCover: (weddingId: string, folderId: string, coverImage: string) => Promise<void>;
  reorderFolder: (
    weddingId: string,
    folderId: string,
    direction: 'up' | 'down',
  ) => Promise<void>;

  addPhotosToFolder: (
    weddingId: string,
    folderId: string,
    newPhotos: Array<{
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
  ) => Promise<Photo[]>;
  deletePhotos: (weddingId: string, folderId: string, photoIds: string[]) => Promise<void>;

  // Public Showcase & Customer Gallery (server-verified)
  loadPublicShowcase: () => Promise<ShowcaseGalleryRecord[]>;
  loadCustomerGallery: (slug: string) => Promise<CustomerGalleryResponse>;
  verifyCustomerPassword: (slug: string, password: string) => Promise<VerifyAccessResponse>;
  loadCustomerFolderPhotos: (
    slug: string,
    weddingId: string,
    folderId: string,
    limit?: number,
    offset?: number,
  ) => Promise<Photo[]>;
  loadCustomerSelectedPhotos: (slug: string, weddingId: string) => Promise<Photo[]>;
  customerSetPhotoSelection: (
    slug: string,
    weddingId: string,
    photoId: string,
    selected: boolean,
    selectOnly?: boolean,
  ) => Promise<SelectionMutationResult>;
  customerSubmitSelections: (
    slug: string,
    weddingId: string,
  ) => Promise<{ ok: boolean; submittedAt?: string; totalSelected?: number; reason?: string }>;
}

const GalleryStoreContext = createContext<GalleryStoreContextValue | null>(null);

interface GalleryStoreProviderProps {
  children: React.ReactNode;
  repository?: IGalleryRepository;
}

export const GalleryStoreProvider: React.FC<GalleryStoreProviderProps> = ({
  children,
  repository = supabaseGalleryRepository,
}) => {
  const [authLoading, setAuthLoading] = useState(true);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [passwordRecoveryPending, setPasswordRecoveryPending] = useState(false);
  const [photographer, setPhotographer] = useState<PhotographerProfile>(
    DEFAULT_PHOTOGRAPHER,
  );

  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [weddingSummaries, setWeddingSummaries] = useState<WeddingSummaryRecord[]>([]);
  const [folderStatsByWedding, setFolderStatsByWedding] = useState<
    Record<string, DerivedFolderStats[]>
  >({});
  const [photosByFolder, setPhotosByFolder] = useState<Record<string, Photo[]>>({});
  const [selectedPhotosByWedding, setSelectedPhotosByWedding] = useState<
    Record<string, Photo[]>
  >({});

  const refreshPhotographerWeddings = useCallback(async () => {
    setDashboardLoading(true);
    setDashboardError(null);
    try {
      const summaries = await repository.listPhotographerWeddingSummaries();
      setWeddingSummaries(summaries);
    } catch (err) {
      setDashboardError(err instanceof Error ? err.message : 'Failed to load weddings.');
    } finally {
      setDashboardLoading(false);
    }
  }, [repository]);

  const hydrateAuthenticatedUser = useCallback(
    async (userId: string, email?: string) => {
      setAuthUserId(userId);
      try {
        const profile = await repository.getPhotographerProfile(userId, email);
        setPhotographer(profile);
      } catch {
        setPhotographer({
          ...DEFAULT_PHOTOGRAPHER,
          id: userId,
          email: email || DEFAULT_PHOTOGRAPHER.email,
        });
      }
      await refreshPhotographerWeddings();
    },
    [refreshPhotographerWeddings, repository],
  );

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        const user = data.session?.user;
        if (user) {
          await hydrateAuthenticatedUser(user.id, user.email ?? undefined);
        }
      })
      .finally(() => {
        if (mounted) setAuthLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mounted) return;
        if (event === 'PASSWORD_RECOVERY') {
          setPasswordRecoveryPending(true);
        }
        const user = session?.user ?? null;
        if (user) {
          await hydrateAuthenticatedUser(user.id, user.email ?? undefined);
        } else {
          setAuthUserId(null);
          setPhotographer(DEFAULT_PHOTOGRAPHER);
          setWeddingSummaries([]);
          setFolderStatsByWedding({});
          setPhotosByFolder({});
          setSelectedPhotosByWedding({});
        }
        setAuthLoading(false);
      },
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [hydrateAuthenticatedUser]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) return { error: error.message };
    if (data.user) {
      await hydrateAuthenticatedUser(data.user.id, data.user.email ?? undefined);
    }
    return {};
  }, [hydrateAuthenticatedUser]);

  const signUp = useCallback(
    async (params: {
      email: string;
      password: string;
      studioName: string;
      photographerName?: string;
    }) => {
      const { data, error } = await supabase.auth.signUp({
        email: params.email.trim(),
        password: params.password,
        options: {
          data: {
            studio_name: params.studioName.trim(),
            photographer_name:
              params.photographerName?.trim() || params.email.trim().split('@')[0],
          },
        },
      });
      if (error) {
        if (error.message.toLowerCase().includes('rate limit')) {
          return {
            error:
              'Supabase Auth hit its built-in email limit (2/hour) because "Confirm email" is still enabled on your project. Turn OFF "Confirm email" in Supabase Dashboard → Authentication → Providers → Email to create accounts immediately without sending emails.',
          };
        }
        return { error: error.message };
      }
      if (!data.session) {
        const signInRes = await supabase.auth.signInWithPassword({
          email: params.email.trim(),
          password: params.password,
        });
        if (signInRes.error) {
          return {
            error:
              'Account created, but your Supabase project still has "Confirm email" enabled in Auth settings. Disable it in Supabase Dashboard → Authentication → Providers → Email to sign in immediately.',
          };
        }
        if (signInRes.data.user) {
          await hydrateAuthenticatedUser(
            signInRes.data.user.id,
            signInRes.data.user.email ?? undefined,
          );
        }
        return {};
      }
      if (data.user) {
        await hydrateAuthenticatedUser(data.user.id, data.user.email ?? undefined);
      }
      return {};
    },
    [hydrateAuthenticatedUser],
  );

  const resetPassword = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) return { error: error.message };
    return {};
  }, []);

  const updateRecoveredPassword = useCallback(async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { error: error.message };
    setPasswordRecoveryPending(false);
    return {};
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setAuthUserId(null);
    setWeddingSummaries([]);
    setFolderStatsByWedding({});
    setPhotosByFolder({});
    setSelectedPhotosByWedding({});
  }, []);

  const updatePhotographer = useCallback(
    async (
      patch: Partial<Pick<PhotographerProfile, 'studioName' | 'photographerName' | 'email'>>,
    ) => {
      if (!authUserId) throw new Error('Not authenticated.');
      const updated = await repository.updatePhotographerProfile(authUserId, patch);
      setPhotographer(updated);
    },
    [authUserId, repository],
  );

  const weddings = useMemo(
    () =>
      weddingSummaries.map((s) => {
        const folderStats = folderStatsByWedding[s.wedding.id];
        if (!folderStats) return s.wedding;
        const folderLimits: Record<string, number> = {
          ...s.wedding.selectionSettings.folderLimits,
        };
        folderStats.forEach((fs) => {
          if (typeof fs.folder.selectionLimit === 'number') {
            folderLimits[fs.folder.id] = fs.folder.selectionLimit;
          }
        });
        return {
          ...s.wedding,
          selectionSettings: {
            ...s.wedding.selectionSettings,
            folderLimits,
          },
        };
      }),
    [folderStatsByWedding, weddingSummaries],
  );

  const foldersByWedding = useMemo(() => {
    const map: Record<string, Folder[]> = {};
    Object.entries(folderStatsByWedding).forEach(([wId, stats]) => {
      map[wId] = stats.map((fs) => fs.folder).sort((a, b) => a.order - b.order);
    });
    return map;
  }, [folderStatsByWedding]);

  const loadWeddingFolders = useCallback(
    async (weddingId: string) => {
      const folderStats = await repository.listPhotographerFolderSummaries(weddingId);
      setFolderStatsByWedding((prev) => ({ ...prev, [weddingId]: folderStats }));
      return folderStats;
    },
    [repository],
  );

  const loadFolderPhotos = useCallback(
    async (
      folderId: string,
      options?: { limit?: number; offset?: number; append?: boolean },
    ) => {
      const limit = options?.limit ?? 120;
      const offset = options?.offset ?? 0;
      const loaded = await repository.listFolderPhotos(folderId, limit, offset);
      setPhotosByFolder((prev) => {
        if (!options?.append) {
          return { ...prev, [folderId]: loaded };
        }
        const existing = prev[folderId] ?? [];
        const seen = new Set(existing.map((p) => p.id));
        return {
          ...prev,
          [folderId]: [...existing, ...loaded.filter((p) => !seen.has(p.id))],
        };
      });
      return loaded;
    },
    [repository],
  );

  const loadWeddingSelectedPhotos = useCallback(
    async (weddingId: string) => {
      const loaded = await repository.listWeddingSelectedPhotos(weddingId);
      setSelectedPhotosByWedding((prev) => ({ ...prev, [weddingId]: loaded }));
      return loaded;
    },
    [repository],
  );

  const getWeddingById = useCallback(
    (id: string) => weddings.find((w) => w.id === id),
    [weddings],
  );

  const getFoldersForWedding = useCallback(
    (weddingId: string) => foldersByWedding[weddingId] ?? [],
    [foldersByWedding],
  );

  const getPhotosForFolder = useCallback(
    (folderId: string) => photosByFolder[folderId] ?? [],
    [photosByFolder],
  );

  const getSelectedPhotosForWedding = useCallback(
    (weddingId: string) => selectedPhotosByWedding[weddingId] ?? [],
    [selectedPhotosByWedding],
  );

  const getWeddingStats = useCallback(
    (weddingId: string): DerivedWeddingStats => {
      const summary = weddingSummaries.find((s) => s.wedding.id === weddingId);
      const folderStats = folderStatsByWedding[weddingId] ?? [];
      if (folderStats.length > 0) {
        return {
          totalPhotos: folderStats.reduce((sum, fs) => sum + fs.photoCount, 0),
          totalSelected: folderStats.reduce((sum, fs) => sum + fs.selectedCount, 0),
          storageBytes: folderStats.reduce((sum, fs) => sum + fs.storageBytes, 0),
          folderStats,
        };
      }
      return {
        totalPhotos: summary?.totalPhotos ?? 0,
        totalSelected: summary?.totalSelected ?? 0,
        storageBytes: summary?.storageBytes ?? 0,
        folderStats: [],
      };
    },
    [folderStatsByWedding, weddingSummaries],
  );

  const createWedding = useCallback(
    async (input: CreateWeddingInput) => {
      if (!authUserId) throw new Error('Please sign in to create a wedding.');
      const created = await repository.createWedding(authUserId, input);
      await Promise.all([
        refreshPhotographerWeddings(),
        loadWeddingFolders(created.id),
      ]);
      return created;
    },
    [authUserId, loadWeddingFolders, refreshPhotographerWeddings, repository],
  );

  const updateWedding = useCallback(
    async (weddingId: string, patch: Partial<Wedding>) => {
      const updated = await repository.updateWedding(weddingId, patch);
      setWeddingSummaries((prev) =>
        prev.map((s) =>
          s.wedding.id === weddingId ? { ...s, wedding: updated } : s,
        ),
      );
    },
    [repository],
  );

  const setWeddingPassword = useCallback(
    async (weddingId: string, passwordProtected: boolean, plainPassword?: string) => {
      await repository.setWeddingPassword(weddingId, passwordProtected, plainPassword);
      setWeddingSummaries((prev) =>
        prev.map((s) =>
          s.wedding.id === weddingId
            ? {
                ...s,
                wedding: {
                  ...s.wedding,
                  passwordProtected,
                  lastUpdatedAt: new Date().toISOString(),
                },
              }
            : s,
        ),
      );
    },
    [repository],
  );

  const updateSelectionSettings = useCallback(
    async (weddingId: string, settings: SelectionSettings) => {
      await repository.updateSelectionSettings(weddingId, settings);
      setWeddingSummaries((prev) =>
        prev.map((s) =>
          s.wedding.id === weddingId
            ? {
                ...s,
                wedding: {
                  ...s.wedding,
                  selectionSettings: settings,
                  lastUpdatedAt: new Date().toISOString(),
                },
              }
            : s,
        ),
      );
      setFolderStatsByWedding((prev) => {
        const current = prev[weddingId];
        if (!current) return prev;
        return {
          ...prev,
          [weddingId]: current.map((fs) => ({
            ...fs,
            folder: {
              ...fs.folder,
              selectionLimit:
                settings.folderLimits[fs.folder.id] ?? fs.folder.selectionLimit,
            },
          })),
        };
      });
    },
    [repository],
  );

  const deleteWedding = useCallback(
    async (weddingId: string) => {
      if (isR2Enabled()) {
        try {
          const stats = await repository.listPhotographerFolderSummaries(weddingId);
          const keys: string[] = [];
          for (const fs of stats) {
            const folderPhotos = await repository.listFolderPhotos(fs.folder.id, 500, 0);
            folderPhotos.forEach((p) => {
              if (p.r2ObjectKey) keys.push(p.r2ObjectKey);
              if (p.r2ThumbKey) keys.push(p.r2ThumbKey);
              if (p.r2DisplayKey) keys.push(p.r2DisplayKey);
            });
          }
          if (keys.length > 0) await deleteR2Objects(weddingId, keys);
        } catch {
          // Non-blocking R2 cleanup
        }
      }
      await repository.deleteWedding(weddingId);
      setWeddingSummaries((prev) => prev.filter((s) => s.wedding.id !== weddingId));
      setFolderStatsByWedding((prev) => {
        const next = { ...prev };
        delete next[weddingId];
        return next;
      });
    },
    [repository],
  );

  const reopenClientSelections = useCallback(
    async (weddingId: string) => {
      await repository.reopenClientSelections(weddingId);
      setWeddingSummaries((prev) =>
        prev.map((s) =>
          s.wedding.id === weddingId
            ? {
                ...s,
                wedding: {
                  ...s.wedding,
                  submissionStatus: 'in_progress',
                  lastUpdatedAt: new Date().toISOString(),
                },
              }
            : s,
        ),
      );
    },
    [repository],
  );

  const createFolder = useCallback(
    async (weddingId: string, name: string, coverImage?: string) => {
      const created = await repository.createFolder(weddingId, name, coverImage);
      await Promise.all([
        loadWeddingFolders(weddingId),
        refreshPhotographerWeddings(),
      ]);
      return created;
    },
    [loadWeddingFolders, refreshPhotographerWeddings, repository],
  );

  const renameFolder = useCallback(
    async (weddingId: string, folderId: string, name: string) => {
      await repository.renameFolder(folderId, name);
      setFolderStatsByWedding((prev) => ({
        ...prev,
        [weddingId]: (prev[weddingId] ?? []).map((fs) =>
          fs.folder.id === folderId
            ? { ...fs, folder: { ...fs.folder, name: name.trim() } }
            : fs,
        ),
      }));
    },
    [repository],
  );

  const deleteFolder = useCallback(
    async (weddingId: string, folderId: string) => {
      if (isR2Enabled()) {
        try {
          const folderPhotos = await repository.listFolderPhotos(folderId, 500, 0);
          const keys: string[] = [];
          folderPhotos.forEach((p) => {
            if (p.r2ObjectKey) keys.push(p.r2ObjectKey);
            if (p.r2ThumbKey) keys.push(p.r2ThumbKey);
            if (p.r2DisplayKey) keys.push(p.r2DisplayKey);
          });
          if (keys.length > 0) await deleteR2Objects(weddingId, keys);
        } catch {
          // Non-blocking R2 cleanup
        }
      }
      await repository.deleteFolder(folderId);
      setPhotosByFolder((prev) => {
        const next = { ...prev };
        delete next[folderId];
        return next;
      });
      await Promise.all([
        loadWeddingFolders(weddingId),
        refreshPhotographerWeddings(),
      ]);
    },
    [loadWeddingFolders, refreshPhotographerWeddings, repository],
  );

  const updateFolderCover = useCallback(
    async (weddingId: string, folderId: string, coverImage: string) => {
      await repository.updateFolderCover(folderId, coverImage);
      setFolderStatsByWedding((prev) => ({
        ...prev,
        [weddingId]: (prev[weddingId] ?? []).map((fs) =>
          fs.folder.id === folderId
            ? { ...fs, folder: { ...fs.folder, coverImage } }
            : fs,
        ),
      }));
    },
    [repository],
  );

  const reorderFolder = useCallback(
    async (weddingId: string, folderId: string, direction: 'up' | 'down') => {
      const current = [...(folderStatsByWedding[weddingId] ?? [])].sort(
        (a, b) => a.folder.order - b.folder.order,
      );
      const idx = current.findIndex((fs) => fs.folder.id === folderId);
      if (idx === -1) return;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= current.length) return;

      const [moved] = current.splice(idx, 1);
      current.splice(swapIdx, 0, moved);
      const orderedIds = current.map((fs) => fs.folder.id);

      setFolderStatsByWedding((prev) => ({
        ...prev,
        [weddingId]: current.map((fs, i) => ({
          ...fs,
          folder: { ...fs.folder, order: i },
        })),
      }));

      await repository.reorderFolders(weddingId, orderedIds);
    },
    [folderStatsByWedding, repository],
  );

  const addPhotosToFolder = useCallback(
    async (
      weddingId: string,
      folderId: string,
      newPhotos: Array<{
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
    ) => {
      const created = await repository.addPhotosMetadata(weddingId, folderId, newPhotos);
      setPhotosByFolder((prev) => ({
        ...prev,
        [folderId]: [...created, ...(prev[folderId] ?? [])],
      }));
      await Promise.all([
        loadWeddingFolders(weddingId),
        refreshPhotographerWeddings(),
      ]);
      return created;
    },
    [loadWeddingFolders, refreshPhotographerWeddings, repository],
  );

  const deletePhotos = useCallback(
    async (weddingId: string, folderId: string, photoIds: string[]) => {
      const idSet = new Set(photoIds);
      if (isR2Enabled()) {
        const targetPhotos = (photosByFolder[folderId] ?? []).filter((p) =>
          idSet.has(p.id),
        );
        const keys: string[] = [];
        targetPhotos.forEach((p) => {
          if (p.r2ObjectKey) keys.push(p.r2ObjectKey);
          if (p.r2ThumbKey) keys.push(p.r2ThumbKey);
          if (p.r2DisplayKey) keys.push(p.r2DisplayKey);
        });
        if (keys.length > 0) await deleteR2Objects(weddingId, keys);
      }
      await repository.deletePhotos(photoIds);
      setPhotosByFolder((prev) => ({
        ...prev,
        [folderId]: (prev[folderId] ?? []).filter((p) => !idSet.has(p.id)),
      }));
      await Promise.all([
        loadWeddingFolders(weddingId),
        refreshPhotographerWeddings(),
      ]);
    },
    [loadWeddingFolders, photosByFolder, refreshPhotographerWeddings, repository],
  );

  // Public & Customer Gallery methods
  const loadPublicShowcase = useCallback(
    () => repository.listPublicShowcaseGalleries(),
    [repository],
  );

  const loadCustomerGallery = useCallback(
    (slug: string) => repository.getCustomerGallery(slug, getStoredGalleryToken(slug)),
    [repository],
  );

  const verifyCustomerPassword = useCallback(
    async (slug: string, password: string) => {
      const result = await repository.verifyGalleryAccess(slug, password);
      if (result.ok && result.accessToken) {
        setStoredGalleryToken(slug, result.accessToken);
      }
      return result;
    },
    [repository],
  );

  const loadCustomerFolderPhotos = useCallback(
    async (
      slug: string,
      weddingId: string,
      folderId: string,
      limit = 120,
      offset = 0,
    ) => {
      const token = getStoredGalleryToken(slug);
      const list = await repository.getCustomerFolderPhotos(
        weddingId,
        folderId,
        token,
        limit,
        offset,
      );
      if (!token) return list;
      return list.map((p) => ({
        ...p,
        url: appendGalleryTokenToMediaUrl(p.url, token),
        thumbUrl: p.thumbUrl ? appendGalleryTokenToMediaUrl(p.thumbUrl, token) : undefined,
        displayUrl: p.displayUrl
          ? appendGalleryTokenToMediaUrl(p.displayUrl, token)
          : undefined,
      }));
    },
    [repository],
  );

  const loadCustomerSelectedPhotos = useCallback(
    async (slug: string, weddingId: string) => {
      const token = getStoredGalleryToken(slug);
      const list = await repository.getCustomerSelectedPhotos(weddingId, token);
      if (!token) return list;
      return list.map((p) => ({
        ...p,
        url: appendGalleryTokenToMediaUrl(p.url, token),
        thumbUrl: p.thumbUrl ? appendGalleryTokenToMediaUrl(p.thumbUrl, token) : undefined,
        displayUrl: p.displayUrl
          ? appendGalleryTokenToMediaUrl(p.displayUrl, token)
          : undefined,
      }));
    },
    [repository],
  );

  const customerSetPhotoSelection = useCallback(
    (
      slug: string,
      weddingId: string,
      photoId: string,
      selected: boolean,
      selectOnly = false,
    ) =>
      repository.setCustomerPhotoSelection(
        weddingId,
        photoId,
        selected,
        selectOnly,
        getStoredGalleryToken(slug),
      ),
    [repository],
  );

  const customerSubmitSelections = useCallback(
    async (slug: string, weddingId: string) => {
      const res = await repository.submitCustomerSelections(
        weddingId,
        getStoredGalleryToken(slug),
      );
      if (res.ok && import.meta.env.VITE_NOTIFICATIONS_ENABLED === 'true') {
        void supabase.functions
          .invoke('notify-selection-submitted', { body: { weddingId } })
          .catch(() => {
            // Non-blocking notification
          });
      }
      return res;
    },
    [repository],
  );

  return (
    <GalleryStoreContext.Provider
      value={{
        authLoading,
        isAuthenticated: Boolean(authUserId),
        passwordRecoveryPending,
        authUserId,
        photographer,
        signIn,
        signUp,
        resetPassword,
        updateRecoveredPassword,
        logout,
        updatePhotographer,
        dashboardLoading,
        dashboardError,
        weddings,
        foldersByWedding,
        photosByFolder,
        selectedPhotosByWedding,
        refreshPhotographerWeddings,
        loadWeddingFolders,
        loadFolderPhotos,
        loadWeddingSelectedPhotos,
        getWeddingById,
        getFoldersForWedding,
        getPhotosForFolder,
        getSelectedPhotosForWedding,
        getWeddingStats,
        createWedding,
        updateWedding,
        setWeddingPassword,
        updateSelectionSettings,
        deleteWedding,
        reopenClientSelections,
        createFolder,
        renameFolder,
        deleteFolder,
        updateFolderCover,
        reorderFolder,
        addPhotosToFolder,
        deletePhotos,
        loadPublicShowcase,
        loadCustomerGallery,
        verifyCustomerPassword,
        loadCustomerFolderPhotos,
        loadCustomerSelectedPhotos,
        customerSetPhotoSelection,
        customerSubmitSelections,
      }}
    >
      {children}
    </GalleryStoreContext.Provider>
  );
};

export function useGalleryStore(): GalleryStoreContextValue {
  const ctx = useContext(GalleryStoreContext);
  if (!ctx) {
    throw new Error('useGalleryStore must be used within GalleryStoreProvider');
  }
  return ctx;
}
