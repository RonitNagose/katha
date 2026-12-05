import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ExternalLink, Lock, MessageSquare } from 'lucide-react';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import type { Wedding } from '../../types/gallery';
import { Modal } from '../ui/Modal';
import { PasswordInput } from '../ui/PasswordInput';

interface ShareGalleryModalProps {
  open: boolean;
  onClose: () => void;
  wedding: Wedding;
}

export const ShareGalleryModal: React.FC<ShareGalleryModalProps> = ({
  open,
  onClose,
  wedding,
}) => {
  const { updateWedding, setWeddingPassword } = useGalleryStore();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<string>('');
  const [passwordError, setPasswordError] = useState<string>('');

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://katha.gallery';
  const galleryUrl = `${origin}/gallery/${wedding.slug}`;

  const shareMessage = [
    `Your wedding memories are ready! Open your private gallery using this link and select your favorite photographs.`,
    ``,
    `Gallery Link: ${galleryUrl}`,
    wedding.passwordProtected
      ? `Note: This gallery is password-protected. Please use the private passcode shared separately.`
      : null,
  ]
    .filter((line) => line !== null)
    .join('\n');

  const handleCopy = async (text: string, type: 'link' | 'message') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback ignored in restricted contexts
    }
    if (type === 'link') {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopiedMessage(true);
      window.setTimeout(() => setCopiedMessage(false), 2000);
    }
  };

  const handleTogglePasswordProtection = async () => {
    setPasswordError('');
    setPasswordStatus('');

    if (wedding.passwordProtected) {
      setSavingPassword(true);
      try {
        await setWeddingPassword(wedding.id, false);
        setNewPassword('');
        setPasswordStatus('Password protection disabled.');
      } catch (err) {
        setPasswordError(err instanceof Error ? err.message : 'Unable to update password.');
      } finally {
        setSavingPassword(false);
      }
      return;
    }

    if (!newPassword.trim()) {
      setPasswordError('Enter a passcode below, then click Save Passcode to enable.');
      return;
    }

    setSavingPassword(true);
    try {
      await setWeddingPassword(wedding.id, true, newPassword.trim());
      setNewPassword('');
      setPasswordStatus('Passcode hashed and saved securely.');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Unable to enable password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordStatus('');
    if (!newPassword.trim()) {
      setPasswordError('Please enter a non-empty passcode.');
      return;
    }
    setSavingPassword(true);
    try {
      await setWeddingPassword(wedding.id, true, newPassword.trim());
      setNewPassword('');
      setPasswordStatus('Passcode updated & existing client sessions revoked.');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Failed to save passcode.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Share ${wedding.coupleName}`}
      subtitle="Configure private client access, hashed password protection, and expiry before delivering."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-6">
        {/* Copy Gallery Link */}
        <div>
          <label className="block text-[11px] tracking-[0.16em] uppercase text-[#737373] mb-2">
            Private Gallery Link
          </label>
          <div className="flex items-stretch gap-2">
            <input
              type="text"
              readOnly
              value={galleryUrl}
              className="flex-1 px-3.5 py-2.5 text-xs font-mono bg-[#F7F7F7] border border-[#E5E5E5] rounded-sm text-[#111111]"
            />
            <button
              type="button"
              onClick={() => handleCopy(galleryUrl, 'link')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#111111] text-white text-xs tracking-[0.12em] uppercase hover:bg-[#2a2a2a] transition-colors rounded-sm shrink-0"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Password Protection */}
        <div className="p-4 border border-[#E5E5E5] rounded-sm space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-[#111111]" />
              <div>
                <p className="text-xs font-medium text-[#111111]">
                  Password Protection {wedding.passwordProtected ? '(Active)' : '(Off)'}
                </p>
                <p className="text-[11px] text-[#737373]">
                  Passcodes are bcrypt-hashed in PostgreSQL and never stored in plaintext.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              disabled={savingPassword}
              aria-checked={wedding.passwordProtected}
              onClick={handleTogglePasswordProtection}
              className={`w-11 h-6 rounded-full border transition-colors p-0.5 flex items-center shrink-0 ${
                wedding.passwordProtected
                  ? 'bg-[#111111] border-[#111111] justify-end'
                  : 'bg-[#F7F7F7] border-[#E5E5E5] justify-start'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full transition-colors ${
                  wedding.passwordProtected ? 'bg-white' : 'bg-[#737373]'
                }`}
              />
            </button>
          </div>

          <form onSubmit={handleSaveNewPassword} className="space-y-2">
            <label
              htmlFor="share-password-input"
              className="block text-[11px] tracking-[0.14em] uppercase text-[#737373]"
            >
              {wedding.passwordProtected ? 'Set New Passcode' : 'Enable With Passcode'}
            </label>
            <div className="flex items-stretch gap-2">
              <PasswordInput
                id="share-password-input"
                wrapperClassName="flex-1"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={
                  wedding.passwordProtected
                    ? 'Enter new passcode to rotate'
                    : 'Enter passcode to enable'
                }
                className="w-full px-3.5 py-2 text-xs font-mono border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
              />
              <button
                type="submit"
                disabled={savingPassword || !newPassword.trim()}
                className="px-3.5 py-2 bg-[#111111] text-white text-[11px] tracking-[0.12em] uppercase rounded-sm disabled:opacity-40"
              >
                {savingPassword ? 'Saving...' : 'Save Passcode'}
              </button>
            </div>
          </form>

          {passwordError && <p className="text-xs text-[#111111]">{passwordError}</p>}
          {passwordStatus && <p className="text-xs text-[#737373]">{passwordStatus}</p>}
        </div>

        {/* Expiry Date */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label
              htmlFor="share-expiry-date"
              className="text-[11px] tracking-[0.16em] uppercase text-[#737373]"
            >
              Gallery Expiry Date (Optional)
            </label>
            {wedding.expiryDate && (
              <button
                type="button"
                onClick={() => updateWedding(wedding.id, { expiryDate: undefined })}
                className="text-[11px] text-[#737373] hover:text-[#111111] underline"
              >
                Clear Expiry
              </button>
            )}
          </div>
          <input
            id="share-expiry-date"
            type="date"
            value={wedding.expiryDate ?? ''}
            onChange={(e) =>
              updateWedding(wedding.id, {
                expiryDate: e.target.value || undefined,
              })
            }
            className="w-full px-3.5 py-2.5 text-xs border border-[#E5E5E5] focus:border-[#111111] focus:outline-none rounded-sm"
          />
        </div>

        {/* Shareable Message */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.16em] uppercase text-[#737373]">
              <MessageSquare className="w-3.5 h-3.5" />
              Shareable Client Message
            </span>
          </div>
          <textarea
            readOnly
            rows={4}
            value={shareMessage}
            className="w-full px-3.5 py-2.5 text-xs bg-[#F7F7F7] border border-[#E5E5E5] rounded-sm text-[#111111] leading-relaxed resize-none"
          />
          <div className="mt-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => handleCopy(shareMessage, 'message')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#111111] text-[#111111] bg-white hover:bg-[#F7F7F7] text-xs tracking-[0.14em] uppercase rounded-sm transition-colors"
            >
              {copiedMessage ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedMessage ? 'Message Copied' : 'Copy Shareable Message'}</span>
            </button>

            <Link
              to={`/gallery/${wedding.slug}`}
              onClick={onClose}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#111111] text-white hover:bg-[#2a2a2a] text-xs tracking-[0.14em] uppercase rounded-sm transition-colors"
            >
              <span>Preview Customer Gallery</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </Modal>
  );
};
