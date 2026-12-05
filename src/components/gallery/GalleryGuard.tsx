import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import type { CustomerGalleryResponse } from '../../services/galleryRepository';
import type { DerivedFolderStats, SubmissionStatus, Wedding } from '../../types/gallery';
import { formatDisplayDate } from '../../utils/formatters';
import { PasswordInput } from '../ui/PasswordInput';
import { Wordmark } from '../ui/Wordmark';

export interface UnlockedGalleryContext {
  wedding: Wedding;
  folderStats: DerivedFolderStats[];
  totalPhotos: number;
  totalSelected: number;
  photographer: {
    studioName: string;
    photographerName: string;
    email: string;
  };
  refreshGallery: () => Promise<void>;
  applyServerCounts: (patch: {
    folderId?: string;
    folderSelected?: number;
    totalSelected?: number;
    submissionStatus?: SubmissionStatus;
    submittedAt?: string;
  }) => void;
}

interface GalleryGuardProps {
  slug: string | undefined;
  children: (ctx: UnlockedGalleryContext) => React.ReactNode;
}

export const GalleryGuard: React.FC<GalleryGuardProps> = ({ slug, children }) => {
  const { loadCustomerGallery, verifyCustomerPassword } = useGalleryStore();
  const [loading, setLoading] = useState(true);
  const [galleryState, setGalleryState] = useState<CustomerGalleryResponse | null>(null);
  const [password, setPassword] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  const fetchGallery = useCallback(async () => {
    if (!slug) {
      setGalleryState({ state: 'not_found' });
      setLoading(false);
      return;
    }
    try {
      const res = await loadCustomerGallery(slug);
      setGalleryState(res);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load gallery.');
      setGalleryState({ state: 'not_found' });
    } finally {
      setLoading(false);
    }
  }, [loadCustomerGallery, slug]);

  useEffect(() => {
    setLoading(true);
    void fetchGallery();
  }, [fetchGallery]);

  const applyServerCounts = useCallback(
    (patch: {
      folderId?: string;
      folderSelected?: number;
      totalSelected?: number;
      submissionStatus?: SubmissionStatus;
      submittedAt?: string;
    }) => {
      setGalleryState((prev) => {
        if (!prev || prev.state !== 'unlocked' || !prev.wedding) return prev;
        const nextFolderStats = (prev.folderStats ?? []).map((fs) =>
          patch.folderId &&
          fs.folder.id === patch.folderId &&
          typeof patch.folderSelected === 'number'
            ? { ...fs, selectedCount: patch.folderSelected }
            : fs,
        );
        return {
          ...prev,
          totalSelected:
            typeof patch.totalSelected === 'number'
              ? patch.totalSelected
              : prev.totalSelected,
          folderStats: nextFolderStats,
          wedding: {
            ...prev.wedding,
            submissionStatus: patch.submissionStatus ?? prev.wedding.submissionStatus,
            submittedAt: patch.submittedAt ?? prev.wedding.submittedAt,
          },
        };
      });
    },
    [],
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-white text-[#111111] flex flex-col items-center justify-center px-6 text-center">
        <Wordmark subtitle="Wedding Archives" />
        <p className="mt-6 text-xs tracking-[0.2em] uppercase text-[#737373]">
          Opening Private Gallery...
        </p>
      </div>
    );
  }

  if (!galleryState || galleryState.state === 'not_found') {
    return (
      <div className="min-h-screen bg-white text-[#111111] flex flex-col items-center justify-center px-6 text-center">
        <Wordmark subtitle="Wedding Archives" />
        <h1 className="mt-8 font-serif-editorial text-4xl font-medium">
          Gallery Not Found
        </h1>
        <p className="mt-3 text-sm text-[#737373] max-w-md">
          {error ||
            'The private gallery link you opened may have moved or is no longer available.'}
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex items-center gap-2 px-6 py-3 text-xs tracking-[0.18em] uppercase bg-[#111111] text-white hover:bg-[#2a2a2a] transition-colors rounded-sm"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Return Home
        </Link>
      </div>
    );
  }

  if (galleryState.state === 'expired') {
    return (
      <div className="min-h-screen bg-white text-[#111111] flex flex-col items-center justify-center px-6 text-center">
        <Wordmark subtitle="Wedding Archives" />
        <h1 className="mt-8 font-serif-editorial text-4xl font-medium">
          {galleryState.coupleName || 'Wedding Gallery'}
        </h1>
        <p className="mt-3 text-sm text-[#737373] max-w-md leading-relaxed">
          This client gallery expired on{' '}
          {galleryState.expiryDate
            ? formatDisplayDate(galleryState.expiryDate)
            : 'a previous date'}
          . Please contact your photographer to renew access.
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex items-center gap-2 px-6 py-3 text-xs tracking-[0.18em] uppercase border border-[#111111] text-[#111111] hover:bg-[#F7F7F7] transition-colors rounded-sm"
        >
          Return Home
        </Link>
      </div>
    );
  }

  if (galleryState.state === 'locked') {
    const handleUnlock = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!slug) return;
      if (!password.trim()) {
        setError('Please enter the gallery password.');
        return;
      }
      setVerifying(true);
      setError('');
      try {
        const res = await verifyCustomerPassword(slug, password);
        if (!res.ok) {
          setError(
            res.code === 'TOO_MANY_ATTEMPTS'
              ? 'Too many incorrect attempts. Please wait 15 minutes before trying again.'
              : res.code === 'INVALID_PASSWORD'
                ? 'Incorrect password. Please verify with the couple or photographer.'
                : 'Unable to unlock gallery.',
          );
        } else if (res.gallery) {
          setGalleryState(res.gallery);
        } else {
          await fetchGallery();
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to verify password.');
      } finally {
        setVerifying(false);
      }
    };

    return (
      <div className="min-h-screen bg-white text-[#111111] grid grid-cols-1 lg:grid-cols-2">
        <div className="relative hidden lg:block bg-[#111111] overflow-hidden">
          {galleryState.coverImage && (
            <img
              src={galleryState.coverImage}
              alt={galleryState.coupleName || 'Wedding Gallery'}
              className="w-full h-full object-cover opacity-80"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/70 via-transparent to-[#111111]/30" />
          <div className="absolute bottom-12 left-12 right-12 text-white">
            <p className="text-[11px] tracking-[0.24em] uppercase text-white/75">
              Private Client Collection
            </p>
            <h2 className="mt-2 font-serif-editorial text-5xl font-normal">
              {galleryState.coupleName}
            </h2>
          </div>
        </div>

        <div className="flex flex-col justify-between p-8 sm:p-14">
          <div className="flex items-center justify-between">
            <Wordmark subtitle="Private Gallery" hideSubtitleOnMobile />
            <Link
              to="/"
              className="text-xs tracking-[0.14em] uppercase text-[#737373] hover:text-[#111111]"
            >
              Back
            </Link>
          </div>

          <div className="max-w-sm w-full mx-auto my-12">
            <div className="w-10 h-10 rounded-full border border-[#E5E5E5] flex items-center justify-center mb-6">
              <Lock className="w-4 h-4 text-[#111111]" />
            </div>
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#737373]">
              Password Protected
            </p>
            <h1 className="mt-2 font-serif-editorial text-4xl text-[#111111]">
              {galleryState.coupleName}
            </h1>
            <p className="mt-2 text-sm text-[#737373] leading-relaxed">
              Enter your private gallery passcode to view {galleryState.coupleName}’s
              wedding memories.
            </p>

            <form onSubmit={handleUnlock} className="mt-8 space-y-4">
              <div>
                <label
                  htmlFor="gallery-password"
                  className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
                >
                  Gallery Passcode
                </label>
                <PasswordInput
                  id="gallery-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter passcode"
                  className="w-full px-4 py-3 text-sm bg-white border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
                />
                {error && <p className="mt-2 text-xs text-[#111111]">{error}</p>}
              </div>

              <button
                type="submit"
                disabled={verifying}
                className="w-full py-3.5 text-xs tracking-[0.2em] uppercase bg-[#111111] text-white hover:bg-[#2a2a2a] transition-colors rounded-sm disabled:opacity-50"
              >
                {verifying ? 'Verifying...' : 'Open Gallery'}
              </button>
            </form>
          </div>

          <p className="text-[11px] text-[#737373]">
            Curated by KATHA Wedding Archives
          </p>
        </div>
      </div>
    );
  }

  if (!galleryState.wedding) return null;

  return (
    <>
      {children({
        wedding: galleryState.wedding,
        folderStats: galleryState.folderStats ?? [],
        totalPhotos: galleryState.totalPhotos ?? 0,
        totalSelected: galleryState.totalSelected ?? 0,
        photographer: galleryState.photographer ?? {
          studioName: 'KATHA Atelier',
          photographerName: 'Studio Photographer',
          email: '',
        },
        refreshGallery: fetchGallery,
        applyServerCounts,
      })}
    </>
  );
};
