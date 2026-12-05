import React, { useEffect, useRef, useState } from 'react';
import { Heart } from 'lucide-react';
import type { Photo } from '../../types/gallery';

interface PhotoCardProps {
  photo: Photo;
  onOpenViewer: (photoId: string) => void;
  onToggleHeart: (photoId: string) => void;
  onDoubleSelect: (
    photoId: string,
  ) =>
    | { allowed: boolean; alreadySelected?: boolean }
    | Promise<{ allowed: boolean; alreadySelected?: boolean }>;
  canEditSelection?: boolean;
}

export const PhotoCard: React.FC<PhotoCardProps> = ({
  photo,
  onOpenViewer,
  onToggleHeart,
  onDoubleSelect,
  canEditSelection = true,
}) => {
  const [showPulse, setShowPulse] = useState(false);
  const lastTapRef = useRef<number>(0);
  const singleClickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (singleClickTimerRef.current !== null) {
        window.clearTimeout(singleClickTimerRef.current);
      }
    };
  }, []);

  const triggerPulse = () => {
    setShowPulse(true);
    window.setTimeout(() => setShowPulse(false), 700);
  };

  /**
   * Deliberate single-click vs double-click / double-tap disambiguation:
   * - Single tap/click waits 240ms to open the full-screen viewer.
   * - A second tap/click within 240ms cancels opening the viewer and selects the photo
   *   (without ever unselecting an already-selected photo).
   */
  const handleImageClick = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 260) {
      if (singleClickTimerRef.current !== null) {
        window.clearTimeout(singleClickTimerRef.current);
        singleClickTimerRef.current = null;
      }
      lastTapRef.current = 0;
      void Promise.resolve(onDoubleSelect(photo.id)).then((result) => {
        if (result.allowed) {
          triggerPulse();
        }
      });
      return;
    }

    lastTapRef.current = now;
    singleClickTimerRef.current = window.setTimeout(() => {
      lastTapRef.current = 0;
      singleClickTimerRef.current = null;
      onOpenViewer(photo.id);
    }, 240);
  };

  const handleHeartClick = (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    const wasSelected = photo.selected;
    onToggleHeart(photo.id);
    if (!wasSelected) {
      triggerPulse();
    }
  };

  return (
    <div
      className={`group relative overflow-hidden bg-[#F7F7F7] border transition-colors duration-200 rounded-sm touch-manipulation select-none ${
        photo.selected ? 'border-[#111111]' : 'border-[#E5E5E5] hover:border-[#111111]/40'
      }`}
    >
      <div
        role="button"
        tabIndex={0}
        aria-label={`View ${photo.filename}${photo.selected ? ' (selected)' : ''}`}
        onClick={handleImageClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenViewer(photo.id);
          }
        }}
        className="relative w-full overflow-hidden cursor-pointer"
      >
        <img
          src={photo.thumbUrl || photo.url}
          alt={photo.filename}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="w-full h-auto block object-cover transition-transform duration-500 ease-out group-hover:scale-[1.015]"
        />

        {/* Subtle gradient scrim on hover for legible icon contrast */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#111111]/25 via-transparent to-[#111111]/20 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

        {/* Center Heart Animation on Selection */}
        {showPulse && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
            <div className="animate-heart-pop p-4 rounded-full bg-[#111111]/80 border border-white/30">
              <Heart className="w-7 h-7 text-white" fill="#FFFFFF" />
            </div>
          </div>
        )}
      </div>

      {/* Heart Selection Button (top-right, stops propagation so no lightbox conflict) */}
      <button
        type="button"
        onClick={handleHeartClick}
        disabled={!canEditSelection && !photo.selected}
        aria-label={photo.selected ? 'Remove from selections' : 'Select photo'}
        aria-pressed={photo.selected}
        className={`absolute top-2.5 right-2.5 z-10 inline-flex items-center justify-center w-9 h-9 rounded-full border transition-all duration-150 ${
          photo.selected
            ? 'bg-[#111111] text-white border-[#111111]'
            : 'bg-white/90 text-[#111111] border-[#E5E5E5] opacity-90 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-white hover:border-[#111111]'
        } disabled:opacity-40`}
      >
        <Heart
          className="w-4 h-4"
          fill={photo.selected ? '#FFFFFF' : 'none'}
          strokeWidth={1.75}
        />
      </button>

      {/* Minimal Selected Pill on bottom-left when selected */}
      {photo.selected && (
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 px-2 py-0.5 bg-[#111111]/85 text-white text-[10px] tracking-[0.14em] uppercase rounded-sm">
          Selected
        </div>
      )}
    </div>
  );
};
