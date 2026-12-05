import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import type { DerivedFolderStats } from '../../types/gallery';

interface SubmitSelectionsModalProps {
  open: boolean;
  onClose: () => void;
  onConfirmSubmit: () => void;
  coupleName: string;
  totalSelected: number;
  folderStats: DerivedFolderStats[];
  isSubmittedSuccess: boolean;
}

export const SubmitSelectionsModal: React.FC<SubmitSelectionsModalProps> = ({
  open,
  onClose,
  onConfirmSubmit,
  coupleName,
  totalSelected,
  folderStats,
  isSubmittedSuccess,
}) => {
  return (
    <Modal open={open} onClose={onClose} maxWidthClass="max-w-md">
      {isSubmittedSuccess ? (
        <div className="py-4 text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-[#111111] text-white flex items-center justify-center mb-5">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="font-serif-editorial text-3xl text-[#111111] font-medium">
            Your selections have been submitted successfully.
          </h2>
          <p className="mt-3 text-sm text-[#737373] leading-relaxed">
            Thank you, {coupleName}. Your photographer has been notified and can now review
            your {totalSelected} chosen photographs across all wedding events.
          </p>
          <div className="mt-8">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 text-xs tracking-[0.18em] uppercase bg-[#111111] text-white hover:bg-[#2a2a2a] transition-colors rounded-sm"
            >
              Return to My Selections
            </button>
          </div>
        </div>
      ) : (
        <div>
          <p className="text-[11px] tracking-[0.2em] uppercase text-[#737373]">
            Final Confirmation
          </p>
          <h2 className="mt-2 font-serif-editorial text-3xl text-[#111111] font-medium leading-tight">
            Are you ready to submit your photo selections?
          </h2>
          <p className="mt-2 text-sm text-[#737373]">
            Review your folder breakdown before sending your curated list to your photographer.
          </p>

          <div className="mt-6 border border-[#E5E5E5] rounded-sm divide-y divide-[#E5E5E5]">
            <div className="px-4 py-3 bg-[#F7F7F7] flex items-center justify-between text-xs uppercase tracking-[0.14em]">
              <span className="text-[#737373]">Total Selected</span>
              <span className="font-semibold text-[#111111]">{totalSelected} Photos</span>
            </div>
            {folderStats.map((fs) => (
              <div
                key={fs.folder.id}
                className="px-4 py-3 flex items-center justify-between text-sm"
              >
                <span className="text-[#111111]">{fs.folder.name}</span>
                <span className="text-[#737373] tabular-nums">
                  {fs.selectedCount} {fs.selectedCount === 1 ? 'photo' : 'photos'}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-col-reverse sm:flex-row items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-5 py-2.5 text-xs tracking-[0.16em] uppercase border border-[#111111] text-[#111111] bg-white hover:bg-[#F7F7F7] transition-colors rounded-sm"
            >
              Review Choices
            </button>
            <button
              type="button"
              onClick={onConfirmSubmit}
              className="w-full sm:w-auto px-5 py-2.5 text-xs tracking-[0.16em] uppercase bg-[#111111] text-white hover:bg-[#2a2a2a] transition-colors rounded-sm"
            >
              Confirm & Submit
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};
