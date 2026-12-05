import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FolderOpen,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import { CURATED_SAMPLE_BATCH } from '../../data/mockWeddings';
import type { UploadQueueItem } from '../../types/gallery';
import { formatBytes } from '../../utils/formatters';

export const UploadPhotosPage: React.FC = () => {
  const { weddings, getFoldersForWedding, loadWeddingFolders, addPhotosToFolder } =
    useGalleryStore();
  const [searchParams] = useSearchParams();

  const initialWeddingId = searchParams.get('weddingId') || weddings[0]?.id || '';
  const [selectedWeddingId, setSelectedWeddingId] = useState(initialWeddingId);

  useEffect(() => {
    if (!selectedWeddingId && weddings[0]?.id) {
      setSelectedWeddingId(weddings[0].id);
    }
  }, [selectedWeddingId, weddings]);

  useEffect(() => {
    if (!selectedWeddingId) return;
    void loadWeddingFolders(selectedWeddingId);
  }, [loadWeddingFolders, selectedWeddingId]);

  const folders = useMemo(
    () => (selectedWeddingId ? getFoldersForWedding(selectedWeddingId) : []),
    [getFoldersForWedding, selectedWeddingId],
  );

  const initialFolderId = searchParams.get('folderId') || folders[0]?.id || '';
  const [selectedFolderId, setSelectedFolderId] = useState(initialFolderId);

  useEffect(() => {
    if (!folders.some((f) => f.id === selectedFolderId)) {
      setSelectedFolderId(folders[0]?.id || '');
    }
  }, [folders, selectedFolderId]);

  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploadingActive, setIsUploadingActive] = useState(false);
  const [simulateNextError, setSimulateNextError] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const committedIdsRef = useRef<Set<string>>(new Set());

  const targetWedding = weddings.find((w) => w.id === selectedWeddingId);
  const targetFolder = folders.find((f) => f.id === selectedFolderId);

  const enqueueFiles = (fileList: FileList | File[]) => {
    if (!selectedWeddingId || !selectedFolderId) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setToast({
        id: Date.now(),
        text: 'Please choose image files (JPG, PNG, WebP).',
        tone: 'outline',
      });
      return;
    }

    const items: UploadQueueItem[] = files.map((file, idx) => {
      const displaySize = Math.max(file.size, 18_500_000);
      const totalParts = Math.max(4, Math.ceil(displaySize / (8 * 1024 * 1024)));
      // Never store raw binary bytes or blob: URLs in PostgreSQL; use curated reference until R2 is integrated.
      const fallbackReference =
        CURATED_SAMPLE_BATCH[idx % CURATED_SAMPLE_BATCH.length]?.url ||
        '/images/wedding-1.jpg';
      return {
        id: `up-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        weddingId: selectedWeddingId,
        folderId: selectedFolderId,
        filename: file.name,
        sizeBytes: file.size,
        progress: 0,
        totalParts,
        completedParts: 0,
        speedMbps: 42 + Math.round(Math.random() * 24),
        status: 'queued',
        previewUrl: URL.createObjectURL(file),
        metadataUrl: fallbackReference,
        width: 1600,
        height: 1067,
        simulateFailure: simulateNextError && idx === 0,
      };
    });

    if (simulateNextError) setSimulateNextError(false);
    setQueue((prev) => [...prev, ...items]);
  };

  const enqueueSampleBatch = () => {
    if (!selectedWeddingId || !selectedFolderId) return;
    const items: UploadQueueItem[] = CURATED_SAMPLE_BATCH.map((sample, idx) => {
      const totalParts = Math.max(5, Math.ceil(sample.sizeBytes / (6 * 1024 * 1024)));
      return {
        id: `up-sample-${Date.now()}-${idx}`,
        weddingId: selectedWeddingId,
        folderId: selectedFolderId,
        filename: `${targetFolder?.name.toUpperCase() ?? 'EVENT'}_${sample.filename}`,
        sizeBytes: sample.sizeBytes,
        progress: 0,
        totalParts,
        completedParts: 0,
        speedMbps: 48 + idx * 6,
        status: 'queued',
        previewUrl: sample.url,
        metadataUrl: sample.url,
        width: sample.width,
        height: sample.height,
        simulateFailure: simulateNextError && idx === 1,
      };
    });

    if (simulateNextError) setSimulateNextError(false);
    setQueue((prev) => [...prev, ...items]);
    setToast({
      id: Date.now(),
      text: `Added ${items.length} high-res wedding masters to upload queue.`,
      tone: 'dark',
    });
  };

  const handleStartUpload = () => {
    setQueue((prev) =>
      prev.map((item) =>
        item.status === 'queued' || item.status === 'paused'
          ? { ...item, status: 'uploading', errorMessage: undefined }
          : item,
      ),
    );
    setIsUploadingActive(true);
  };

  const handlePauseAll = () => {
    setIsUploadingActive(false);
    setQueue((prev) =>
      prev.map((item) =>
        item.status === 'uploading' ? { ...item, status: 'paused' } : item,
      ),
    );
  };

  const handleRetryFailed = () => {
    setQueue((prev) =>
      prev.map((item) =>
        item.status === 'failed'
          ? {
              ...item,
              status: 'uploading',
              simulateFailure: false,
              errorMessage: undefined,
            }
          : item,
      ),
    );
    setIsUploadingActive(true);
  };

  const handleRetryItem = (id: string) => {
    setQueue((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: 'uploading',
              simulateFailure: false,
              errorMessage: undefined,
            }
          : item,
      ),
    );
    setIsUploadingActive(true);
  };

  const handlePauseOrResumeItem = (id: string) => {
    setQueue((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (item.status === 'uploading') return { ...item, status: 'paused' };
        if (item.status === 'paused' || item.status === 'queued') {
          setIsUploadingActive(true);
          return { ...item, status: 'uploading' };
        }
        return item;
      }),
    );
  };

  const handleCancelOrRemove = (id: string) => {
    setQueue((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target && (target.status === 'queued' || target.status === 'cancelled')) {
        return prev.filter((item) => item.id !== id);
      }
      return prev.map((item) =>
        item.id === id ? { ...item, status: 'cancelled' } : item,
      );
    });
  };

  useEffect(() => {
    if (!isUploadingActive) return;

    const timer = window.setInterval(() => {
      setQueue((prev) => {
        let stillUploading = false;
        const next = prev.map((item) => {
          if (item.status !== 'uploading') return item;
          stillUploading = true;

          const increment = 14 + Math.random() * 14;
          const nextProgress = Math.min(100, Math.round(item.progress + increment));
          const completedParts = Math.min(
            item.totalParts,
            Math.floor((nextProgress / 100) * item.totalParts),
          );

          if (item.simulateFailure && nextProgress >= 45) {
            return {
              ...item,
              status: 'failed' as const,
              progress: 45,
              completedParts: Math.floor(item.totalParts * 0.45),
              errorMessage: `Part ${Math.ceil(item.totalParts * 0.45)}/${item.totalParts} timed out. Saved state — ready to resume.`,
            };
          }

          if (nextProgress >= 100) {
            return {
              ...item,
              progress: 100,
              completedParts: item.totalParts,
              status: 'completed' as const,
            };
          }

          return {
            ...item,
            progress: nextProgress,
            completedParts,
          };
        });

        if (!stillUploading) {
          setIsUploadingActive(false);
        }
        return next;
      });
    }, 450);

    return () => window.clearInterval(timer);
  }, [isUploadingActive]);

  // Persist completed photo metadata to Supabase PostgreSQL
  useEffect(() => {
    const newlyCompleted = queue.filter(
      (item) => item.status === 'completed' && !committedIdsRef.current.has(item.id),
    );
    if (newlyCompleted.length === 0) return;

    const grouped = new Map<string, UploadQueueItem[]>();
    newlyCompleted.forEach((item) => {
      committedIdsRef.current.add(item.id);
      const key = `${item.weddingId}::${item.folderId}`;
      grouped.set(key, [...(grouped.get(key) ?? []), item]);
    });

    grouped.forEach((items, key) => {
      const [wId, fId] = key.split('::');
      void addPhotosToFolder(
        wId,
        fId,
        items.map((item) => ({
          filename: item.filename,
          url: item.metadataUrl,
          sizeBytes: item.sizeBytes,
          width: item.width,
          height: item.height,
          r2ObjectKey: `${wId}/${fId}/${item.filename}`,
        })),
      ).catch((err) => {
        setToast({
          id: Date.now(),
          text: err instanceof Error ? err.message : 'Failed to save photo metadata.',
          tone: 'outline',
        });
      });
    });
  }, [addPhotosToFolder, queue]);

  const queuedCount = queue.filter((q) => q.status === 'queued').length;
  const uploadingCount = queue.filter((q) => q.status === 'uploading').length;
  const pausedCount = queue.filter((q) => q.status === 'paused').length;
  const completedCount = queue.filter((q) => q.status === 'completed').length;
  const failedCount = queue.filter((q) => q.status === 'failed').length;
  const totalQueuedBytes = queue
    .filter((q) => q.status !== 'cancelled')
    .reduce((acc, q) => acc + q.sizeBytes, 0);

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E5E5E5]">
          <div>
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#737373]">
              Multipart Queue · Supabase Metadata Persistence
            </p>
            <h1 className="mt-1 font-serif-editorial text-4xl text-[#111111] font-normal">
              Upload Photos
            </h1>
            <p className="mt-1.5 text-xs text-[#737373]">
              Saves photo metadata records directly to PostgreSQL; binary object storage
              will connect to Cloudflare R2 in the next phase.
            </p>
          </div>

          {targetWedding && targetFolder && (
            <Link
              to={`/dashboard/weddings/${targetWedding.id}/folders/${targetFolder.id}`}
              className="inline-flex items-center gap-2 text-xs tracking-[0.14em] uppercase text-[#111111] border-b border-[#111111] pb-0.5 self-start sm:self-auto"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Open {targetFolder.name} Folder</span>
            </Link>
          )}
        </div>

        {/* Destination Selector */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5 bg-[#F7F7F7] border border-[#E5E5E5] rounded-sm">
          <div>
            <label
              htmlFor="dest-wedding"
              className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
            >
              Destination Wedding
            </label>
            <select
              id="dest-wedding"
              value={selectedWeddingId}
              onChange={(e) => setSelectedWeddingId(e.target.value)}
              className="w-full px-4 py-2.5 text-sm bg-white border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
            >
              {weddings.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.coupleName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="dest-folder"
              className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
            >
              Destination Event Folder
            </label>
            <select
              id="dest-folder"
              value={selectedFolderId}
              onChange={(e) => setSelectedFolderId(e.target.value)}
              className="w-full px-4 py-2.5 text-sm bg-white border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
            >
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Drag & Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files) enqueueFiles(e.dataTransfer.files);
          }}
          className={`border border-dashed rounded-sm p-10 sm:p-14 text-center transition-colors ${
            isDragging
              ? 'border-[#111111] bg-[#F7F7F7]'
              : 'border-[#E5E5E5] bg-white hover:border-[#111111]'
          }`}
        >
          <div className="mx-auto w-12 h-12 rounded-full border border-[#E5E5E5] flex items-center justify-center mb-4">
            <UploadCloud className="w-5 h-5 text-[#111111]" />
          </div>
          <h2 className="font-serif-editorial text-3xl text-[#111111] font-normal">
            Drop wedding photographs here
          </h2>
          <p className="mt-2 text-xs text-[#737373] max-w-md mx-auto leading-relaxed">
            Queue JPG, PNG, or WebP masters to register metadata in Supabase. Binary
            transfers remain simulated until Cloudflare R2 presigned uploads are enabled.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <label className="inline-flex items-center gap-2 px-5 py-3 bg-[#111111] text-white text-xs tracking-[0.16em] uppercase hover:bg-[#2a2a2a] transition-colors rounded-sm cursor-pointer">
              <span>Select Photos</span>
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={(e) => {
                  if (e.target.files) enqueueFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={enqueueSampleBatch}
              disabled={!selectedWeddingId || !selectedFolderId}
              className="inline-flex items-center gap-2 px-5 py-3 border border-[#111111] text-[#111111] bg-white hover:bg-[#F7F7F7] text-xs tracking-[0.14em] uppercase rounded-sm transition-colors disabled:opacity-40"
            >
              <span>Queue Sample Wedding Batch</span>
            </button>
          </div>

          <div className="mt-5 flex items-center justify-center">
            <label className="inline-flex items-center gap-2 text-[11px] text-[#737373] cursor-pointer">
              <input
                type="checkbox"
                checked={simulateNextError}
                onChange={(e) => setSimulateNextError(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#111111]"
              />
              <span>Simulate a chunk interruption on next batch (for testing retry)</span>
            </label>
          </div>
        </div>

        {/* Upload Queue */}
        <div className="border border-[#E5E5E5] bg-white rounded-sm">
          <div className="px-5 py-4 border-b border-[#E5E5E5] bg-[#F7F7F7] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="font-medium text-[#111111] uppercase tracking-[0.14em]">
                Upload Queue ({queue.length})
              </span>
              <span className="text-[#737373]">
                {formatBytes(totalQueuedBytes)} total · {completedCount} completed ·{' '}
                {failedCount} failed
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {failedCount > 0 && (
                <button
                  type="button"
                  onClick={handleRetryFailed}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#111111] text-[#111111] bg-white hover:bg-[#F7F7F7] text-[11px] tracking-[0.12em] uppercase rounded-sm"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry Failed ({failedCount})</span>
                </button>
              )}

              {uploadingCount > 0 ? (
                <button
                  type="button"
                  onClick={handlePauseAll}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#111111] text-[#111111] bg-white text-[11px] tracking-[0.12em] uppercase rounded-sm"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause Upload</span>
                </button>
              ) : (
                (queuedCount > 0 || pausedCount > 0) && (
                  <button
                    type="button"
                    onClick={handleStartUpload}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] text-white text-[11px] tracking-[0.14em] uppercase rounded-sm hover:bg-[#2a2a2a]"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>
                      {pausedCount > 0 && queuedCount === 0
                        ? 'Resume Upload'
                        : `Start Upload (${queuedCount + pausedCount})`}
                    </span>
                  </button>
                )
              )}

              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setQueue((prev) =>
                      prev.filter((item) => item.status !== 'completed'),
                    )
                  }
                  className="px-3 py-2 text-[11px] tracking-[0.12em] uppercase text-[#737373] hover:text-[#111111]"
                >
                  Clear Completed
                </button>
              )}
            </div>
          </div>

          {queue.length === 0 ? (
            <div className="py-14 px-6 text-center text-xs text-[#737373]">
              No files in the upload queue yet.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E5E5]">
              {queue.map((item) => {
                const folderName =
                  getFoldersForWedding(item.weddingId).find(
                    (f) => f.id === item.folderId,
                  )?.name ?? 'Folder';
                return (
                  <div
                    key={item.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <img
                        src={item.previewUrl}
                        alt={item.filename}
                        className="w-12 h-10 object-cover rounded-sm border border-[#E5E5E5] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-mono text-[#111111] truncate">
                            {item.filename}
                          </p>
                          <span className="text-[10px] tracking-[0.12em] uppercase px-2 py-0.5 bg-[#F7F7F7] border border-[#E5E5E5] text-[#737373] rounded-sm shrink-0">
                            {folderName}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#737373]">
                          <span>{formatBytes(item.sizeBytes)}</span>
                          <span>
                            Part {item.completedParts}/{item.totalParts}
                          </span>
                          {item.status === 'uploading' && (
                            <span>{item.speedMbps} MB/s · Resumable</span>
                          )}
                          {item.status === 'completed' && (
                            <span className="inline-flex items-center gap-1 text-[#111111] font-medium">
                              <CheckCircle2 className="w-3 h-3" />
                              Saved to Supabase
                            </span>
                          )}
                          {item.status === 'failed' && (
                            <span className="inline-flex items-center gap-1 text-[#111111]">
                              <AlertCircle className="w-3 h-3" />
                              {item.errorMessage || 'Upload interrupted'}
                            </span>
                          )}
                          {item.status === 'cancelled' && <span>Cancelled</span>}
                          {item.status === 'paused' && <span>Paused</span>}
                          {item.status === 'queued' && <span>Ready to upload</span>}
                        </div>

                        <div className="mt-2 w-full max-w-md h-1 bg-[#E5E5E5] overflow-hidden rounded-full">
                          <div
                            className={`h-full transition-all duration-300 ${
                              item.status === 'cancelled'
                                ? 'bg-[#737373]'
                                : 'bg-[#111111]'
                            }`}
                            style={{ width: `${item.progress}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <span className="text-xs tabular-nums text-[#737373] w-10 text-right">
                        {item.progress}%
                      </span>

                      {(item.status === 'uploading' || item.status === 'paused') && (
                        <button
                          type="button"
                          onClick={() => handlePauseOrResumeItem(item.id)}
                          aria-label={
                            item.status === 'uploading' ? 'Pause upload' : 'Resume upload'
                          }
                          className="p-2 border border-[#E5E5E5] hover:border-[#111111] rounded-sm"
                        >
                          {item.status === 'uploading' ? (
                            <Pause className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}

                      {item.status === 'failed' && (
                        <button
                          type="button"
                          onClick={() => handleRetryItem(item.id)}
                          aria-label="Retry failed upload"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#111111] text-[10px] tracking-wider uppercase rounded-sm"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Retry</span>
                        </button>
                      )}

                      {item.status !== 'completed' && item.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => handleCancelOrRemove(item.id)}
                          aria-label={
                            item.status === 'queued' ? 'Remove from queue' : 'Cancel upload'
                          }
                          className="p-2 border border-[#E5E5E5] hover:border-[#111111] text-[#737373] hover:text-[#111111] rounded-sm"
                        >
                          {item.status === 'queued' ? (
                            <Trash2 className="w-3.5 h-3.5" />
                          ) : (
                            <X className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {completedCount > 0 && targetWedding && targetFolder && (
          <div className="p-5 border border-[#111111] bg-[#111111] text-white rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs tracking-[0.14em] uppercase text-white/75">
                Upload Sync Complete
              </p>
              <p className="mt-1 text-sm">
                {completedCount} photograph(s) saved to {targetWedding.coupleName} →{' '}
                {targetFolder.name}.
              </p>
            </div>
            <Link
              to={`/dashboard/weddings/${targetWedding.id}/folders/${targetFolder.id}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-[#111111] text-xs tracking-[0.14em] uppercase rounded-sm shrink-0"
            >
              <span>View Folder Photos</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </DashboardLayout>
  );
};
