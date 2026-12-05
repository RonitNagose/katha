import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CustomerLayout } from '../../components/gallery/CustomerLayout';
import { GalleryGuard } from '../../components/gallery/GalleryGuard';
import { formatDisplayDate, getSelectionLimitSummary } from '../../utils/formatters';

export const CustomerAlbumsPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();

  return (
    <GalleryGuard slug={slug}>
      {({ wedding, folderStats, totalPhotos, totalSelected }) => {
        const { mode, folderLimits } = wedding.selectionSettings;

        return (
          <CustomerLayout wedding={wedding} totalSelected={totalSelected}>
            <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-10 sm:pt-14 pb-6">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E5E5E5]">
                <div>
                  <p className="text-[11px] tracking-[0.22em] uppercase text-[#737373]">
                    {formatDisplayDate(wedding.weddingDate)}
                    {wedding.location ? ` · ${wedding.location}` : ''}
                  </p>
                  <h1 className="mt-2 font-serif-editorial text-4xl sm:text-5xl text-[#111111] font-normal">
                    Wedding Albums
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#737373]">
                  <span className="px-3 py-1.5 bg-[#F7F7F7] border border-[#E5E5E5] rounded-sm text-[#111111]">
                    {totalPhotos} photographs
                  </span>
                  <span className="px-3 py-1.5 bg-[#F7F7F7] border border-[#E5E5E5] rounded-sm">
                    {getSelectionLimitSummary(
                      wedding.selectionSettings,
                      folderStats.map((fs) => fs.folder),
                    )}
                  </span>
                </div>
              </div>

              {folderStats.length === 0 ? (
                <div className="py-24 text-center border border-dashed border-[#E5E5E5] mt-8 rounded-sm">
                  <p className="font-serif-editorial text-2xl text-[#111111]">
                    No albums available yet
                  </p>
                  <p className="mt-2 text-sm text-[#737373]">
                    Your photographer is currently curating your wedding folders.
                  </p>
                </div>
              ) : (
                <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-10">
                  {folderStats.map(({ folder, photoCount, selectedCount }) => {
                    const folderLimit =
                      folderLimits[folder.id] ?? folder.selectionLimit ?? undefined;
                    const showFolderCap =
                      (mode === 'folder' || mode === 'both') &&
                      typeof folderLimit === 'number';

                    return (
                      <Link
                        key={folder.id}
                        to={`/gallery/${wedding.slug}/albums/${folder.id}`}
                        className="group block border border-[#E5E5E5] hover:border-[#111111] transition-colors rounded-sm overflow-hidden bg-white"
                      >
                        <div className="relative aspect-[16/10] overflow-hidden bg-[#F7F7F7]">
                          <img
                            src={folder.coverImage}
                            alt={folder.name}
                            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/45 via-transparent to-transparent opacity-60 group-hover:opacity-80 transition-opacity" />

                          {selectedCount > 0 && (
                            <span className="absolute top-4 right-4 px-3 py-1 bg-[#111111] text-white text-[10px] tracking-[0.16em] uppercase rounded-sm">
                              {showFolderCap
                                ? `${selectedCount} / ${folderLimit} Selected`
                                : `${selectedCount} Selected`}
                            </span>
                          )}
                        </div>

                        <div className="p-6 flex items-center justify-between gap-4">
                          <div>
                            <h2 className="font-serif-editorial text-3xl text-[#111111] font-normal">
                              {folder.name}
                            </h2>
                            <p className="mt-1 text-xs tracking-[0.12em] uppercase text-[#737373]">
                              {photoCount} {photoCount === 1 ? 'photo' : 'photos'}
                              {' · '}
                              {showFolderCap
                                ? `${selectedCount} / ${folderLimit} selected`
                                : `${selectedCount} selected`}
                            </p>
                          </div>

                          <span className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#111111] group-hover:translate-x-1 transition-transform">
                            <span>Open</span>
                            <ArrowRight className="w-4 h-4" />
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          </CustomerLayout>
        );
      }}
    </GalleryGuard>
  );
};
