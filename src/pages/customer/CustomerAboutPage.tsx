import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Calendar, MapPin } from 'lucide-react';
import { CustomerLayout } from '../../components/gallery/CustomerLayout';
import { GalleryGuard } from '../../components/gallery/GalleryGuard';
import { formatDisplayDate, getSelectionLimitSummary } from '../../utils/formatters';

export const CustomerAboutPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();

  return (
    <GalleryGuard slug={slug}>
      {({ wedding, folderStats, totalPhotos, totalSelected, photographer }) => (
        <CustomerLayout wedding={wedding} totalSelected={totalSelected}>
          <section className="max-w-5xl mx-auto px-4 sm:px-8 pt-12 sm:pt-16">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-center">
              <div className="md:col-span-6">
                <div className="aspect-[4/5] bg-[#F7F7F7] border border-[#E5E5E5] overflow-hidden rounded-sm">
                  <img
                    src={wedding.coverImage}
                    alt={wedding.coupleName}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="md:col-span-6 space-y-6">
                <p className="text-[11px] tracking-[0.24em] uppercase text-[#737373]">
                  About This Wedding
                </p>
                <h1 className="font-serif-editorial text-5xl text-[#111111] font-normal leading-tight">
                  {wedding.coupleName}
                </h1>

                <div className="space-y-2 text-sm text-[#737373]">
                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-[#111111]" />
                    <span>{formatDisplayDate(wedding.weddingDate)}</span>
                  </div>
                  {wedding.location && (
                    <div className="flex items-center gap-2.5">
                      <MapPin className="w-4 h-4 text-[#111111]" />
                      <span>{wedding.location}</span>
                    </div>
                  )}
                </div>

                <p className="text-sm text-[#111111]/85 leading-relaxed">
                  {wedding.description ||
                    'A private wedding collection documented in natural light and preserved in high resolution.'}
                </p>

                <div className="pt-4 border-t border-[#E5E5E5] grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="uppercase tracking-[0.14em] text-[#737373]">
                      Archive Size
                    </p>
                    <p className="mt-1 text-sm font-medium text-[#111111]">
                      {totalPhotos} photographs across {folderStats.length} events
                    </p>
                  </div>
                  <div>
                    <p className="uppercase tracking-[0.14em] text-[#737373]">
                      Selection Guide
                    </p>
                    <p className="mt-1 text-sm font-medium text-[#111111]">
                      {getSelectionLimitSummary(
                        wedding.selectionSettings,
                        folderStats.map((fs) => fs.folder),
                      )}
                    </p>
                  </div>
                </div>

                <div className="pt-2">
                  <Link
                    to={`/gallery/${wedding.slug}/albums`}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-[#111111] text-white text-xs tracking-[0.18em] uppercase hover:bg-[#2a2a2a] transition-colors rounded-sm"
                  >
                    <span>Browse Wedding Albums</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>

            <div className="mt-16 p-8 bg-[#F7F7F7] border border-[#E5E5E5] rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-[11px] tracking-[0.2em] uppercase text-[#737373]">
                  Photographed & Archived By
                </p>
                <p className="mt-1 font-serif-editorial text-2xl text-[#111111]">
                  {photographer.studioName} · {photographer.photographerName}
                </p>
              </div>
              {photographer.email && (
                <p className="text-xs text-[#737373]">{photographer.email}</p>
              )}
            </div>
          </section>
        </CustomerLayout>
      )}
    </GalleryGuard>
  );
};
