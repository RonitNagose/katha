import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Download,
  ExternalLink,
  FolderArchive,
  Heart,
  Lock,
  Unlock,
} from 'lucide-react';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { Lightbox } from '../../components/ui/Lightbox';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import {
  downloadSinglePhoto,
  exportAllSelectionsAsZip,
  exportFolderSelectionsAsZip,
} from '../../services/zipExport';
import type { Folder, Photo } from '../../types/gallery';
import { formatRelativeTime, getSelectionLimitSummary } from '../../utils/formatters';

export const SelectionsDashboardPage: React.FC = () => {
  const { weddingId } = useParams<{ weddingId?: string }>();
  const {
    weddings,
    getWeddingById,
    getWeddingStats,
    getSelectedPhotosForWedding,
    loadWeddingFolders,
    loadWeddingSelectedPhotos,
    reopenClientSelections,
    updateSelectionSettings,
  } = useGalleryStore();

  const [loadingDetail, setLoadingDetail] = useState(false);
  const [activeFolderFilter, setActiveFolderFilter] = useState<string>('all');
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    photos: Photo[];
    index: number;
    folderName: string;
  } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    if (!weddingId) return;
    let active = true;
    setLoadingDetail(true);
    Promise.all([
      loadWeddingFolders(weddingId),
      loadWeddingSelectedPhotos(weddingId),
    ])
      .catch((err) => {
        if (active) {
          setToast({
            id: Date.now(),
            text: err instanceof Error ? err.message : 'Unable to load selections.',
            tone: 'outline',
          });
        }
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [loadWeddingFolders, loadWeddingSelectedPhotos, weddingId]);

  const selectedWedding = weddingId ? getWeddingById(weddingId) : undefined;

  const showToast = (text: string, tone: 'dark' | 'outline' = 'dark') => {
    setToast({ id: Date.now(), text, tone });
  };

  const handleExportFolderZip = async (
    coupleName: string,
    folder: Folder,
    folderSelected: Photo[],
  ) => {
    setExportingKey(folder.id);
    try {
      await exportFolderSelectionsAsZip(coupleName, folder, folderSelected);
      showToast(`Exported ${folder.name} selections (${folderSelected.length} files) as ZIP.`);
    } catch {
      showToast('Failed to export folder ZIP.', 'outline');
    } finally {
      setExportingKey(null);
    }
  };

  const handleExportAllZip = async (
    coupleName: string,
    folders: Folder[],
    allSelected: Photo[],
  ) => {
    setExportingKey('all');
    try {
      await exportAllSelectionsAsZip(coupleName, folders, allSelected);
      showToast(`Exported all ${allSelected.length} selected photos as ZIP.`);
    } catch {
      showToast('Failed to export selections ZIP.', 'outline');
    } finally {
      setExportingKey(null);
    }
  };

  if (selectedWedding) {
    const stats = getWeddingStats(selectedWedding.id);
    const allSelected = getSelectedPhotosForWedding(selectedWedding.id);
    const folders = stats.folderStats.map((fs) => fs.folder);

    const visibleFolderStats =
      activeFolderFilter === 'all'
        ? stats.folderStats
        : stats.folderStats.filter((fs) => fs.folder.id === activeFolderFilter);

    return (
      <DashboardLayout>
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              to="/dashboard/selections"
              className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#737373] hover:text-[#111111]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Customer Selections</span>
            </Link>

            <Link
              to={`/gallery/${selectedWedding.slug}/selections`}
              className="inline-flex items-center gap-1.5 text-xs tracking-[0.14em] uppercase text-[#111111] hover:opacity-70"
            >
              <span>Client Selections View</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="p-6 sm:p-8 border border-[#E5E5E5] bg-white rounded-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <p className="text-[11px] tracking-[0.2em] uppercase text-[#737373]">
                Virtual Selection Collection · Zero Duplicate Storage
              </p>
              <h1 className="mt-2 font-serif-editorial text-4xl sm:text-5xl text-[#111111] font-normal">
                {selectedWedding.coupleName}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#737373]">
                <span className="px-2.5 py-1 bg-[#111111] text-white uppercase tracking-[0.14em] text-[10px] rounded-sm">
                  {selectedWedding.submissionStatus.replace('_', ' ')}
                </span>
                <span>{getSelectionLimitSummary(selectedWedding.selectionSettings, folders)}</span>
                <span>·</span>
                <span>Updated {formatRelativeTime(selectedWedding.lastUpdatedAt)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {selectedWedding.submissionStatus === 'submitted' && (
                <button
                  type="button"
                  onClick={() => {
                    void Promise.all([
                      reopenClientSelections(selectedWedding.id),
                      updateSelectionSettings(selectedWedding.id, {
                        ...selectedWedding.selectionSettings,
                        allowEditingAfterSubmit: true,
                      }),
                    ]).then(() =>
                      showToast('Reopened selections so client can make edits.'),
                    );
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#111111] text-[#111111] bg-white hover:bg-[#F7F7F7] text-xs tracking-[0.14em] uppercase rounded-sm"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Reopen Editing</span>
                </button>
              )}

              <button
                type="button"
                disabled={allSelected.length === 0 || exportingKey === 'all'}
                onClick={() =>
                  void handleExportAllZip(
                    selectedWedding.coupleName,
                    folders,
                    allSelected,
                  )
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] text-white hover:bg-[#2a2a2a] text-xs tracking-[0.14em] uppercase rounded-sm disabled:opacity-40"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>
                  {exportingKey === 'all'
                    ? 'Preparing ZIP...'
                    : `Export All Selections (${allSelected.length})`}
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <button
              type="button"
              onClick={() => setActiveFolderFilter('all')}
              className={`p-4 text-left border rounded-sm transition-colors ${
                activeFolderFilter === 'all'
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#111111] border-[#E5E5E5] hover:border-[#111111]'
              }`}
            >
              <p className="text-[10px] tracking-[0.16em] uppercase opacity-70">
                All Folders
              </p>
              <p className="mt-1 font-serif-editorial text-2xl">{allSelected.length}</p>
            </button>

            {stats.folderStats.map(({ folder, selectedCount }) => (
              <button
                key={folder.id}
                type="button"
                onClick={() => setActiveFolderFilter(folder.id)}
                className={`p-4 text-left border rounded-sm transition-colors ${
                  activeFolderFilter === folder.id
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#111111] border-[#E5E5E5] hover:border-[#111111]'
                }`}
              >
                <p className="text-[10px] tracking-[0.16em] uppercase opacity-70">
                  {folder.name} Selected
                </p>
                <p className="mt-1 font-serif-editorial text-2xl">{selectedCount}</p>
              </button>
            ))}
          </div>

          {loadingDetail && allSelected.length === 0 ? (
            <div className="h-48 border border-[#E5E5E5] bg-[#F7F7F7] animate-pulse rounded-sm" />
          ) : allSelected.length === 0 ? (
            <div className="py-20 text-center border border-dashed border-[#E5E5E5] rounded-sm">
              <Heart className="w-6 h-6 text-[#737373] mx-auto mb-3" />
              <p className="font-serif-editorial text-2xl text-[#111111]">
                No client selections yet
              </p>
              <p className="mt-2 text-sm text-[#737373]">
                When {selectedWedding.coupleName} mark favorites in their gallery, they will
                appear here organized by original folder.
              </p>
            </div>
          ) : (
            <div className="space-y-10">
              {visibleFolderStats.map(({ folder }) => {
                const folderSelected = allSelected.filter(
                  (p) => p.folderId === folder.id,
                );

                return (
                  <div
                    key={folder.id}
                    className="border border-[#E5E5E5] bg-white rounded-sm overflow-hidden"
                  >
                    <div className="px-5 py-4 bg-[#F7F7F7] border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h2 className="font-serif-editorial text-2xl text-[#111111]">
                          {folder.name}
                        </h2>
                        <p className="text-xs text-[#737373]">
                          {folderSelected.length} selected photograph(s)
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={
                          folderSelected.length === 0 || exportingKey === folder.id
                        }
                        onClick={() =>
                          void handleExportFolderZip(
                            selectedWedding.coupleName,
                            folder,
                            folderSelected,
                          )
                        }
                        className="inline-flex items-center gap-2 px-4 py-2 border border-[#111111] bg-white text-[#111111] hover:bg-[#111111] hover:text-white text-[11px] tracking-[0.14em] uppercase rounded-sm transition-colors disabled:opacity-35"
                      >
                        <FolderArchive className="w-3.5 h-3.5" />
                        <span>
                          {exportingKey === folder.id
                            ? 'Zipping...'
                            : `Export ${folder.name} ZIP`}
                        </span>
                      </button>
                    </div>

                    {folderSelected.length === 0 ? (
                      <div className="p-8 text-center text-xs text-[#737373]">
                        No photos selected in {folder.name}.
                      </div>
                    ) : (
                      <div className="p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                        {folderSelected.map((photo, idx) => (
                          <div
                            key={photo.id}
                            className="group border border-[#E5E5E5] rounded-sm overflow-hidden bg-white"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxState({
                                  photos: folderSelected,
                                  index: idx,
                                  folderName: folder.name,
                                })
                              }
                              className="block w-full aspect-[4/3] bg-[#F7F7F7] overflow-hidden"
                            >
                              <img
                                src={photo.url}
                                alt={photo.filename}
                                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                              />
                            </button>
                            <div className="px-3 py-2.5 flex items-center justify-between gap-2 border-t border-[#E5E5E5]">
                              <span className="text-[11px] font-mono text-[#737373] truncate">
                                {photo.filename}
                              </span>
                              <button
                                type="button"
                                onClick={() => void downloadSinglePhoto(photo)}
                                aria-label={`Download ${photo.filename}`}
                                className="p-1 text-[#737373] hover:text-[#111111]"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {lightboxState && (
          <Lightbox
            photos={lightboxState.photos}
            currentIndex={lightboxState.index}
            onClose={() => setLightboxState(null)}
            onChangeIndex={(index) =>
              setLightboxState((prev) => (prev ? { ...prev, index } : null))
            }
            onDownload={(photo) => downloadSinglePhoto(photo)}
            folderName={lightboxState.folderName}
          />
        )}

        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div className="pb-6 border-b border-[#E5E5E5]">
          <p className="text-[11px] tracking-[0.2em] uppercase text-[#737373]">
            Client Curation · Virtual Collections
          </p>
          <h1 className="mt-1 font-serif-editorial text-4xl text-[#111111] font-normal">
            Customer Selections
          </h1>
          <p className="mt-1.5 text-xs text-[#737373]">
            Review selected photographs per wedding, track submission status, and export
            ZIP archives by event folder without duplicating master files.
          </p>
        </div>

        {weddings.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-[#E5E5E5] rounded-sm text-sm text-[#737373]">
            No weddings found yet. Create a wedding project to begin tracking client selections.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {weddings.map((wedding) => {
              const stats = getWeddingStats(wedding.id);
              const folders = stats.folderStats.map((fs) => fs.folder);
              return (
                <div
                  key={wedding.id}
                  className="border border-[#E5E5E5] hover:border-[#111111] transition-colors bg-white rounded-sm p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                >
                  <div className="flex items-center gap-4">
                    <img
                      src={wedding.coverImage}
                      alt={wedding.coupleName}
                      className="w-20 h-16 object-cover rounded-sm border border-[#E5E5E5] shrink-0"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                          to={`/dashboard/selections/${wedding.id}`}
                          className="font-serif-editorial text-3xl text-[#111111] hover:underline"
                        >
                          {wedding.coupleName}
                        </Link>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] tracking-[0.14em] uppercase rounded-sm border ${
                            wedding.submissionStatus === 'submitted'
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-[#F7F7F7] text-[#111111] border-[#E5E5E5]'
                          }`}
                        >
                          {wedding.submissionStatus === 'submitted' && (
                            <Lock className="w-2.5 h-2.5" />
                          )}
                          <span>{wedding.submissionStatus.replace('_', ' ')}</span>
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#737373]">
                        {getSelectionLimitSummary(wedding.selectionSettings, folders)} ·
                        Last updated {formatRelativeTime(wedding.lastUpdatedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right mr-2">
                      <p className="text-[10px] uppercase tracking-wider text-[#737373]">
                        Total Selected
                      </p>
                      <p className="font-serif-editorial text-2xl text-[#111111] tabular-nums">
                        {stats.totalSelected}
                      </p>
                    </div>

                    <Link
                      to={`/dashboard/selections/${wedding.id}`}
                      className="px-4 py-2.5 bg-[#111111] text-white hover:bg-[#2a2a2a] text-xs tracking-[0.14em] uppercase rounded-sm transition-colors"
                    >
                      Open Selections
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </DashboardLayout>
  );
};
