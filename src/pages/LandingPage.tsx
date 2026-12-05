import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Lock } from 'lucide-react';
import { Wordmark } from '../components/ui/Wordmark';
import { useGalleryStore } from '../context/GalleryStoreContext';
import type { ShowcaseGalleryRecord } from '../services/galleryRepository';
import { formatDisplayDate } from '../utils/formatters';

function formatShowcaseSelectionMode(item: ShowcaseGalleryRecord): string {
  if (item.selectionMode === 'unlimited') return 'Unlimited selections';
  if (item.selectionMode === 'overall') return `Overall limit: ${item.overallLimit} photos`;
  if (item.selectionMode === 'folder') return 'Folder-wise limits';
  return `Overall: ${item.overallLimit} · Folder caps active`;
}

export const LandingPage: React.FC = () => {
  const { loadPublicShowcase, isAuthenticated } = useGalleryStore();
  const [galleries, setGalleries] = useState<ShowcaseGalleryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadPublicShowcase()
      .then((list) => {
        if (active) {
          setGalleries(list);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load galleries.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadPublicShowcase]);

  const featured = galleries[0];

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      {/* Minimal Editorial Nav */}
      <header className="border-b border-[#E5E5E5] sticky top-0 z-30 bg-white/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
          <Wordmark subtitle="Wedding Archives" hideSubtitleOnMobile />

          <div className="flex items-center gap-4 sm:gap-6">
            {featured && (
              <Link
                to={`/gallery/${featured.slug}`}
                className="hidden sm:inline-block text-xs tracking-[0.16em] uppercase text-[#737373] hover:text-[#111111] transition-colors"
              >
                Client Gallery
              </Link>
            )}
            <Link
              to={isAuthenticated ? '/dashboard' : '/login'}
              className="px-3.5 sm:px-4 py-2 bg-[#111111] text-white text-[11px] sm:text-xs tracking-[0.14em] uppercase hover:bg-[#2a2a2a] transition-colors rounded-sm whitespace-nowrap"
            >
              <span className="sm:hidden">
                {isAuthenticated ? 'Dashboard' : 'Sign In'}
              </span>
              <span className="hidden sm:inline">
                {isAuthenticated ? 'Studio Dashboard' : 'Photographer Sign In'}
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* Editorial Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-8 sm:pt-16 pb-12 sm:pb-16 border-b border-[#E5E5E5]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-5 sm:space-y-6">
            <p className="text-[11px] tracking-[0.24em] uppercase text-[#737373]">
              Fine-Art Wedding Client Delivery
            </p>
            <h1 className="font-serif-editorial text-4xl sm:text-6xl text-[#111111] font-normal leading-[1.06]">
              Let the photographs speak.
            </h1>
            <p className="text-sm text-[#737373] leading-relaxed">
              An editorial client gallery and studio workflow crafted for Indian wedding
              photographers—delivering thousands of memories with effortless favorite
              curation and photographer-defined selection limits.
            </p>

            <div className="pt-1 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              {featured && (
                <Link
                  to={`/gallery/${featured.slug}`}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-[#111111] text-white text-xs tracking-[0.18em] uppercase hover:bg-[#2a2a2a] transition-colors rounded-sm"
                >
                  <span>Open {featured.coupleName} Gallery</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}

              <Link
                to={isAuthenticated ? '/dashboard' : '/login'}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 border border-[#111111] text-[#111111] bg-white hover:bg-[#F7F7F7] text-xs tracking-[0.18em] uppercase transition-colors rounded-sm"
              >
                <span>Photographer Studio</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            {featured ? (
              <Link
                to={`/gallery/${featured.slug}`}
                className="group block relative aspect-[16/10] bg-[#111111] overflow-hidden border border-[#E5E5E5] rounded-sm"
              >
                <img
                  src={featured.coverImage}
                  alt={featured.coupleName}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/70 via-transparent to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between text-white">
                  <div>
                    <p className="text-[10px] tracking-[0.22em] uppercase text-white/75">
                      Featured Client Gallery
                    </p>
                    <p className="mt-1 font-serif-editorial text-3xl sm:text-4xl">
                      {featured.coupleName}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white text-[#111111] text-[10px] tracking-[0.16em] uppercase rounded-sm">
                    <span>Explore</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ) : (
              <div className="relative aspect-[16/10] bg-[#111111] overflow-hidden border border-[#E5E5E5] rounded-sm">
                <img
                  src="/images/wedding-1.jpg"
                  alt="KATHA Wedding Photography"
                  className="w-full h-full object-cover opacity-85"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/70 via-transparent to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 text-white">
                  <p className="text-[10px] tracking-[0.22em] uppercase text-white/75">
                    Editorial Client Delivery
                  </p>
                  <p className="mt-1 font-serif-editorial text-3xl sm:text-4xl">
                    KATHA Atelier
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Live Client Galleries Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-[11px] tracking-[0.22em] uppercase text-[#737373]">
              Private Client Collections
            </p>
            <h2 className="mt-2 font-serif-editorial text-4xl text-[#111111] font-normal">
              Featured Wedding Galleries
            </h2>
          </div>
          <p className="text-xs text-[#737373]">
            Explore active client galleries or sign in to create and manage your own.
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="border border-[#E5E5E5] rounded-sm overflow-hidden bg-white animate-pulse"
              >
                <div className="aspect-[4/3] bg-[#F7F7F7]" />
                <div className="p-6 space-y-3">
                  <div className="h-3 w-24 bg-[#F7F7F7]" />
                  <div className="h-7 w-48 bg-[#F7F7F7]" />
                  <div className="h-3 w-full bg-[#F7F7F7]" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-8 border border-[#111111] bg-[#F7F7F7] rounded-sm text-xs text-[#111111]">
            <p className="font-medium uppercase tracking-wider">
              Supabase Schema Not Ready
            </p>
            <p className="mt-2 text-[#737373] leading-relaxed">
              {error}. Apply the SQL migrations in <code className="font-mono">supabase/migrations/</code>{' '}
              to enable live database queries.
            </p>
          </div>
        ) : galleries.length === 0 ? (
          <div className="py-16 px-6 text-center border border-dashed border-[#E5E5E5] rounded-sm">
            <p className="font-serif-editorial text-3xl text-[#111111]">
              No active client galleries published yet
            </p>
            <p className="mt-2 text-sm text-[#737373] max-w-md mx-auto">
              Sign in as a photographer to create a wedding project, or run the optional{' '}
              <code className="font-mono text-[#111111]">supabase/seed.sql</code> script after creating an account.
            </p>
            <Link
              to={isAuthenticated ? '/dashboard/weddings/new' : '/login'}
              className="mt-6 inline-flex items-center gap-2 px-6 py-3 bg-[#111111] text-white text-xs tracking-[0.16em] uppercase rounded-sm"
            >
              <span>{isAuthenticated ? 'Create Wedding Project' : 'Photographer Sign In'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {galleries.map((wedding) => (
              <article
                key={wedding.id}
                className="group border border-[#E5E5E5] hover:border-[#111111] transition-colors rounded-sm overflow-hidden bg-white flex flex-col"
              >
                <Link
                  to={`/gallery/${wedding.slug}`}
                  className="relative aspect-[4/3] bg-[#F7F7F7] overflow-hidden block"
                >
                  <img
                    src={wedding.coverImage}
                    alt={wedding.coupleName}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                  {wedding.passwordProtected && (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#111111] text-white text-[10px] tracking-[0.14em] uppercase rounded-sm">
                      <Lock className="w-3 h-3" />
                      <span>Passcode</span>
                    </span>
                  )}
                </Link>

                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-[11px] tracking-[0.16em] uppercase text-[#737373]">
                      {formatDisplayDate(wedding.weddingDate)}
                    </p>
                    <h3 className="mt-1.5 font-serif-editorial text-3xl text-[#111111]">
                      {wedding.coupleName}
                    </h3>
                    <p className="mt-2 text-xs text-[#737373]">
                      {wedding.photoCount} photos · {formatShowcaseSelectionMode(wedding)}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#E5E5E5] flex items-center justify-between">
                    <Link
                      to={`/gallery/${wedding.slug}`}
                      className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#111111] hover:opacity-70"
                    >
                      <span>Open Gallery</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <span className="text-[10px] tracking-[0.14em] uppercase text-[#737373]">
                      {wedding.submissionStatus.replace('_', ' ')}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
