import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Heart, Lock } from 'lucide-react';
import { CustomerLayout } from '../../components/gallery/CustomerLayout';
import {
  GalleryGuard,
  type UnlockedGalleryContext,
} from '../../components/gallery/GalleryGuard';
import { PhotoCard } from '../../components/gallery/PhotoCard';
import { Lightbox } from '../../components/ui/Lightbox';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import type { Photo } from '../../types/gallery';
import { canClientEditSelections } from '../../utils/formatters';

interface FolderInnerProps {
  ctx: UnlockedGalleryContext;
  folderId: string | undefined;
}

const CustomerFolderContent: React.FC<FolderInnerProps> = ({ ctx, folderId }) => {
  const { wedding, folderStats, totalSelected, applyServerCounts } = ctx;
  const { loadCustomerFolderPhotos, customerSetPhotoSelection } = useGalleryStore();

  const PAGE_SIZE = 120;
  const [folderPhotos, setFolderPhotos] = useState<Photo[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [filter, setFilter] = useState<'all' | 'selected' | 'unselected'>('all');
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const allFolders = folderStats.map((fs) => fs.folder);
  const folder = allFolders.find((f) => f.id === folderId);
  const canEdit = canClientEditSelections(wedding);

  useEffect(() => {
    if (!folder) {
      setLoadingPhotos(false);
      return;
    }
    let active = true;
    setLoadingPhotos(true);
    loadCustomerFolderPhotos(wedding.slug, wedding.id, folder.id, PAGE_SIZE, 0)
      .then((list) => {
        if (active) {
          setFolderPhotos(list);
          setHasMore(list.length === PAGE_SIZE);
        }
      })
      .catch((err) => {
        if (active) {
          setToast({
            id: Date.now(),
            text: err instanceof Error ? err.message : 'Unable to load photographs.',
            tone: 'outline',
          });
        }
      })
      .finally(() => {
        if (active) setLoadingPhotos(false);
      });
    return () => {
      active = false;
    };
  }, [folder, loadCustomerFolderPhotos, wedding.id, wedding.slug]);

  const handleLoadMore = useCallback(async () => {
    if (!folder || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const next = await loadCustomerFolderPhotos(
        wedding.slug,
        wedding.id,
        folder.id,
        PAGE_SIZE,
        folderPhotos.length,
      );
      setFolderPhotos((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...next.filter((p) => !seen.has(p.id))];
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
  }, [folder, folderPhotos.length, hasMore, loadCustomerFolderPhotos, loadingMore, wedding.id, wedding.slug]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void handleLoadMore();
        }
      },
      { rootMargin: '400px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [handleLoadMore, hasMore]);

  const displayedPhotos = useMemo(() => {
    if (filter === 'selected') return folderPhotos.filter((p) => p.selected);
    if (filter === 'unselected') return folderPhotos.filter((p) => !p.selected);
    return folderPhotos;
  }, [filter, folderPhotos]);

  if (!folder) {
    return (
      <CustomerLayout wedding={wedding} totalSelected={totalSelected}>
        <div className="max-w-3xl mx-auto px-4 py-24 text-center">
          <h1 className="font-serif-editorial text-4xl">Album Not Found</h1>
          <Link
            to={`/gallery/${wedding.slug}/albums`}
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-xs tracking-[0.16em] uppercase bg-[#111111] text-white rounded-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Albums
          </Link>
        </div>
      </CustomerLayout>
    );
  }

  const folderStat = folderStats.find((fs) => fs.folder.id === folder.id);
  const folderSelectedCount = loadingPhotos
    ? (folderStat?.selectedCount ?? 0)
    : folderPhotos.filter((p) => p.selected).length;

  const { mode, overallLimit, folderLimits } = wedding.selectionSettings;
  const folderLimit = folderLimits[folder.id] ?? folder.selectionLimit ?? undefined;
  const hasFolderLimit =
    (mode === 'folder' || mode === 'both') && typeof folderLimit === 'number';
  const hasOverallLimit = mode === 'overall' || mode === 'both';

  const folderRemaining = hasFolderLimit
    ? Math.max(0, folderLimit - folderSelectedCount)
    : null;
  const overallRemaining = hasOverallLimit
    ? Math.max(0, overallLimit - totalSelected)
    : null;

  const folderLimitReached = hasFolderLimit && folderSelectedCount >= folderLimit;
  const overallLimitReached = hasOverallLimit && totalSelected >= overallLimit;
  const anyLimitReached = folderLimitReached || overallLimitReached;

  const showToast = (text: string, tone: 'dark' | 'outline' = 'dark') => {
    setToast({ id: Date.now(), text, tone });
  };

  const handleToggleHeart = async (photoId: string) => {
    const target = folderPhotos.find((p) => p.id === photoId);
    if (!target) return;
    const desired = !target.selected;
    try {
      const res = await customerSetPhotoSelection(
        wedding.slug,
        wedding.id,
        photoId,
        desired,
        false,
      );
      if (!res.allowed) {
        if (res.reason) showToast(res.reason, 'outline');
        return;
      }
      setFolderPhotos((prev) =>
        prev.map((p) =>
          p.id === photoId
            ? {
                ...p,
                selected: Boolean(res.selected),
                selectedAt: res.selectedAt ?? undefined,
              }
            : p,
        ),
      );
      applyServerCounts({
        folderId: folder.id,
        folderSelected: res.folderSelected,
        totalSelected: res.totalSelected,
        submissionStatus: res.submissionStatus,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update selection.', 'outline');
    }
  };

  const handleDoubleSelect = async (photoId: string) => {
    try {
      const res = await customerSetPhotoSelection(
        wedding.slug,
        wedding.id,
        photoId,
        true,
        true,
      );
      if (!res.allowed) {
        if (res.reason) showToast(res.reason, 'outline');
        return { allowed: false };
      }
      if (!res.alreadySelected) {
        setFolderPhotos((prev) =>
          prev.map((p) =>
            p.id === photoId
              ? {
                  ...p,
                  selected: true,
                  selectedAt: res.selectedAt ?? undefined,
                }
              : p,
          ),
        );
        applyServerCounts({
          folderId: folder.id,
          folderSelected: res.folderSelected,
          totalSelected: res.totalSelected,
          submissionStatus: res.submissionStatus,
        });
      }
      return { allowed: true, alreadySelected: res.alreadySelected };
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update selection.', 'outline');
      return { allowed: false };
    }
  };

  return (
    <CustomerLayout wedding={wedding} totalSelected={totalSelected}>
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-8 sm:pt-12">
        {/* Breadcrumb & Folder Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            to={`/gallery/${wedding.slug}/albums`}
            className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#737373] hover:text-[#111111] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Wedding Albums</span>
          </Link>

          <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-1">
            {allFolders.map((f) => (
              <Link
                key={f.id}
                to={`/gallery/${wedding.slug}/albums/${f.id}`}
                className={`px-3 py-1 text-[11px] tracking-[0.14em] uppercase border rounded-sm whitespace-nowrap transition-colors ${
                  f.id === folder.id
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#737373] border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111]'
                }`}
              >
                {f.name}
              </Link>
            ))}
          </div>
        </div>

        {/* Title & Live Selection Progress Banner */}
        <div className="mt-8 pb-8 border-b border-[#E5E5E5] grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-6">
            <p className="text-[11px] tracking-[0.22em] uppercase text-[#737373]">
              {wedding.coupleName} · {folderStat?.photoCount ?? folderPhotos.length} Photographs
            </p>
            <h1 className="mt-2 font-serif-editorial text-4xl sm:text-5xl text-[#111111] font-normal">
              {folder.name}
            </h1>
            <p className="mt-2 text-xs text-[#737373]">
              Click a photograph to view full screen · Double-tap or click ♥ to select.
            </p>
          </div>

          {/* Live Selection Progress Card */}
          <div className="lg:col-span-6 bg-[#F7F7F7] border border-[#E5E5E5] p-4 sm:p-5 rounded-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#111111] tracking-wide">
                {hasFolderLimit
                  ? `${folder.name}: ${folderSelectedCount} / ${folderLimit} selected`
                  : `${folder.name}: ${folderSelectedCount} selected`}
              </span>
              <span className="text-[#737373]">
                {mode === 'unlimited'
                  ? 'Unlimited selections allowed'
                  : hasFolderLimit && folderRemaining !== null
                    ? `${folderRemaining} ${folderRemaining === 1 ? 'selection' : 'selections'} remaining in ${folder.name}`
                    : overallRemaining !== null
                      ? `${overallRemaining} overall ${overallRemaining === 1 ? 'selection' : 'selections'} remaining`
                      : ''}
              </span>
            </div>

            {(hasFolderLimit || hasOverallLimit) && (
              <div className="mt-3 space-y-2">
                {hasFolderLimit && (
                  <div className="w-full h-1.5 bg-[#E5E5E5] overflow-hidden rounded-full">
                    <div
                      className="h-full bg-[#111111] transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          folderLimit > 0 ? (folderSelectedCount / folderLimit) * 100 : 0,
                        )}%`,
                      }}
                    />
                  </div>
                )}
                {hasOverallLimit && (
                  <div className="flex items-center justify-between text-[11px] text-[#737373]">
                    <span>
                      Overall gallery: {totalSelected} / {overallLimit} selected
                    </span>
                    <span>{overallRemaining} overall remaining</span>
                  </div>
                )}
              </div>
            )}

            {!canEdit && (
              <div className="mt-3 pt-3 border-t border-[#E5E5E5] flex items-center gap-2 text-xs text-[#111111]">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Selections have been submitted and locked by the photographer.
                </span>
              </div>
            )}

            {canEdit && anyLimitReached && (
              <div className="mt-3 pt-3 border-t border-[#E5E5E5] text-xs text-[#111111]">
                Selection limit reached. Unselect an existing photograph to select a new one.
              </div>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="py-5 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center border border-[#E5E5E5] rounded-sm p-0.5 bg-white">
            {(['all', 'selected', 'unselected'] as const).map((tab) => {
              const count =
                tab === 'all'
                  ? folderPhotos.length
                  : tab === 'selected'
                    ? folderSelectedCount
                    : folderPhotos.length - folderSelectedCount;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-3.5 py-1.5 text-[11px] tracking-[0.14em] uppercase rounded-sm transition-colors ${
                    filter === tab
                      ? 'bg-[#111111] text-white'
                      : 'text-[#737373] hover:text-[#111111]'
                  }`}
                >
                  {tab} ({count})
                </button>
              );
            })}
          </div>

          <Link
            to={`/gallery/${wedding.slug}/selections`}
            className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#111111] border-b border-[#111111] pb-0.5 hover:opacity-70 transition-opacity"
          >
            <Heart className="w-3.5 h-3.5" />
            <span>Review & Submit Selections ({totalSelected})</span>
          </Link>
        </div>

        {/* Loading / Empty / Editorial Grid */}
        {loadingPhotos ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:columns-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="aspect-[4/3] bg-[#F7F7F7] border border-[#E5E5E5] animate-pulse rounded-sm"
              />
            ))}
          </div>
        ) : displayedPhotos.length === 0 ? (
          <div className="py-20 text-center border border-dashed border-[#E5E5E5] rounded-sm">
            <p className="font-serif-editorial text-2xl text-[#111111]">
              {filter === 'selected'
                ? `No selected photos in ${folder.name} yet`
                : `No photographs in ${folder.name}`}
            </p>
            <p className="mt-2 text-sm text-[#737373]">
              {filter === 'selected'
                ? 'Double-tap any photograph or click the heart icon to curate your favorites.'
                : 'Check back soon as your photographer uploads more frames.'}
            </p>
            {filter !== 'all' && (
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-5 px-5 py-2 text-xs tracking-[0.16em] uppercase border border-[#111111] text-[#111111] hover:bg-[#F7F7F7] rounded-sm"
              >
                Show All Photos
              </button>
            )}
          </div>
        ) : (
          <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 sm:gap-6 space-y-4 sm:space-y-6">
            {displayedPhotos.map((photo, index) => (
              <div key={photo.id} className="break-inside-avoid">
                <PhotoCard
                  photo={photo}
                  canEditSelection={canEdit}
                  onOpenViewer={() => setViewerIndex(index)}
                  onToggleHeart={(id) => void handleToggleHeart(id)}
                  onDoubleSelect={handleDoubleSelect}
                />
              </div>
            ))}
          </div>
        )}

        {hasMore && !loadingPhotos && (
          <div ref={sentinelRef} className="pt-10 pb-4 flex justify-center">
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void handleLoadMore()}
              className="px-6 py-3 border border-[#111111] bg-white hover:bg-[#F7F7F7] text-xs tracking-[0.16em] uppercase rounded-sm disabled:opacity-50"
            >
              {loadingMore ? 'Loading Photographs...' : 'Load More Photographs'}
            </button>
          </div>
        )}
      </section>

      {viewerIndex !== null && (
        <Lightbox
          photos={displayedPhotos}
          currentIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onChangeIndex={setViewerIndex}
          onToggleSelect={(id) => void handleToggleHeart(id)}
          canEditSelection={canEdit}
          folderName={folder.name}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </CustomerLayout>
  );
};

export const CustomerFolderPage: React.FC = () => {
  const { slug, folderId } = useParams<{ slug: string; folderId: string }>();

  return (
    <GalleryGuard slug={slug}>
      {(ctx) => <CustomerFolderContent ctx={ctx} folderId={folderId} />}
    </GalleryGuard>
  );
};
