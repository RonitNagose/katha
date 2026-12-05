import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FolderOpen,
  Heart,
  Lock,
  Send,
  Trash2,
} from 'lucide-react';
import { CustomerLayout } from '../../components/gallery/CustomerLayout';
import {
  GalleryGuard,
  type UnlockedGalleryContext,
} from '../../components/gallery/GalleryGuard';
import { SubmitSelectionsModal } from '../../components/gallery/SubmitSelectionsModal';
import { Lightbox } from '../../components/ui/Lightbox';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import type { Photo } from '../../types/gallery';
import { canClientEditSelections, formatDisplayDate } from '../../utils/formatters';

const CustomerSelectionsContent: React.FC<{ ctx: UnlockedGalleryContext }> = ({ ctx }) => {
  const { wedding, folderStats, totalSelected, applyServerCounts } = ctx;
  const {
    loadCustomerSelectedPhotos,
    customerSetPhotoSelection,
    customerSubmitSelections,
  } = useGalleryStore();

  const [selectedPhotos, setSelectedPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [lightboxState, setLightboxState] = useState<{
    photos: Photo[];
    index: number;
    folderName: string;
  } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadCustomerSelectedPhotos(wedding.slug, wedding.id)
      .then((list) => {
        if (active) setSelectedPhotos(list);
      })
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
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadCustomerSelectedPhotos, wedding.id, wedding.slug]);

  const canEdit = canClientEditSelections(wedding);
  const { mode, overallLimit, folderLimits } = wedding.selectionSettings;
  const hasOverallLimit = mode === 'overall' || mode === 'both';
  const overallRemaining = hasOverallLimit
    ? Math.max(0, overallLimit - totalSelected)
    : null;

  const handleRemovePhoto = async (photoId: string) => {
    const target = selectedPhotos.find((p) => p.id === photoId);
    if (!target) return;
    try {
      const res = await customerSetPhotoSelection(
        wedding.slug,
        wedding.id,
        photoId,
        false,
        false,
      );
      if (!res.allowed) {
        if (res.reason) {
          setToast({ id: Date.now(), text: res.reason, tone: 'outline' });
        }
        return;
      }
      setSelectedPhotos((prev) => prev.filter((p) => p.id !== photoId));
      applyServerCounts({
        folderId: target.folderId,
        folderSelected: res.folderSelected,
        totalSelected: res.totalSelected,
        submissionStatus: res.submissionStatus,
      });
      setToast({
        id: Date.now(),
        text: 'Removed photograph from your selections.',
        tone: 'dark',
      });
    } catch (err) {
      setToast({
        id: Date.now(),
        text: err instanceof Error ? err.message : 'Unable to remove photo.',
        tone: 'outline',
      });
    }
  };

  const handleOpenSubmitModal = () => {
    setSubmittedSuccess(false);
    setSubmitModalOpen(true);
  };

  const handleConfirmSubmit = async () => {
    try {
      const res = await customerSubmitSelections(wedding.slug, wedding.id);
      if (!res.ok) {
        setSubmitModalOpen(false);
        setToast({
          id: Date.now(),
          text: res.reason || 'Unable to submit selections.',
          tone: 'outline',
        });
        return;
      }
      applyServerCounts({
        submissionStatus: 'submitted',
        submittedAt: res.submittedAt,
      });
      setSubmittedSuccess(true);
    } catch (err) {
      setSubmitModalOpen(false);
      setToast({
        id: Date.now(),
        text: err instanceof Error ? err.message : 'Submission failed.',
        tone: 'outline',
      });
    }
  };

  return (
    <CustomerLayout wedding={wedding} totalSelected={totalSelected}>
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-10 sm:pt-14">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E5E5E5]">
          <div>
            <p className="text-[11px] tracking-[0.22em] uppercase text-[#737373]">
              {wedding.coupleName} · Personal Shortlist
            </p>
            <h1 className="mt-2 font-serif-editorial text-4xl sm:text-5xl text-[#111111] font-normal">
              My Selections
            </h1>
            <p className="mt-2 text-sm text-[#737373] max-w-xl">
              Review your curated photographs organized by wedding event before sending
              your final list to the studio.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {wedding.submissionStatus === 'submitted' ? (
              <div className="inline-flex items-center gap-2.5 px-5 py-3 bg-[#111111] text-white text-xs tracking-[0.16em] uppercase rounded-sm">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  Submitted
                  {wedding.submittedAt
                    ? ` · ${formatDisplayDate(wedding.submittedAt)}`
                    : ''}
                </span>
              </div>
            ) : null}

            {(canEdit || wedding.submissionStatus !== 'submitted') && (
              <button
                type="button"
                onClick={handleOpenSubmitModal}
                disabled={selectedPhotos.length === 0}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-[#111111] text-white text-xs tracking-[0.18em] uppercase hover:bg-[#2a2a2a] transition-colors rounded-sm disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {wedding.submissionStatus === 'submitted'
                    ? 'Update & Resubmit Selections'
                    : 'Submit Selections'}
                </span>
              </button>
            )}
          </div>
        </div>

        {!canEdit && (
          <div className="mt-6 p-4 bg-[#F7F7F7] border border-[#111111] rounded-sm flex items-center gap-3 text-xs text-[#111111]">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              Your selections were submitted and are currently locked for album
              production. Contact your photographer if you need to request edits.
            </span>
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-6 border border-[#E5E5E5] bg-white rounded-sm">
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#737373]">
              Total Photos Selected
            </p>
            <p className="mt-2 font-serif-editorial text-4xl text-[#111111]">
              {totalSelected}
              {hasOverallLimit ? (
                <span className="text-xl text-[#737373]"> / {overallLimit}</span>
              ) : null}
            </p>
          </div>

          <div className="p-6 border border-[#E5E5E5] bg-white rounded-sm">
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#737373]">
              Remaining Allowance
            </p>
            <p className="mt-2 font-serif-editorial text-4xl text-[#111111]">
              {mode === 'unlimited'
                ? 'Unlimited'
                : hasOverallLimit
                  ? `${overallRemaining} left`
                  : 'Per-Folder'}
            </p>
          </div>

          <div className="p-6 border border-[#E5E5E5] bg-white rounded-sm">
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#737373]">
              Submission Status
            </p>
            <p className="mt-2 font-serif-editorial text-3xl text-[#111111] capitalize">
              {wedding.submissionStatus.replace('_', ' ')}
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {folderStats.map(({ folder, selectedCount }) => {
            const limit = folderLimits[folder.id] ?? folder.selectionLimit ?? undefined;
            const showCap =
              (mode === 'folder' || mode === 'both') && typeof limit === 'number';
            return (
              <Link
                key={folder.id}
                to={`/gallery/${wedding.slug}/albums/${folder.id}`}
                className="p-4 bg-[#F7F7F7] border border-[#E5E5E5] hover:border-[#111111] transition-colors rounded-sm flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-medium text-[#111111]">{folder.name}</p>
                  <p className="mt-0.5 text-[11px] text-[#737373] tabular-nums">
                    {showCap
                      ? `${selectedCount} / ${limit} selected`
                      : `${selectedCount} selected`}
                  </p>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#737373]" />
              </Link>
            );
          })}
        </div>

        {loading ? (
          <div className="mt-12 h-48 border border-[#E5E5E5] bg-[#F7F7F7] animate-pulse rounded-sm" />
        ) : selectedPhotos.length === 0 ? (
          <div className="mt-12 py-24 px-6 text-center border border-dashed border-[#E5E5E5] rounded-sm">
            <div className="mx-auto w-12 h-12 rounded-full border border-[#E5E5E5] flex items-center justify-center mb-4">
              <Heart className="w-5 h-5 text-[#737373]" />
            </div>
            <h2 className="font-serif-editorial text-3xl text-[#111111]">
              No photographs selected yet
            </h2>
            <p className="mt-2 text-sm text-[#737373] max-w-md mx-auto">
              Browse your wedding albums and click the heart icon or double-tap any
              photograph to add it to your shortlist.
            </p>
            <Link
              to={`/gallery/${wedding.slug}/albums`}
              className="mt-7 inline-flex items-center gap-2 px-6 py-3 text-xs tracking-[0.18em] uppercase bg-[#111111] text-white hover:bg-[#2a2a2a] transition-colors rounded-sm"
            >
              <span>Explore Wedding Albums</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="mt-12 space-y-14">
            {folderStats.map(({ folder }) => {
              const folderSelected = selectedPhotos.filter(
                (p) => p.folderId === folder.id,
              );
              if (folderSelected.length === 0) return null;

              const limit = folderLimits[folder.id] ?? folder.selectionLimit ?? undefined;
              const showCap =
                (mode === 'folder' || mode === 'both') && typeof limit === 'number';

              return (
                <div key={folder.id} className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E5E5]">
                    <div className="flex items-baseline gap-3">
                      <h2 className="font-serif-editorial text-3xl text-[#111111]">
                        {folder.name}
                      </h2>
                      <span className="text-xs tracking-[0.14em] uppercase text-[#737373]">
                        {showCap
                          ? `${folderSelected.length} / ${limit} selected`
                          : `${folderSelected.length} selected`}
                      </span>
                    </div>

                    <Link
                      to={`/gallery/${wedding.slug}/albums/${folder.id}`}
                      className="inline-flex items-center gap-2 text-xs tracking-[0.14em] uppercase text-[#111111] hover:opacity-70 transition-opacity"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Open {folder.name} Folder</span>
                    </Link>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                    {folderSelected.map((photo, idx) => (
                      <div
                        key={photo.id}
                        className="group relative border border-[#E5E5E5] bg-[#F7F7F7] rounded-sm overflow-hidden"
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
                          className="block w-full aspect-[4/3] overflow-hidden"
                        >
                          <img
                            src={photo.url}
                            alt={photo.filename}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        </button>

                        <div className="p-3 bg-white border-t border-[#E5E5E5] flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-[#737373] truncate">
                            {photo.filename}
                          </span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => void handleRemovePhoto(photo.id)}
                              aria-label={`Remove ${photo.filename} from selections`}
                              className="inline-flex items-center gap-1 text-[11px] tracking-wider uppercase text-[#111111] hover:opacity-60 transition-opacity shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Remove</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <SubmitSelectionsModal
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        onConfirmSubmit={() => void handleConfirmSubmit()}
        coupleName={wedding.coupleName}
        totalSelected={totalSelected}
        folderStats={folderStats}
        isSubmittedSuccess={submittedSuccess}
      />

      {lightboxState && (
        <Lightbox
          photos={lightboxState.photos}
          currentIndex={lightboxState.index}
          onClose={() => setLightboxState(null)}
          onChangeIndex={(index) =>
            setLightboxState((prev) => (prev ? { ...prev, index } : null))
          }
          onToggleSelect={(id) => void handleRemovePhoto(id)}
          canEditSelection={canEdit}
          folderName={lightboxState.folderName}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </CustomerLayout>
  );
};

export const CustomerSelectionsPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();

  return (
    <GalleryGuard slug={slug}>
      {(ctx) => <CustomerSelectionsContent ctx={ctx} />}
    </GalleryGuard>
  );
};
