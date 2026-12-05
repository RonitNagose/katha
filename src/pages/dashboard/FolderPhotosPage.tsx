import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckSquare,
  Download,
  FolderArchive,
  Heart,
  LayoutGrid,
  List,
  Search,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Lightbox } from '../../components/ui/Lightbox';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import {
  downloadSinglePhoto,
  exportFolderSelectionsAsZip,
} from '../../services/zipExport';
import type { Photo } from '../../types/gallery';
import { formatBytes, formatDisplayDate } from '../../utils/formatters';

type SortOption = 'date_desc' | 'date_asc' | 'name_asc' | 'name_desc';

export const FolderPhotosPage: React.FC = () => {
  const { id, folderId } = useParams<{ id: string; folderId: string }>();
  const {
    getWeddingById,
    getFoldersForWedding,
    getPhotosForFolder,
    loadWeddingFolders,
    loadFolderPhotos,
    deletePhotos,
  } = useGalleryStore();

  const PAGE_SIZE = 120;
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectionFilter, setSelectionFilter] = useState<'all' | 'selected' | 'unselected'>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('date_desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [exportingFolder, setExportingFolder] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [singleDeleteTarget, setSingleDeleteTarget] = useState<Photo | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    if (!id || !folderId) return;
    let active = true;
    setLoading(true);
    Promise.all([
      loadWeddingFolders(id),
      loadFolderPhotos(folderId, { limit: PAGE_SIZE, offset: 0, append: false }),
    ])
      .then(([, loadedPhotos]) => {
        if (active) setHasMore(loadedPhotos.length === PAGE_SIZE);
      })
      .catch((err) => {
        if (active) {
          setToast({
            id: Date.now(),
            text: err instanceof Error ? err.message : 'Unable to load folder photos.',
            tone: 'outline',
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [folderId, id, loadFolderPhotos, loadWeddingFolders]);

  const handleLoadMore = async () => {
    if (!folderId || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const next = await loadFolderPhotos(folderId, {
        limit: PAGE_SIZE,
        offset: rawPhotos.length,
        append: true,
      });
      setHasMore(next.length === PAGE_SIZE);
    } catch (err) {
      setToast({
        id: Date.now(),
        text: err instanceof Error ? err.message : 'Unable to load more photos.',
        tone: 'outline',
      });
    } finally {
      setLoadingMore(false);
    }
  };

  const wedding = id ? getWeddingById(id) : undefined;
  const folder = wedding
    ? getFoldersForWedding(wedding.id).find((f) => f.id === folderId)
    : undefined;
  const rawPhotos = folder ? getPhotosForFolder(folder.id) : [];
  const clientSelectedPhotos = useMemo(
    () => rawPhotos.filter((p) => p.selected),
    [rawPhotos],
  );

  const filteredPhotos = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rawPhotos.filter((p) => {
      if (selectionFilter === 'selected' && !p.selected) return false;
      if (selectionFilter === 'unselected' && p.selected) return false;
      if (q && !p.filename.toLowerCase().includes(q)) return false;
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'date_desc') {
        return new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime();
      }
      if (sortBy === 'date_asc') {
        return new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime();
      }
      if (sortBy === 'name_asc') {
        return a.filename.localeCompare(b.filename);
      }
      return b.filename.localeCompare(a.filename);
    });
    return list;
  }, [rawPhotos, search, selectionFilter, sortBy]);

  if (!wedding || !folder) {
    return (
      <DashboardLayout>
        <div className="py-24 text-center">
          <h1 className="font-serif-editorial text-4xl text-[#111111]">
            {loading ? 'Loading Folder...' : 'Folder Not Found'}
          </h1>
          {!loading && (
            <Link
              to="/dashboard/weddings"
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] text-white text-xs tracking-[0.14em] uppercase rounded-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Weddings</span>
            </Link>
          )}
        </div>
      </DashboardLayout>
    );
  }

  const toggleSelect = (photoId: string) => {
    setSelectedIds((prev) =>
      prev.includes(photoId) ? prev.filter((x) => x !== photoId) : [...prev, photoId],
    );
  };

  const allChecked =
    filteredPhotos.length > 0 &&
    filteredPhotos.every((p) => selectedIds.includes(p.id));

  const handleToggleAll = () => {
    if (allChecked) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredPhotos.map((p) => p.id));
    }
  };

  const handleDownload = async (photo: Photo) => {
    try {
      await downloadSinglePhoto(photo);
      setToast({ id: Date.now(), text: `Downloading ${photo.filename}`, tone: 'dark' });
    } catch {
      setToast({ id: Date.now(), text: 'Unable to download photograph.', tone: 'outline' });
    }
  };

  const handleDownloadSelectedFolder = async () => {
    if (clientSelectedPhotos.length === 0) return;
    setExportingFolder(true);
    try {
      await exportFolderSelectionsAsZip(
        wedding.coupleName,
        folder,
        clientSelectedPhotos,
      );
      setToast({
        id: Date.now(),
        text: `Downloaded ${clientSelectedPhotos.length} selected photo(s) in ${folder.name} folder (.zip).`,
        tone: 'dark',
      });
    } catch {
      setToast({
        id: Date.now(),
        text: 'Unable to export selected photos folder.',
        tone: 'outline',
      });
    } finally {
      setExportingFolder(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E5E5E5]">
          <div>
            <Link
              to={`/dashboard/weddings/${wedding.id}`}
              className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#737373] hover:text-[#111111]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{wedding.coupleName}</span>
            </Link>
            <h1 className="mt-2 font-serif-editorial text-4xl text-[#111111] font-normal">
              {folder.name}
            </h1>
            <p className="mt-1 text-xs text-[#737373]">
              {rawPhotos.length} photos · {rawPhotos.filter((p) => p.selected).length}{' '}
              client selected
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={clientSelectedPhotos.length === 0 || exportingFolder}
              onClick={() => void handleDownloadSelectedFolder()}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#111111] text-[#111111] bg-white hover:bg-[#111111] hover:text-white text-xs tracking-[0.14em] uppercase rounded-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <FolderArchive className="w-3.5 h-3.5" />
              <span>
                {exportingFolder
                  ? 'Preparing Folder...'
                  : `Download Selected Folder (${clientSelectedPhotos.length})`}
              </span>
            </button>

            <Link
              to={`/dashboard/upload?weddingId=${wedding.id}&folderId=${folder.id}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] text-white text-xs tracking-[0.14em] uppercase hover:bg-[#2a2a2a] rounded-sm"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload to {folder.name}</span>
            </Link>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
            <div className="inline-flex items-center border border-[#E5E5E5] rounded-sm p-0.5 bg-white">
              {(['all', 'selected', 'unselected'] as const).map((tab) => {
                const count =
                  tab === 'all'
                    ? rawPhotos.length
                    : tab === 'selected'
                      ? clientSelectedPhotos.length
                      : rawPhotos.length - clientSelectedPhotos.length;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setSelectionFilter(tab)}
                    className={`px-3 py-1.5 text-[11px] tracking-[0.12em] uppercase rounded-sm transition-colors ${
                      selectionFilter === tab
                        ? 'bg-[#111111] text-white'
                        : 'text-[#737373] hover:text-[#111111]'
                    }`}
                  >
                    {tab === 'selected' ? `Selected (${count})` : `${tab} (${count})`}
                  </button>
                );
              })}
            </div>

            <div className="relative max-w-xs w-full">
              <Search className="w-4 h-4 text-[#737373] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search filename..."
                className="w-full pl-10 pr-4 py-2 text-xs bg-white border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort photos"
              className="px-3.5 py-2 text-xs bg-white border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
            >
              <option value="date_desc">Upload Date (Newest)</option>
              <option value="date_asc">Upload Date (Oldest)</option>
              <option value="name_asc">Filename (A–Z)</option>
              <option value="name_desc">Filename (Z–A)</option>
            </select>

            <button
              type="button"
              onClick={handleToggleAll}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs border border-[#E5E5E5] hover:border-[#111111] rounded-sm bg-white"
            >
              {allChecked ? (
                <CheckSquare className="w-3.5 h-3.5" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
              <span>{allChecked ? 'Clear Selection' : 'Select All'}</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmBulkDelete(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#111111] text-white text-xs tracking-[0.12em] uppercase rounded-sm"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete ({selectedIds.length})</span>
              </button>
            )}

            <div className="inline-flex border border-[#E5E5E5] rounded-sm p-0.5 bg-white">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`p-1.5 rounded-sm ${
                  viewMode === 'grid'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#737373] hover:text-[#111111]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`p-1.5 rounded-sm ${
                  viewMode === 'list'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#737373] hover:text-[#111111]'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Loading / Empty / Grid */}
        {loading && rawPhotos.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="aspect-[4/3] bg-[#F7F7F7] border border-[#E5E5E5] animate-pulse rounded-sm" />
            ))}
          </div>
        ) : filteredPhotos.length === 0 ? (
          <div className="py-20 text-center border border-dashed border-[#E5E5E5] rounded-sm">
            <p className="font-serif-editorial text-2xl text-[#111111]">
              {search
                ? 'No matching photographs'
                : selectionFilter === 'selected'
                  ? `No client-selected photographs in ${folder.name}`
                  : selectionFilter === 'unselected'
                    ? `All photographs in ${folder.name} are selected`
                    : `No photographs in ${folder.name}`}
            </p>
            <p className="mt-2 text-sm text-[#737373]">
              {search
                ? 'Try clearing your filename search.'
                : selectionFilter !== 'all'
                  ? 'Switch to All to view every photograph in this folder.'
                  : 'Upload wedding photo metadata into this folder.'}
            </p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredPhotos.map((photo, index) => {
              const checked = selectedIds.includes(photo.id);
              return (
                <div
                  key={photo.id}
                  className={`border rounded-sm overflow-hidden bg-white transition-colors ${
                    checked ? 'border-[#111111]' : 'border-[#E5E5E5]'
                  }`}
                >
                  <div className="relative aspect-[4/3] bg-[#F7F7F7] overflow-hidden group">
                    <button
                      type="button"
                      onClick={() => setViewerIndex(index)}
                      className="block w-full h-full"
                    >
                      <img
                        src={photo.thumbUrl || photo.url}
                        alt={photo.filename}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleSelect(photo.id)}
                      aria-label={`Select ${photo.filename} for bulk action`}
                      className={`absolute top-2.5 left-2.5 w-7 h-7 rounded-sm border flex items-center justify-center transition-colors ${
                        checked
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-white/90 text-[#111111] border-[#E5E5E5]'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-3.5 h-3.5" />
                      ) : (
                        <Square className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {photo.selected && (
                      <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 bg-[#111111] text-white text-[10px] tracking-wider uppercase rounded-sm">
                        <Heart className="w-2.5 h-2.5" fill="#FFFFFF" />
                        <span>Client Pick</span>
                      </span>
                    )}
                  </div>

                  <div className="p-3.5 space-y-2 border-t border-[#E5E5E5]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-mono text-[#111111] truncate">
                        {photo.filename}
                      </p>
                      <span className="text-[11px] text-[#737373] shrink-0">
                        {formatBytes(photo.sizeBytes)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#737373]">
                      <span>{formatDisplayDate(photo.uploadedAt)}</span>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => void handleDownload(photo)}
                          aria-label={`Download ${photo.filename}`}
                          className="hover:text-[#111111]"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSingleDeleteTarget(photo)}
                          aria-label={`Delete ${photo.filename}`}
                          className="hover:text-[#111111]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="border border-[#E5E5E5] rounded-sm overflow-x-auto bg-white">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-[#E5E5E5] bg-[#F7F7F7] text-[10px] tracking-[0.16em] uppercase text-[#737373]">
                  <th className="py-3 px-4 w-10"></th>
                  <th className="py-3 px-4 font-medium">Photograph</th>
                  <th className="py-3 px-4 font-medium">Upload Date</th>
                  <th className="py-3 px-4 font-medium">File Size</th>
                  <th className="py-3 px-4 font-medium">Client Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5] text-xs">
                {filteredPhotos.map((photo, index) => {
                  const checked = selectedIds.includes(photo.id);
                  return (
                    <tr key={photo.id} className="hover:bg-[#F7F7F7]/60">
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(photo.id)}
                          aria-label={`Select ${photo.filename}`}
                          className="w-4 h-4 accent-[#111111]"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setViewerIndex(index)}
                          className="flex items-center gap-3 text-left group"
                        >
                          <img
                            src={photo.thumbUrl || photo.url}
                            alt={photo.filename}
                            loading="lazy"
                            className="w-12 h-9 object-cover rounded-sm border border-[#E5E5E5]"
                          />
                          <span className="font-mono text-[#111111] group-hover:underline">
                            {photo.filename}
                          </span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-[#737373]">
                        {formatDisplayDate(photo.uploadedAt)}
                      </td>
                      <td className="py-3 px-4 text-[#737373] tabular-nums">
                        {formatBytes(photo.sizeBytes)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] tracking-[0.12em] uppercase rounded-sm border ${
                            photo.selected
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-white text-[#737373] border-[#E5E5E5]'
                          }`}
                        >
                          {photo.selected ? 'Selected' : 'Unselected'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => void handleDownload(photo)}
                            aria-label={`Download ${photo.filename}`}
                            className="p-1 text-[#737373] hover:text-[#111111]"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSingleDeleteTarget(photo)}
                            aria-label={`Delete ${photo.filename}`}
                            className="p-1 text-[#737373] hover:text-[#111111]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {hasMore && !loading && (
          <div className="pt-4 flex justify-center">
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void handleLoadMore()}
              className="px-6 py-2.5 border border-[#111111] bg-white hover:bg-[#F7F7F7] text-xs tracking-[0.16em] uppercase rounded-sm disabled:opacity-50"
            >
              {loadingMore ? 'Loading More...' : 'Load More Photographs'}
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmBulkDelete}
        onClose={() => setConfirmBulkDelete(false)}
        onConfirm={() => {
          const count = selectedIds.length;
          void deletePhotos(wedding.id, folder.id, selectedIds).then(() => {
            setSelectedIds([]);
            setToast({
              id: Date.now(),
              text: `Deleted ${count} photographs.`,
              tone: 'dark',
            });
          });
        }}
        title="Delete Selected Photographs?"
        message={`Permanently delete ${selectedIds.length} selected photograph(s) from ${folder.name}?`}
        confirmLabel="Delete Photos"
      />

      <ConfirmDialog
        open={Boolean(singleDeleteTarget)}
        onClose={() => setSingleDeleteTarget(null)}
        onConfirm={() => {
          if (singleDeleteTarget) {
            const target = singleDeleteTarget;
            void deletePhotos(wedding.id, folder.id, [target.id]).then(() => {
              setSelectedIds((prev) => prev.filter((x) => x !== target.id));
              setToast({
                id: Date.now(),
                text: `Deleted ${target.filename}.`,
                tone: 'dark',
              });
            });
          }
        }}
        title="Delete Photograph?"
        message={`Permanently remove "${singleDeleteTarget?.filename}" from ${folder.name}?`}
        confirmLabel="Delete"
      />

      {viewerIndex !== null && (
        <Lightbox
          photos={filteredPhotos}
          currentIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onChangeIndex={setViewerIndex}
          onDownload={handleDownload}
          folderName={folder.name}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </DashboardLayout>
  );
};
