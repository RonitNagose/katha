import React, { useEffect, useState } from 'react';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { Toast, type ToastMessage } from '../../components/ui/Toast';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import { isR2Enabled } from '../../services/r2StorageService';
import {
  DEFAULT_BACKEND_CONFIG,
  isSupabaseConfigured,
} from '../../services/supabaseArchitecture';

export const SettingsPage: React.FC = () => {
  const { photographer, updatePhotographer } = useGalleryStore();
  const [studioName, setStudioName] = useState(photographer.studioName);
  const [photographerName, setPhotographerName] = useState(
    photographer.photographerName,
  );
  const [email, setEmail] = useState(photographer.email);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    setStudioName(photographer.studioName);
    setPhotographerName(photographer.photographerName);
    setEmail(photographer.email);
  }, [photographer]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePhotographer({
        studioName: studioName.trim() || photographer.studioName,
        photographerName: photographerName.trim() || photographer.photographerName,
        email: email.trim() || photographer.email,
      });
      setToast({ id: Date.now(), text: 'Studio profile saved to Supabase.', tone: 'dark' });
    } catch (err) {
      setToast({
        id: Date.now(),
        text: err instanceof Error ? err.message : 'Unable to save profile.',
        tone: 'outline',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl space-y-8">
        <div className="pb-6 border-b border-[#E5E5E5]">
          <p className="text-[11px] tracking-[0.2em] uppercase text-[#737373]">
            Studio Configuration
          </p>
          <h1 className="mt-1 font-serif-editorial text-4xl text-[#111111] font-normal">
            Settings
          </h1>
        </div>

        {/* Studio Profile */}
        <form
          onSubmit={handleSave}
          className="p-6 sm:p-8 border border-[#E5E5E5] bg-white rounded-sm space-y-5"
        >
          <h2 className="font-serif-editorial text-2xl text-[#111111]">
            Photographer Profile
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] tracking-[0.14em] uppercase text-[#737373] mb-1.5">
                Studio Name
              </label>
              <input
                type="text"
                value={studioName}
                onChange={(e) => setStudioName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
              />
            </div>

            <div>
              <label className="block text-[11px] tracking-[0.14em] uppercase text-[#737373] mb-1.5">
                Lead Photographer
              </label>
              <input
                type="text"
                value={photographerName}
                onChange={(e) => setPhotographerName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] tracking-[0.14em] uppercase text-[#737373] mb-1.5">
              Studio Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-[#111111] text-white text-xs tracking-[0.14em] uppercase hover:bg-[#2a2a2a] rounded-sm disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>

        {/* Supabase & Cloudflare R2 Readiness */}
        <div className="p-6 sm:p-8 border border-[#E5E5E5] bg-white rounded-sm space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-serif-editorial text-2xl text-[#111111]">
              Supabase & Cloudflare R2 Status
            </h2>
            <span className="px-2.5 py-1 border border-[#111111] text-[10px] tracking-[0.14em] uppercase rounded-sm">
              {isSupabaseConfigured() ? 'Supabase Connected' : 'Config Missing'}
            </span>
          </div>

          <p className="text-xs text-[#737373] leading-relaxed">
            Authentication, PostgreSQL persistence, Row Level Security, and server-side
            client selection validation are powered by Supabase.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2">
            <div className="p-3.5 bg-[#F7F7F7] border border-[#E5E5E5] rounded-sm">
              <p className="text-[10px] uppercase tracking-wider text-[#737373]">
                Supabase Endpoint
              </p>
              <p className="mt-1 font-mono truncate text-[#111111]">
                {DEFAULT_BACKEND_CONFIG.supabaseUrl || 'Not configured'}
              </p>
            </div>
            <div className="p-3.5 bg-[#F7F7F7] border border-[#E5E5E5] rounded-sm">
              <p className="text-[10px] uppercase tracking-wider text-[#737373]">
                Cloudflare R2 Storage
              </p>
              <p className="mt-1 font-mono text-[#111111]">
                {isR2Enabled()
                  ? `Active (${DEFAULT_BACKEND_CONFIG.r2PublicCdnUrl})`
                  : 'Metadata-only (set VITE_R2_ENABLED=true)'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </DashboardLayout>
  );
};
