import React from 'react';
import { Link } from 'react-router-dom';
import { HardDrive } from 'lucide-react';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import { DEFAULT_BACKEND_CONFIG } from '../../services/supabaseArchitecture';
import { formatBytes } from '../../utils/formatters';

export const StoragePage: React.FC = () => {
  const { weddings, photographer, getWeddingStats } = useGalleryStore();

  const statsList = weddings.map((w) => ({
    wedding: w,
    stats: getWeddingStats(w.id),
  }));
  const totalUsedBytes = statsList.reduce((acc, item) => acc + item.stats.storageBytes, 0);
  const totalPhotosCount = statsList.reduce((acc, item) => acc + item.stats.totalPhotos, 0);
  const usedPercent = Math.min(
    100,
    (totalUsedBytes / photographer.storageQuotaBytes) * 100,
  );

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div className="pb-6 border-b border-[#E5E5E5]">
          <p className="text-[11px] tracking-[0.2em] uppercase text-[#737373]">
            Metadata Quota & Future R2 Archive
          </p>
          <h1 className="mt-1 font-serif-editorial text-4xl text-[#111111] font-normal">
            Storage Overview
          </h1>
        </div>

        <div className="p-6 sm:p-8 border border-[#E5E5E5] bg-white rounded-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-sm border border-[#E5E5E5] flex items-center justify-center">
                <HardDrive className="w-4 h-4 text-[#111111]" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#111111]">
                  Target Bucket: <span className="font-mono">{DEFAULT_BACKEND_CONFIG.r2BucketName}</span>
                </p>
                <p className="text-[11px] text-[#737373]">
                  {formatBytes(totalUsedBytes)} tracked of{' '}
                  {formatBytes(photographer.storageQuotaBytes)} · {totalPhotosCount} photo
                  metadata records
                </p>
              </div>
            </div>

            <span className="text-xs text-[#737373]">
              Virtual client selection collections (0 B extra storage)
            </span>
          </div>

          <div className="w-full h-2 bg-[#F7F7F7] border border-[#E5E5E5] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#111111]"
              style={{ width: `${Math.max(1.5, usedPercent)}%` }}
            />
          </div>
        </div>

        <div className="border border-[#E5E5E5] bg-white rounded-sm overflow-hidden">
          <div className="px-6 py-4 bg-[#F7F7F7] border-b border-[#E5E5E5]">
            <h2 className="text-xs font-medium tracking-[0.16em] uppercase text-[#111111]">
              Storage Breakdown by Wedding
            </h2>
          </div>

          <div className="divide-y divide-[#E5E5E5]">
            {statsList.map(({ wedding, stats }) => {
              const share =
                totalUsedBytes > 0
                  ? Math.round((stats.storageBytes / totalUsedBytes) * 100)
                  : 0;
              return (
                <div
                  key={wedding.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <Link
                      to={`/dashboard/weddings/${wedding.id}`}
                      className="font-serif-editorial text-2xl text-[#111111] hover:underline"
                    >
                      {wedding.coupleName}
                    </Link>
                    <p className="text-xs text-[#737373] mt-0.5">
                      {stats.totalPhotos} photos · {stats.totalSelected} client selected (0 B
                      extra storage)
                    </p>
                  </div>

                  <div className="flex items-center gap-4 sm:w-64 justify-end">
                    <div className="flex-1 h-1.5 bg-[#F7F7F7] border border-[#E5E5E5] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#111111]"
                        style={{ width: `${Math.max(4, share)}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium text-[#111111] tabular-nums w-20 text-right">
                      {formatBytes(stats.storageBytes)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
