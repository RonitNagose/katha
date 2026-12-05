import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Heart, X } from 'lucide-react';
import type { Photo } from '../../types/gallery';
import { formatBytes } from '../../utils/formatters';

interface LightboxProps {
  photos: Photo[];
  currentIndex: number;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
  /** Customer gallery selection control */
  onToggleSelect?: (photoId: string) => void;
  /** Photographer download control */
  onDownload?: (photo: Photo) => void;
  canEditSelection?: boolean;
  folderName?: string;
}

export const Lightbox: React.FC<LightboxProps> = ({
  photos,
  currentIndex,
  onClose,
  onChangeIndex,
  onToggleSelect,
  onDownload,
  canEditSelection = true,
  folderName,
}) => {
  const photo = photos[currentIndex];
  const [pulseHeart, setPulseHeart] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < photos.length - 1;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && hasPrev) onChangeIndex(currentIndex - 1);
      if (e.key === 'ArrowRight' && hasNext) onChangeIndex(currentIndex + 1);
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [currentIndex, hasNext, hasPrev, onChangeIndex, onClose]);

  if (!photo) return null;

  const handleHeartClick = () => {
    if (!onToggleSelect) return;
    const wasSelected = photo.selected;
    onToggleSelect(photo.id);
    if (!wasSelected) {
      setPulseHeart(true);
      window.setTimeout(() => setPulseHeart(false), 700);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111111] text-white flex flex-col select-none"
      role="dialog"
      aria-modal="true"
      aria-label={photo.filename}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
        if (delta > 50 && hasPrev) onChangeIndex(currentIndex - 1);
        if (delta < -50 && hasNext) onChangeIndex(currentIndex + 1);
        touchStartX.current = null;
      }}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 sm:px-8 py-4 border-b border-white/10">
        <div className="min-w-0">
          <p className="text-xs tracking-[0.18em] uppercase text-white/60 truncate">
            {folderName ? `${folderName} · ` : ''}
            {currentIndex + 1} / {photos.length}
          </p>
          <p className="text-xs text-white/90 font-mono truncate mt-0.5">{photo.filename}</p>
        </div>

        <div className="flex items-center gap-3">
          {onToggleSelect && (
            <button
              type="button"
              onClick={handleHeartClick}
              disabled={!canEditSelection && !photo.selected}
              aria-label={photo.selected ? 'Unselect photo' : 'Select photo'}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-sm text-xs tracking-wider uppercase border transition-colors ${
                photo.selected
                  ? 'bg-white text-[#111111] border-white'
                  : 'bg-transparent text-white border-white/40 hover:border-white'
              } disabled:opacity-50`}
            >
              <Heart
                className="w-3.5 h-3.5"
                fill={photo.selected ? '#111111' : 'none'}
              />
              <span>{photo.selected ? 'Selected' : 'Select'}</span>
            </button>
          )}

          {onDownload && (
            <button
              type="button"
              onClick={() => onDownload(photo)}
              aria-label="Download photo"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-sm text-xs tracking-wider uppercase border border-white/30 text-white hover:border-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo viewer"
            className="p-2 text-white/70 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Photo Canvas */}
      <div className="relative flex-1 flex items-center justify-center p-4 sm:p-10 overflow-hidden">
        {hasPrev && (
          <button
            type="button"
            onClick={() => onChangeIndex(currentIndex - 1)}
            aria-label="Previous photo"
            className="absolute left-3 sm:left-6 z-10 p-3 bg-[#111111]/70 border border-white/20 text-white hover:bg-white hover:text-[#111111] transition-colors rounded-sm"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <div className="relative max-h-full max-w-full flex items-center justify-center">
          <img
            src={photo.displayUrl || photo.url}
            alt={photo.filename}
            className="max-h-[78vh] max-w-[90vw] object-contain"
          />
          {pulseHeart && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="animate-heart-pop p-5 rounded-full bg-[#111111]/75 border border-white/30">
                <Heart className="w-10 h-10 text-white" fill="#FFFFFF" />
              </div>
            </div>
          )}
        </div>

        {hasNext && (
          <button
            type="button"
            onClick={() => onChangeIndex(currentIndex + 1)}
            aria-label="Next photo"
            className="absolute right-3 sm:right-6 z-10 p-3 bg-[#111111]/70 border border-white/20 text-white hover:bg-white hover:text-[#111111] transition-colors rounded-sm"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Footer Meta */}
      <div className="px-4 sm:px-8 py-3 border-t border-white/10 flex items-center justify-between text-[11px] text-white/50">
        <span>
          {photo.width} × {photo.height} px · {formatBytes(photo.sizeBytes)}
        </span>
        <span className="hidden sm:inline">Use ← → arrow keys to navigate · Esc to close</span>
      </div>
    </div>
  );
};
