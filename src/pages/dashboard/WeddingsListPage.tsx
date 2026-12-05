import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Plus, Search, Share2, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { ShareGalleryModal } from '../../components/dashboard/ShareGalleryModal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import type { GalleryStatus, Wedding } from '../../types/gallery';
import { formatBytes, formatDisplayDate } from '../../utils/formatters';

export const WeddingsListPage: React.FC = () => {
  const { weddings, getWeddingStats, deleteWedding } = useGalleryStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | GalleryStatus>('all');
  const [shareTarget, setShareTarget] = useState<Wedding | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Wedding | null>(null);

  const filtered = useMemo(() => {
    return weddings.filter((w) => {
      const matchesStatus = statusFilter === 'all' || w.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        w.coupleName.toLowerCase().includes(q) ||
        (w.location ?? '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [search, statusFilter, weddings]);

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E5E5E5]">
          <div>
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#737373]">
              Collections
            </p>
            <h1 className="mt-1 font-serif-editorial text-4xl text-[#111111] font-normal">
              My Weddings
            </h1>
          </div>

          <Link
            to="/dashboard/weddings/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] text-white text-xs tracking-[0.14em] uppercase hover:bg-[#2a2a2a] rounded-sm transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create New Wedding</span>
          </Link>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 text-[#737373] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search couples or venues..."
              className="w-full pl-10 pr-4 py-2 text-xs bg-white border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
            />
          </div>

          <div className="inline-flex items-center border border-[#E5E5E5] rounded-sm p-0.5 bg-white self-start">
            {(['all', 'active', 'draft', 'expired'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3.5 py-1.5 text-[11px] tracking-[0.14em] uppercase rounded-sm transition-colors ${
                  statusFilter === status
                    ? 'bg-[#111111] text-white'
                    : 'text-[#737373] hover:text-[#111111]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {/* Clean Editorial Table */}
        {filtered.length === 0 ? (
          <div className="py-20 text-center border border-dashed border-[#E5E5E5] rounded-sm">
            <p className="font-serif-editorial text-2xl text-[#111111]">
              No matching wedding projects
            </p>
            <p className="mt-2 text-sm text-[#737373]">
              Try adjusting your filter or create a new wedding collection.
            </p>
          </div>
        ) : (
          <div className="border border-[#E5E5E5] rounded-sm overflow-x-auto bg-white">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="border-b border-[#E5E5E5] bg-[#F7F7F7] text-[10px] tracking-[0.18em] uppercase text-[#737373]">
                  <th className="py-3.5 px-5 font-medium">Couple</th>
                  <th className="py-3.5 px-4 font-medium">Wedding Date</th>
                  <th className="py-3.5 px-4 font-medium">Photos</th>
                  <th className="py-3.5 px-4 font-medium">Selected</th>
                  <th className="py-3.5 px-4 font-medium">Storage</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5] text-xs">
                {filtered.map((wedding) => {
                  const stats = getWeddingStats(wedding.id);
                  return (
                    <tr key={wedding.id} className="hover:bg-[#F7F7F7]/60 transition-colors">
                      <td className="py-4 px-5">
                        <Link
                          to={`/dashboard/weddings/${wedding.id}`}
                          className="flex items-center gap-3.5 group"
                        >
                          <img
                            src={wedding.coverImage}
                            alt={wedding.coupleName}
                            className="w-14 h-10 object-cover rounded-sm border border-[#E5E5E5] shrink-0"
                          />
                          <div>
                            <p className="font-serif-editorial text-xl text-[#111111] group-hover:underline">
                              {wedding.coupleName}
                            </p>
                            {wedding.location && (
                              <p className="text-[11px] text-[#737373]">{wedding.location}</p>
                            )}
                          </div>
                        </Link>
                      </td>
                      <td className="py-4 px-4 text-[#737373] whitespace-nowrap">
                        {formatDisplayDate(wedding.weddingDate)}
                      </td>
                      <td className="py-4 px-4 text-[#111111] tabular-nums">
                        {stats.totalPhotos}
                      </td>
                      <td className="py-4 px-4 text-[#111111] tabular-nums">
                        {stats.totalSelected}
                      </td>
                      <td className="py-4 px-4 text-[#737373] tabular-nums whitespace-nowrap">
                        {formatBytes(stats.storageBytes)}
                      </td>
                      <td className="py-4 px-4">
                        <span className="inline-block px-2.5 py-0.5 text-[10px] tracking-[0.14em] uppercase border border-[#111111] text-[#111111] rounded-sm">
                          {wedding.status}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right">
                        <div className="inline-flex items-center gap-3">
                          <Link
                            to={`/dashboard/weddings/${wedding.id}`}
                            className="text-[11px] tracking-[0.12em] uppercase text-[#111111] hover:underline"
                          >
                            Open
                          </Link>
                          <button
                            type="button"
                            onClick={() => setShareTarget(wedding)}
                            aria-label={`Share ${wedding.coupleName}`}
                            className="p-1.5 text-[#737373] hover:text-[#111111]"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                          <Link
                            to={`/gallery/${wedding.slug}`}
                            aria-label={`Preview ${wedding.coupleName}`}
                            className="p-1.5 text-[#737373] hover:text-[#111111]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(wedding)}
                            aria-label={`Delete ${wedding.coupleName}`}
                            className="p-1.5 text-[#737373] hover:text-[#111111]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {shareTarget && (
        <ShareGalleryModal
          open={Boolean(shareTarget)}
          onClose={() => setShareTarget(null)}
          wedding={shareTarget}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            void deleteWedding(deleteTarget.id);
          }
        }}
        title="Delete Wedding Project?"
        message={`This will permanently remove "${deleteTarget?.coupleName}" along with all event folders and photographs.`}
        confirmLabel="Delete Project"
      />
    </DashboardLayout>
  );
};
