import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Edit3,
  ExternalLink,
  FolderPlus,
  Image as ImageIcon,
  Pencil,
  Share2,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { EditProjectModal } from '../../components/dashboard/EditProjectModal';
import { FolderCoverModal } from '../../components/dashboard/FolderCoverModal';
import { ShareGalleryModal } from '../../components/dashboard/ShareGalleryModal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Modal } from '../../components/ui/Modal';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import type { Folder, SelectionMode } from '../../types/gallery';
import { formatBytes, formatDisplayDate } from '../../utils/formatters';

export const WeddingDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const {
    getWeddingById,
    getWeddingStats,
    getPhotosForFolder,
    loadWeddingFolders,
    loadFolderPhotos,
    createFolder,
    renameFolder,
    deleteFolder,
    updateFolderCover,
    reorderFolder,
    updateSelectionSettings,
  } = useGalleryStore();

  const wedding = id ? getWeddingById(id) : undefined;

  const [loadingFolders, setLoadingFolders] = useState(false);
  const [activeTab, setActiveTab] = useState<'folders' | 'selections'>('folders');
  const [shareOpen, setShareOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  // Folder modals
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renameTarget, setRenameTarget] = useState<Folder | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Folder | null>(null);
  const [coverTarget, setCoverTarget] = useState<Folder | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoadingFolders(true);
    loadWeddingFolders(id)
      .catch((err) => {
        setToast({
          id: Date.now(),
          text: err instanceof Error ? err.message : 'Unable to load folders.',
          tone: 'outline',
        });
      })
      .finally(() => setLoadingFolders(false));
  }, [id, loadWeddingFolders]);

  if (!wedding) {
    return (
      <DashboardLayout>
        <div className="py-24 text-center">
          <h1 className="font-serif-editorial text-4xl text-[#111111]">
            Wedding Project Not Found
          </h1>
          <Link
            to="/dashboard/weddings"
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] text-white text-xs tracking-[0.16em] uppercase rounded-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Weddings</span>
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const stats = getWeddingStats(wedding.id);
  const settings = wedding.selectionSettings;

  const showToast = (text: string, tone: 'dark' | 'outline' = 'dark') => {
    setToast({ id: Date.now(), text, tone });
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    try {
      await createFolder(wedding.id, newFolderName);
      setNewFolderName('');
      setCreateFolderOpen(false);
      showToast('Event folder created.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create folder.', 'outline');
    }
  };

  const handleRenameFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    try {
      await renameFolder(wedding.id, renameTarget.id, renameValue);
      setRenameTarget(null);
      showToast('Folder renamed.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to rename folder.', 'outline');
    }
  };

  const handleModeChange = async (mode: SelectionMode) => {
    try {
      await updateSelectionSettings(wedding.id, { ...settings, mode });
      showToast('Selection rule updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update rule.', 'outline');
    }
  };

  const handleOverallLimitChange = async (value: number) => {
    try {
      await updateSelectionSettings(wedding.id, {
        ...settings,
        overallLimit: Math.max(1, value),
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update limit.', 'outline');
    }
  };

  const handleFolderLimitChange = async (folderId: string, value: number) => {
    try {
      await updateSelectionSettings(wedding.id, {
        ...settings,
        folderLimits: {
          ...settings.folderLimits,
          [folderId]: Math.max(1, value),
        },
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update folder cap.', 'outline');
    }
  };

  const handleOpenCoverModal = async (folder: Folder) => {
    setCoverTarget(folder);
    try {
      await loadFolderPhotos(folder.id);
    } catch {
      // Fallback to curated presets
    }
  };

  const selectionModes: Array<{
    mode: SelectionMode;
    title: string;
    description: string;
  }> = [
    {
      mode: 'overall',
      title: 'Overall Selection Limit',
      description: 'Client can pick up to a single total maximum across all folders.',
    },
    {
      mode: 'folder',
      title: 'Folder-wise Selection Limit',
      description: 'Set a separate maximum for Haldi, Mehendi, Wedding, Reception, etc.',
    },
    {
      mode: 'both',
      title: 'Both Overall & Folder-wise Limits',
      description: 'Enforce individual folder caps and the total gallery maximum together.',
    },
    {
      mode: 'unlimited',
      title: 'Unlimited Selections',
      description: 'Allow clients to favorite any number of photographs.',
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Top Breadcrumb */}
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/dashboard/weddings"
            className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#737373] hover:text-[#111111]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>My Weddings</span>
          </Link>

          <Link
            to={`/gallery/${wedding.slug}`}
            className="inline-flex items-center gap-1.5 text-xs tracking-[0.14em] uppercase text-[#111111] hover:opacity-70"
          >
            <span>Preview Client Gallery</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Hero Project Header */}
        <div className="border border-[#E5E5E5] bg-white rounded-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-4 aspect-[16/10] lg:aspect-auto bg-[#F7F7F7]">
            <img
              src={wedding.coverImage}
              alt={wedding.coupleName}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 text-[10px] tracking-[0.18em] uppercase text-[#737373]">
                  <span>{formatDisplayDate(wedding.weddingDate)}</span>
                  {wedding.location && (
                    <>
                      <span>·</span>
                      <span>{wedding.location}</span>
                    </>
                  )}
                </div>
                <h1 className="mt-2 font-serif-editorial text-4xl sm:text-5xl text-[#111111] font-normal">
                  {wedding.coupleName}
                </h1>
              </div>

              <span className="self-start px-3 py-1 border border-[#111111] text-[10px] tracking-[0.16em] uppercase rounded-sm">
                {wedding.status}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-4 py-4 border-y border-[#E5E5E5]">
              <div>
                <p className="text-[10px] tracking-[0.16em] uppercase text-[#737373]">
                  Total Photos
                </p>
                <p className="mt-1 font-serif-editorial text-3xl text-[#111111]">
                  {stats.totalPhotos}
                </p>
              </div>
              <div>
                <p className="text-[10px] tracking-[0.16em] uppercase text-[#737373]">
                  Storage Consumed
                </p>
                <p className="mt-1 font-serif-editorial text-3xl text-[#111111]">
                  {formatBytes(stats.storageBytes)}
                </p>
              </div>
              <div>
                <p className="text-[10px] tracking-[0.16em] uppercase text-[#737373]">
                  Client Selected
                </p>
                <p className="mt-1 font-serif-editorial text-3xl text-[#111111]">
                  {stats.totalSelected}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] text-white text-xs tracking-[0.14em] uppercase hover:bg-[#2a2a2a] rounded-sm transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Gallery</span>
              </button>

              <Link
                to={`/dashboard/upload?weddingId=${wedding.id}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#111111] text-[#111111] bg-white hover:bg-[#F7F7F7] text-xs tracking-[0.14em] uppercase rounded-sm transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Photos</span>
              </Link>

              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#E5E5E5] hover:border-[#111111] text-[#111111] text-xs tracking-[0.14em] uppercase rounded-sm transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Project</span>
              </button>
            </div>
          </div>
        </div>

        {/* Workspace Tabs */}
        <div className="border-b border-[#E5E5E5] flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('folders')}
              className={`pb-3.5 text-xs tracking-[0.16em] uppercase border-b-2 transition-colors ${
                activeTab === 'folders'
                  ? 'border-[#111111] text-[#111111] font-medium'
                  : 'border-transparent text-[#737373] hover:text-[#111111]'
              }`}
            >
              Event Folders ({stats.folderStats.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('selections')}
              className={`pb-3.5 text-xs tracking-[0.16em] uppercase border-b-2 transition-colors inline-flex items-center gap-2 ${
                activeTab === 'selections'
                  ? 'border-[#111111] text-[#111111] font-medium'
                  : 'border-transparent text-[#737373] hover:text-[#111111]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Customer Selection Settings</span>
            </button>
          </div>

          {activeTab === 'folders' && (
            <button
              type="button"
              onClick={() => setCreateFolderOpen(true)}
              className="mb-2 inline-flex items-center gap-2 px-4 py-2 border border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-white text-xs tracking-[0.12em] uppercase rounded-sm transition-colors"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>New Folder</span>
            </button>
          )}
        </div>

        {/* TAB 1: Event Folders */}
        {activeTab === 'folders' && (
          <div>
            {loadingFolders && stats.folderStats.length === 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[1, 2].map((n) => (
                  <div key={n} className="h-64 border border-[#E5E5E5] bg-[#F7F7F7] animate-pulse rounded-sm" />
                ))}
              </div>
            ) : stats.folderStats.length === 0 ? (
              <div className="py-20 text-center border border-dashed border-[#E5E5E5] rounded-sm">
                <p className="font-serif-editorial text-2xl text-[#111111]">
                  No event folders yet
                </p>
                <p className="mt-2 text-sm text-[#737373]">
                  Create a folder such as Haldi, Mehendi, Wedding, or Reception to organize
                  photos.
                </p>
                <button
                  type="button"
                  onClick={() => setCreateFolderOpen(true)}
                  className="mt-5 px-5 py-2.5 bg-[#111111] text-white text-xs tracking-[0.14em] uppercase rounded-sm"
                >
                  Create First Folder
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {stats.folderStats.map(({ folder, photoCount, selectedCount }, index) => (
                  <div
                    key={folder.id}
                    className="border border-[#E5E5E5] hover:border-[#111111] transition-colors bg-white rounded-sm overflow-hidden flex flex-col"
                  >
                    <Link
                      to={`/dashboard/weddings/${wedding.id}/folders/${folder.id}`}
                      className="relative aspect-[16/9] bg-[#F7F7F7] overflow-hidden group block"
                    >
                      <img
                        src={folder.coverImage}
                        alt={folder.name}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/45 via-transparent to-transparent" />
                      <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between text-white">
                        <div>
                          <h2 className="font-serif-editorial text-3xl font-normal">
                            {folder.name}
                          </h2>
                          <p className="text-[11px] tracking-[0.14em] uppercase text-white/85 mt-0.5">
                            {photoCount} {photoCount === 1 ? 'photo' : 'photos'} ·{' '}
                            {selectedCount} selected
                          </p>
                        </div>
                        <span className="px-2.5 py-1 bg-white text-[#111111] text-[10px] tracking-[0.14em] uppercase rounded-sm">
                          Open Folder
                        </span>
                      </div>
                    </Link>

                    <div className="px-4 py-3 border-t border-[#E5E5E5] bg-[#F7F7F7] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => void reorderFolder(wedding.id, folder.id, 'up')}
                          aria-label={`Move ${folder.name} earlier`}
                          className="p-1.5 border border-[#E5E5E5] bg-white hover:border-[#111111] disabled:opacity-35 rounded-sm"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={index === stats.folderStats.length - 1}
                          onClick={() => void reorderFolder(wedding.id, folder.id, 'down')}
                          aria-label={`Move ${folder.name} later`}
                          className="p-1.5 border border-[#E5E5E5] bg-white hover:border-[#111111] disabled:opacity-35 rounded-sm"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void handleOpenCoverModal(folder)}
                          className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.1em] uppercase text-[#111111] hover:opacity-70"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Cover</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenameTarget(folder);
                            setRenameValue(folder.name);
                          }}
                          className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.1em] uppercase text-[#111111] hover:opacity-70"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Rename</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(folder)}
                          className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.1em] uppercase text-[#737373] hover:text-[#111111]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Customer Selection Settings */}
        {activeTab === 'selections' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-6">
              {/* 4 Modes */}
              <div className="border border-[#E5E5E5] bg-white p-6 rounded-sm space-y-4">
                <div>
                  <h2 className="font-serif-editorial text-2xl text-[#111111]">
                    Selection Limit Mode
                  </h2>
                  <p className="mt-1 text-xs text-[#737373]">
                    Enforced atomically in PostgreSQL when {wedding.coupleName} select photographs.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectionModes.map((item) => {
                    const active = settings.mode === item.mode;
                    return (
                      <button
                        key={item.mode}
                        type="button"
                        onClick={() => void handleModeChange(item.mode)}
                        className={`p-4 text-left border rounded-sm transition-colors ${
                          active
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#111111] border-[#E5E5E5] hover:border-[#111111]'
                        }`}
                      >
                        <p className="text-xs font-medium tracking-wide">{item.title}</p>
                        <p
                          className={`mt-1.5 text-[11px] leading-relaxed ${
                            active ? 'text-white/75' : 'text-[#737373]'
                          }`}
                        >
                          {item.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Overall Limit Input */}
              {(settings.mode === 'overall' || settings.mode === 'both') && (
                <div className="border border-[#E5E5E5] bg-white p-6 rounded-sm">
                  <label
                    htmlFor="overall-limit-input"
                    className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
                  >
                    Maximum Photos Across All Folders
                  </label>
                  <div className="flex items-center gap-4">
                    <input
                      id="overall-limit-input"
                      type="number"
                      min={1}
                      max={10000}
                      value={settings.overallLimit}
                      onChange={(e) =>
                        void handleOverallLimitChange(Number(e.target.value) || 1)
                      }
                      className="w-36 px-4 py-2.5 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm tabular-nums"
                    />
                    <span className="text-xs text-[#737373]">
                      Currently {stats.totalSelected} selected by client
                    </span>
                  </div>
                </div>
              )}

              {/* Folder-wise Limit Inputs */}
              {(settings.mode === 'folder' || settings.mode === 'both') && (
                <div className="border border-[#E5E5E5] bg-white p-6 rounded-sm space-y-4">
                  <div>
                    <h3 className="text-xs font-medium tracking-[0.14em] uppercase text-[#111111]">
                      Folder-Wise Maximums
                    </h3>
                    <p className="mt-1 text-xs text-[#737373]">
                      Configure separate maximums for each wedding event folder.
                    </p>
                  </div>

                  <div className="divide-y divide-[#E5E5E5] border border-[#E5E5E5] rounded-sm">
                    {stats.folderStats.map(({ folder, photoCount, selectedCount }) => (
                      <div
                        key={folder.id}
                        className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div>
                          <p className="text-sm font-medium text-[#111111]">
                            {folder.name}
                          </p>
                          <p className="text-[11px] text-[#737373]">
                            {photoCount} photos · {selectedCount} currently selected
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor={`limit-${folder.id}`}
                            className="text-[11px] uppercase tracking-wider text-[#737373]"
                          >
                            Max:
                          </label>
                          <input
                            id={`limit-${folder.id}`}
                            type="number"
                            min={1}
                            max={5000}
                            value={settings.folderLimits[folder.id] ?? folder.selectionLimit ?? 50}
                            onChange={(e) =>
                              void handleFolderLimitChange(
                                folder.id,
                                Number(e.target.value) || 1,
                              )
                            }
                            className="w-24 px-3 py-2 text-xs border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm tabular-nums"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Post-Submission Editing Policy */}
              <div className="border border-[#E5E5E5] bg-white p-6 rounded-sm flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#111111]">
                    Allow Client Editing After Submission
                  </p>
                  <p className="mt-1 text-[11px] text-[#737373]">
                    When disabled, selections lock immediately on the server after Submit.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.allowEditingAfterSubmit}
                  onClick={() => {
                    void updateSelectionSettings(wedding.id, {
                      ...settings,
                      allowEditingAfterSubmit: !settings.allowEditingAfterSubmit,
                    }).then(() => showToast('Submission edit policy updated.'));
                  }}
                  className={`w-11 h-6 rounded-full border transition-colors p-0.5 flex items-center shrink-0 ${
                    settings.allowEditingAfterSubmit
                      ? 'bg-[#111111] border-[#111111] justify-end'
                      : 'bg-[#F7F7F7] border-[#E5E5E5] justify-start'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full ${
                      settings.allowEditingAfterSubmit ? 'bg-white' : 'bg-[#737373]'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Live Summary Panel */}
            <div className="lg:col-span-4">
              <div className="border border-[#111111] bg-[#111111] text-white p-6 rounded-sm sticky top-24 space-y-5">
                <div>
                  <p className="text-[10px] tracking-[0.2em] uppercase text-white/60">
                    Live Limit Summary
                  </p>
                  <h3 className="mt-1 font-serif-editorial text-2xl font-normal">
                    {wedding.coupleName}
                  </h3>
                </div>

                <div className="space-y-3 pt-4 border-t border-white/15 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-white/70">Active Mode</span>
                    <span className="uppercase tracking-wider font-medium">
                      {settings.mode === 'both' ? 'Overall + Folder' : settings.mode}
                    </span>
                  </div>

                  {(settings.mode === 'overall' || settings.mode === 'both') && (
                    <div className="flex items-center justify-between">
                      <span className="text-white/70">Overall Limit</span>
                      <span className="tabular-nums font-medium">
                        {stats.totalSelected} / {settings.overallLimit} selected
                      </span>
                    </div>
                  )}

                  {settings.mode === 'unlimited' && (
                    <div className="flex items-center justify-between">
                      <span className="text-white/70">Overall Limit</span>
                      <span>Unlimited</span>
                    </div>
                  )}
                </div>

                {(settings.mode === 'folder' || settings.mode === 'both') && (
                  <div className="space-y-2.5 pt-4 border-t border-white/15 text-xs">
                    <p className="text-[10px] tracking-[0.18em] uppercase text-white/60">
                      Per-Folder Caps
                    </p>
                    {stats.folderStats.map(({ folder, selectedCount }) => (
                      <div
                        key={folder.id}
                        className="flex items-center justify-between"
                      >
                        <span className="text-white/80">{folder.name}</span>
                        <span className="tabular-nums">
                          {selectedCount} / {settings.folderLimits[folder.id] ?? folder.selectionLimit ?? 50}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-4 border-t border-white/15 text-[11px] text-white/70 leading-relaxed">
                  Limits are enforced server-side in Supabase PostgreSQL.
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create Folder Modal */}
      <Modal
        open={createFolderOpen}
        onClose={() => setCreateFolderOpen(false)}
        title="Create Event Folder"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateFolder} className="space-y-4">
          <div>
            <label
              htmlFor="new-folder-name"
              className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
            >
              Folder Name
            </label>
            <input
              id="new-folder-name"
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="e.g., Sangeet Night or Portraits"
              className="w-full px-4 py-2.5 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateFolderOpen(false)}
              className="px-4 py-2 text-xs tracking-[0.14em] uppercase border border-[#111111] rounded-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!newFolderName.trim()}
              className="px-5 py-2 text-xs tracking-[0.14em] uppercase bg-[#111111] text-white rounded-sm disabled:opacity-40"
            >
              Create Folder
            </button>
          </div>
        </form>
      </Modal>

      {/* Rename Folder Modal */}
      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename Folder"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleRenameFolder} className="space-y-4">
          <div>
            <label
              htmlFor="rename-folder-input"
              className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
            >
              Folder Name
            </label>
            <input
              id="rename-folder-input"
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full px-4 py-2.5 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setRenameTarget(null)}
              className="px-4 py-2 text-xs tracking-[0.14em] uppercase border border-[#111111] rounded-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!renameValue.trim()}
              className="px-5 py-2 text-xs tracking-[0.14em] uppercase bg-[#111111] text-white rounded-sm disabled:opacity-40"
            >
              Save Name
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            void deleteFolder(wedding.id, deleteTarget.id).then(() =>
              showToast(`Deleted "${deleteTarget.name}" folder.`),
            );
          }
        }}
        title="Delete Event Folder?"
        message={`Deleting "${deleteTarget?.name}" will remove this folder and all photographs inside it.`}
        confirmLabel="Delete Folder"
      />

      <FolderCoverModal
        open={Boolean(coverTarget)}
        onClose={() => setCoverTarget(null)}
        folder={coverTarget}
        folderPhotos={coverTarget ? getPhotosForFolder(coverTarget.id) : []}
        onSelectCover={(folderId, url) => {
          void updateFolderCover(wedding.id, folderId, url).then(() =>
            showToast('Folder cover updated.'),
          );
        }}
      />

      <ShareGalleryModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        wedding={wedding}
      />

      <EditProjectModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        wedding={wedding}
        onSaved={() => showToast('Project details saved.')}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </DashboardLayout>
  );
};
