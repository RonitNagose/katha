import React, { useState } from 'react';
import { Upload } from 'lucide-react';
import { CURATED_COVERS } from '../../data/mockWeddings';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import { isR2Enabled, uploadCoverToR2 } from '../../services/r2StorageService';
import type { GalleryStatus, Wedding } from '../../types/gallery';
import { Modal } from '../ui/Modal';

interface EditProjectModalProps {
  open: boolean;
  onClose: () => void;
  wedding: Wedding;
  onSaved?: () => void;
}

export const EditProjectModal: React.FC<EditProjectModalProps> = ({
  open,
  onClose,
  wedding,
  onSaved,
}) => {
  const { updateWedding } = useGalleryStore();
  const [coupleName, setCoupleName] = useState(wedding.coupleName);
  const [clientEmail, setClientEmail] = useState(wedding.clientEmail ?? '');
  const [clientPhone, setClientPhone] = useState(wedding.clientPhone ?? '');
  const [weddingDate, setWeddingDate] = useState(wedding.weddingDate);
  const [location, setLocation] = useState(wedding.location ?? '');
  const [description, setDescription] = useState(wedding.description ?? '');
  const [coverImage, setCoverImage] = useState(wedding.coverImage);
  const [status, setStatus] = useState<GalleryStatus>(wedding.status);
  const [isPublicShowcase, setIsPublicShowcase] = useState(
    Boolean(wedding.isPublicShowcase),
  );
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [error, setError] = useState('');

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setError('');
    try {
      const uploaded = await uploadCoverToR2(wedding.id, file);
      setCoverImage(uploaded.publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload cover to R2.');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coupleName.trim()) {
      setError('Couple name is required.');
      return;
    }
    if (!weddingDate) {
      setError('Wedding date is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await updateWedding(wedding.id, {
        coupleName: coupleName.trim(),
        clientEmail: clientEmail.trim() || undefined,
        clientPhone: clientPhone.trim() || undefined,
        weddingDate,
        location: location.trim() || undefined,
        description: description.trim() || undefined,
        coverImage: coverImage.trim() || wedding.coverImage,
        status,
        isPublicShowcase,
      });
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit Wedding Project"
      subtitle="Update couple details, gallery status, or editorial cover photograph."
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] tracking-[0.14em] uppercase text-[#737373] mb-1.5">
              Couple Name *
            </label>
            <input
              type="text"
              value={coupleName}
              onChange={(e) => setCoupleName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] tracking-[0.14em] uppercase text-[#737373] mb-1.5">
              Wedding Date *
            </label>
            <input
              type="date"
              value={weddingDate}
              onChange={(e) => setWeddingDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] tracking-[0.14em] uppercase text-[#737373] mb-1.5">
              Client Email
            </label>
            <input
              type="email"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] tracking-[0.14em] uppercase text-[#737373] mb-1.5">
              Client Phone
            </label>
            <input
              type="tel"
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] tracking-[0.14em] uppercase text-[#737373] mb-1.5">
              Location / Venue
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] tracking-[0.14em] uppercase text-[#737373] mb-1.5">
              Gallery Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as GalleryStatus)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm bg-white"
            >
              <option value="active">Active</option>
              <option value="draft">Draft</option>
              <option value="expired">Expired</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-[11px] tracking-[0.14em] uppercase text-[#737373] mb-1.5">
            Project Description
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
          />
        </div>

        <div className="p-3.5 border border-[#E5E5E5] rounded-sm flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#111111]">
              Feature on Public Showcase
            </p>
            <p className="text-[11px] text-[#737373]">
              Private client galleries stay hidden from `/` unless enabled here.
            </p>
          </div>
          <input
            type="checkbox"
            checked={isPublicShowcase}
            onChange={(e) => setIsPublicShowcase(e.target.checked)}
            aria-label="Feature on Public Showcase"
            className="w-4 h-4 accent-[#111111]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[11px] tracking-[0.14em] uppercase text-[#737373]">
              Cover Photograph
            </p>
            {isR2Enabled() && (
              <label className="inline-flex items-center gap-1.5 text-xs text-[#111111] hover:underline cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingCover ? 'Uploading...' : 'Upload Cover to R2'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingCover}
                  onChange={(e) => void handleCoverUpload(e)}
                  className="hidden"
                />
              </label>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {CURATED_COVERS.map((c) => (
              <button
                key={c.url}
                type="button"
                onClick={() => setCoverImage(c.url)}
                className={`relative aspect-[16/10] overflow-hidden rounded-sm border-2 transition-all ${
                  coverImage === c.url ? 'border-[#111111]' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <img src={c.url} alt={c.label} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-xs text-[#111111]">{error}</p>}

        <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#E5E5E5]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs tracking-[0.14em] uppercase border border-[#111111] text-[#111111] rounded-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-xs tracking-[0.14em] uppercase bg-[#111111] text-white hover:bg-[#2a2a2a] rounded-sm disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
