import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, FolderOpen, Share2, Upload } from 'lucide-react';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { ShareGalleryModal } from '../../components/dashboard/ShareGalleryModal';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import type { Wedding } from '../../types/gallery';
import { formatBytes, formatDisplayDate } from '../../utils/formatters';

export const OverviewPage: React.FC = () => {
  const { weddings, dashboardLoading, dashboardError, getWeddingStats } = useGalleryStore();
  const [shareWedding, setShareWedding] = useState<Wedding | null>(null);

  const totalWeddings = weddings.length;
  const activeGalleries = weddings.filter((w) => w.status === 'active').length;
  const weddingStatsList = weddings.map((w) => getWeddingStats(w.id));
  const totalPhotos = weddingStatsList.reduce((acc, s) => acc + s.totalPhotos, 0);
  const totalStorageBytes = weddingStatsList.reduce((acc, s) => acc + s.storageBytes, 0);

  const statsCards = [
    { label: 'Total Weddings', value: String(totalWeddings) },
    { label: 'Active Galleries', value: String(activeGalleries) },
    { label: 'Total Photos', value: totalPhotos.toLocaleString() },
    { label: 'Storage Used', value: formatBytes(totalStorageBytes) },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-10">
        {/* Intro & Quick Actions */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E5E5E5]">
          <div>
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#737373]">
              Studio Overview
            </p>
            <h1 className="mt-1 font-serif-editorial text-4xl text-[#111111] font-normal">
              Wedding Archives
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/dashboard/upload"
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#111111] text-[#111111] bg-white hover:bg-[#F7F7F7] text-xs tracking-[0.14em] uppercase rounded-sm transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Photos</span>
            </Link>
            <Link
              to="/dashboard/selections"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#111111] text-white hover:bg-[#2a2a2a] text-xs tracking-[0.14em] uppercase rounded-sm transition-colors"
            >
              <span>Customer Selections</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {dashboardError && (
          <div className="p-4 border border-[#111111] bg-[#F7F7F7] text-xs text-[#111111] rounded-sm">
            {dashboardError}
          </div>
        )}

        {/* Monochrome Statistics Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statsCards.map((card) => (
            <div
              key={card.label}
              className="p-6 bg-white border border-[#E5E5E5] rounded-sm"
            >
              <p className="text-[11px] tracking-[0.16em] uppercase text-[#737373]">
                {card.label}
              </p>
              <p className="mt-3 font-serif-editorial text-4xl text-[#111111] tabular-nums">
                {card.value}
              </p>
            </div>
          ))}
        </div>

        {/* Recent Wedding Projects */}
        <div>
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-serif-editorial text-2xl text-[#111111]">
              Recent Wedding Projects
            </h2>
            <Link
              to="/dashboard/weddings"
              className="text-xs tracking-[0.14em] uppercase text-[#737373] hover:text-[#111111] transition-colors"
            >
              View All ({weddings.length})
            </Link>
          </div>

          {dashboardLoading && weddings.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-72 border border-[#E5E5E5] bg-[#F7F7F7] animate-pulse rounded-sm" />
              ))}
            </div>
          ) : weddings.length === 0 ? (
            <div className="py-16 px-6 text-center border border-dashed border-[#E5E5E5] rounded-sm">
              <p className="font-serif-editorial text-3xl text-[#111111]">
                Create your first wedding gallery
              </p>
              <p className="mt-2 text-sm text-[#737373]">
                Organize events into folders, configure client selection limits, and share a private link.
              </p>
              <Link
                to="/dashboard/weddings/new"
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] text-white text-xs tracking-[0.14em] uppercase rounded-sm"
              >
                <span>Create New Wedding</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {weddings.map((wedding) => {
                const stats = getWeddingStats(wedding.id);
                return (
                  <article
                    key={wedding.id}
                    className="group border border-[#E5E5E5] hover:border-[#111111] transition-colors rounded-sm overflow-hidden bg-white flex flex-col"
                  >
                    <Link
                      to={`/dashboard/weddings/${wedding.id}`}
                      className="relative aspect-[16/10] bg-[#F7F7F7] overflow-hidden block"
                    >
                      <img
                        src={wedding.coverImage}
                        alt={wedding.coupleName}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                      />
                      <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#111111] text-white text-[10px] tracking-[0.16em] uppercase rounded-sm">
                        {wedding.status}
                      </span>
                      <span className="absolute top-3 right-3 px-2.5 py-1 bg-white/95 text-[#111111] border border-[#E5E5E5] text-[10px] tracking-[0.14em] uppercase rounded-sm">
                        {wedding.submissionStatus.replace('_', ' ')}
                      </span>
                    </Link>

                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-[11px] tracking-[0.14em] uppercase text-[#737373]">
                          {formatDisplayDate(wedding.weddingDate)}
                        </p>
                        <Link to={`/dashboard/weddings/${wedding.id}`}>
                          <h3 className="mt-1 font-serif-editorial text-3xl text-[#111111] hover:opacity-75 transition-opacity">
                            {wedding.coupleName}
                          </h3>
                        </Link>

                        <div className="mt-4 pt-4 border-t border-[#E5E5E5] grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-[#737373]">
                              Selected
                            </p>
                            <p className="mt-0.5 font-medium text-[#111111]">
                              {stats.totalSelected}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-[#737373]">
                              Photos
                            </p>
                            <p className="mt-0.5 font-medium text-[#111111]">
                              {stats.totalPhotos}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-[#737373]">
                              Storage
                            </p>
                            <p className="mt-0.5 font-medium text-[#111111]">
                              {formatBytes(stats.storageBytes)}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 pt-4 border-t border-[#E5E5E5] flex items-center justify-between gap-2">
                        <Link
                          to={`/dashboard/weddings/${wedding.id}`}
                          className="inline-flex items-center gap-1.5 text-xs tracking-[0.12em] uppercase text-[#111111] hover:opacity-70"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>Manage</span>
                        </Link>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setShareWedding(wedding)}
                            className="inline-flex items-center gap-1.5 text-xs tracking-[0.12em] uppercase text-[#737373] hover:text-[#111111]"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>Share</span>
                          </button>
                          <Link
                            to={`/gallery/${wedding.slug}`}
                            className="inline-flex items-center gap-1.5 text-xs tracking-[0.12em] uppercase text-[#737373] hover:text-[#111111]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Client View</span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {shareWedding && (
        <ShareGalleryModal
          open={Boolean(shareWedding)}
          onClose={() => setShareWedding(null)}
          wedding={shareWedding}
        />
      )}
    </DashboardLayout>
  );
};
