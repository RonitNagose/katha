import React, { useState } from 'react';
import { Upload } from 'lucide-react';
import { CURATED_COVERS } from '../../data/mockWeddings';
import { isR2Enabled, uploadCoverToR2 } from '../../services/r2StorageService';
import type { Folder, Photo } from '../../types/gallery';
import { Modal } from '../ui/Modal';

interface FolderCoverModalProps {
  open: boolean;
  onClose: () => void;
  folder: Folder | null;
  folderPhotos: Photo[];
  onSelectCover: (folderId: string, url: string) => void;
}

export const FolderCoverModal: React.FC<FolderCoverModalProps> = ({
  open,
  onClose,
  folder,
  folderPhotos,
  onSelectCover,
}) => {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  if (!folder) return null;

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const uploaded = await uploadCoverToR2(folder.weddingId, file);
      onSelectCover(folder.id, uploaded.publicUrl);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload cover.');
    } finally {
      setUploading(false);
    }
  };

  const candidates = [
    ...folderPhotos.map((p) => ({ label: p.filename, url: p.url })),
    ...CURATED_COVERS.filter(
      (c) => !folderPhotos.some((p) => p.url === c.url),
    ),
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Cover Photo · ${folder.name}`}
      subtitle="Choose an editorial cover frame from this album or studio presets."
      maxWidthClass="max-w-xl"
    >
      {isR2Enabled() && (
        <div className="mb-4 flex items-center justify-between pb-3 border-b border-[#E5E5E5]">
          <span className="text-xs text-[#737373]">Upload custom folder cover</span>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#111111] text-xs tracking-wider uppercase rounded-sm cursor-pointer hover:bg-[#F7F7F7]">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Uploading...' : 'Upload to R2'}</span>
            <input
              type="file"
              accept="image/*"
              disabled={uploading}
              onChange={(e) => void handleUploadCover(e)}
              className="hidden"
            />
          </label>
        </div>
      )}
      {error && <p className="mb-3 text-xs text-[#111111]">{error}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {candidates.map((item) => {
          const isCurrent = folder.coverImage === item.url;
          return (
            <button
              key={item.url}
              type="button"
              onClick={() => {
                onSelectCover(folder.id, item.url);
                onClose();
              }}
              className={`group text-left border rounded-sm overflow-hidden transition-colors ${
                isCurrent ? 'border-[#111111]' : 'border-[#E5E5E5] hover:border-[#111111]'
              }`}
            >
              <div className="aspect-[16/10] bg-[#F7F7F7] overflow-hidden">
                <img
                  src={item.url}
                  alt={item.label}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="px-2.5 py-1.5 flex items-center justify-between text-[10px]">
                <span className="truncate text-[#737373]">{item.label}</span>
                {isCurrent && (
                  <span className="uppercase tracking-wider font-medium text-[#111111]">
                    Current
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </Modal>
  );
};
