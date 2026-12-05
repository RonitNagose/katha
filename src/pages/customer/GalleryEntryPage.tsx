import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { GalleryGuard } from '../../components/gallery/GalleryGuard';
import { formatDisplayDate } from '../../utils/formatters';

export const GalleryEntryPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();

  return (
    <GalleryGuard slug={slug}>
      {({ wedding }) => (
        <div className="relative min-h-screen bg-[#111111] text-white flex flex-col justify-between overflow-hidden">
          {/* Full-bleed Cover Photograph */}
          <img
            src={wedding.coverImage}
            alt={wedding.coupleName}
            className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
          />

          {/* Subtle Editorial Scrim */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#111111]/45 via-[#111111]/25 to-[#111111]/75" />

          {/* Minimal Top Wordmark */}
          <header className="relative z-10 px-6 sm:px-12 pt-8 flex items-center justify-between">
            <Link
              to="/"
              className="font-serif-editorial text-sm sm:text-base tracking-[0.32em] uppercase text-white/90 hover:text-white transition-colors"
            >
              KATHA
            </Link>
            <Link
              to="/login"
              className="text-[11px] tracking-[0.18em] uppercase text-white/75 hover:text-white transition-colors"
            >
              Studio Access
            </Link>
          </header>

          {/* Editorial Hero Typography */}
          <div className="relative z-10 px-6 sm:px-12 pb-14 sm:pb-20 max-w-4xl mx-auto w-full text-center animate-fade-in">
            <p className="text-[11px] sm:text-xs tracking-[0.28em] uppercase text-white/85">
              Our Wedding Memories
            </p>
            <h1 className="mt-4 font-serif-editorial text-5xl sm:text-7xl md:text-8xl font-normal tracking-tight text-white leading-[1.02]">
              {wedding.coupleName}
            </h1>
            <p className="mt-4 text-xs sm:text-sm tracking-[0.18em] uppercase text-white/80">
              {formatDisplayDate(wedding.weddingDate)}
              {wedding.location ? ` · ${wedding.location}` : ''}
            </p>

            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to={`/gallery/${wedding.slug}/albums`}
                className="inline-flex items-center gap-3 px-8 py-4 bg-white text-[#111111] text-xs tracking-[0.22em] uppercase font-medium hover:bg-[#F7F7F7] transition-colors rounded-sm"
              >
                <span>Explore Gallery</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Subtle Bottom Caption */}
          <div className="relative z-10 px-6 pb-5 text-center text-[10px] tracking-[0.24em] uppercase text-white/55">
            Private Wedding Collection · Scrollless Editorial Cover
          </div>
        </div>
      )}
    </GalleryGuard>
  );
};
