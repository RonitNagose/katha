import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload } from 'lucide-react';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { PasswordInput } from '../../components/ui/PasswordInput';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import { CURATED_COVERS } from '../../data/mockWeddings';
import { isR2Enabled, uploadCoverToR2 } from '../../services/r2StorageService';

export const CreateWeddingPage: React.FC = () => {
  const { createWedding, updateWedding } = useGalleryStore();
  const navigate = useNavigate();

  const [coupleName, setCoupleName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [weddingDate, setWeddingDate] = useState('2026-12-12');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [coverImage, setCoverImage] = useState(CURATED_COVERS[0].url);
  const [pendingCoverFile, setPendingCoverFile] = useState<File | null>(null);
  const [galleryPassword, setGalleryPassword] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!coupleName.trim()) {
      nextErrors.coupleName = 'Couple name is required.';
    }
    if (!weddingDate) {
      nextErrors.weddingDate = 'Wedding date is required.';
    }
    if (clientEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail.trim())) {
      nextErrors.clientEmail = 'Please enter a valid email address.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const created = await createWedding({
        coupleName,
        clientEmail,
        clientPhone,
        weddingDate,
        location,
        description,
        coverImage: coverImage.trim() || CURATED_COVERS[0].url,
        galleryPassword,
        expiryDate,
      });

      if (pendingCoverFile && isR2Enabled()) {
        try {
          const uploaded = await uploadCoverToR2(created.id, pendingCoverFile);
          await updateWedding(created.id, { coverImage: uploaded.publicUrl });
        } catch {
          // Wedding created with fallback cover; photographer can retry in Edit Project
        }
      }

      navigate(`/dashboard/weddings/${created.id}`);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to create wedding project.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl space-y-8">
        <div>
          <Link
            to="/dashboard/weddings"
            className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#737373] hover:text-[#111111]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Weddings</span>
          </Link>
          <h1 className="mt-4 font-serif-editorial text-4xl text-[#111111] font-normal">
            Create Wedding Project
          </h1>
          <p className="mt-2 text-sm text-[#737373]">
            Default folders (Haldi, Mehendi, Wedding, Reception) are created automatically
            in Supabase and can be customized afterwards.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-8 border border-[#E5E5E5] bg-white p-6 sm:p-8 rounded-sm"
        >
          {/* Couple & Event */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="couple-name"
                className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
              >
                Couple Name *
              </label>
              <input
                id="couple-name"
                type="text"
                value={coupleName}
                onChange={(e) => {
                  setCoupleName(e.target.value);
                  setErrors((prev) => ({ ...prev, coupleName: '' }));
                }}
                placeholder="e.g., Kabir & Meera"
                className="w-full px-4 py-3 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
              />
              {errors.coupleName && (
                <p className="mt-1.5 text-xs text-[#111111]">{errors.coupleName}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="wedding-date"
                className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
              >
                Wedding Date *
              </label>
              <input
                id="wedding-date"
                type="date"
                value={weddingDate}
                onChange={(e) => {
                  setWeddingDate(e.target.value);
                  setErrors((prev) => ({ ...prev, weddingDate: '' }));
                }}
                className="w-full px-4 py-3 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
              />
              {errors.weddingDate && (
                <p className="mt-1.5 text-xs text-[#111111]">{errors.weddingDate}</p>
              )}
            </div>
          </div>

          {/* Client Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="client-email"
                className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
              >
                Client Email (Optional)
              </label>
              <input
                id="client-email"
                type="email"
                value={clientEmail}
                onChange={(e) => {
                  setClientEmail(e.target.value);
                  setErrors((prev) => ({ ...prev, clientEmail: '' }));
                }}
                placeholder="couple@example.com"
                className="w-full px-4 py-3 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
              />
              {errors.clientEmail && (
                <p className="mt-1.5 text-xs text-[#111111]">{errors.clientEmail}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="client-phone"
                className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
              >
                Client Phone (Optional)
              </label>
              <input
                id="client-phone"
                type="tel"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+91 98200 00000"
                className="w-full px-4 py-3 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
              />
            </div>
          </div>

          {/* Venue & Description */}
          <div>
            <label
              htmlFor="wedding-location"
              className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
            >
              Venue / City (Optional)
            </label>
            <input
              id="wedding-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Umaid Bhawan Palace, Jodhpur"
              className="w-full px-4 py-3 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
            />
          </div>

          <div>
            <label
              htmlFor="project-description"
              className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
            >
              Project Description (Optional)
            </label>
            <textarea
              id="project-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="A brief editorial note shown on the client's About this Wedding page..."
              className="w-full px-4 py-3 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
            />
          </div>

          {/* Cover Photo Picker */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="block text-[11px] tracking-[0.16em] uppercase text-[#737373]">
                Cover Photograph
              </span>
              {isR2Enabled() && (
                <label className="inline-flex items-center gap-1.5 text-xs text-[#111111] hover:underline cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {pendingCoverFile
                      ? `Selected: ${pendingCoverFile.name}`
                      : 'Upload Custom Cover to R2'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setPendingCoverFile(f);
                    }}
                    className="hidden"
                  />
                </label>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {CURATED_COVERS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setCoverImage(preset.url)}
                  className={`relative aspect-[16/10] overflow-hidden rounded-sm border-2 transition-all ${
                    coverImage === preset.url
                      ? 'border-[#111111]'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
            <div>
              <label
                htmlFor="cover-image-url"
                className="block text-[10px] tracking-[0.14em] uppercase text-[#737373] mb-1.5"
              >
                Or Cover Image URL
              </label>
              <input
                id="cover-image-url"
                type="text"
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="/images/wedding-1.jpg or https://..."
                className="w-full px-3.5 py-2 text-xs font-mono border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
              />
            </div>
          </div>

          {/* Access Control */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-[#E5E5E5]">
            <div>
              <label
                htmlFor="gallery-password"
                className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
              >
                Gallery Password (Optional)
              </label>
              <PasswordInput
                id="gallery-password"
                value={galleryPassword}
                onChange={(e) => setGalleryPassword(e.target.value)}
                placeholder="Hashed securely on save"
                className="w-full px-4 py-3 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
              />
            </div>

            <div>
              <label
                htmlFor="gallery-expiry"
                className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2"
              >
                Gallery Expiry Date (Optional)
              </label>
              <input
                id="gallery-expiry"
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-4 py-3 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
              />
            </div>
          </div>

          {submitError && (
            <div className="p-3 border border-[#111111] bg-[#F7F7F7] text-xs text-[#111111] rounded-sm">
              {submitError}
            </div>
          )}

          <div className="pt-4 border-t border-[#E5E5E5] flex items-center justify-end gap-3">
            <Link
              to="/dashboard/weddings"
              className="px-5 py-3 text-xs tracking-[0.16em] uppercase border border-[#111111] text-[#111111] hover:bg-[#F7F7F7] rounded-sm"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 text-xs tracking-[0.16em] uppercase bg-[#111111] text-white hover:bg-[#2a2a2a] rounded-sm disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Wedding Project'}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
};
