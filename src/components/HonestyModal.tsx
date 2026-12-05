import React from 'react';
import { ShieldAlert, Sparkles } from 'lucide-react';

interface HonestyModalProps {
  open: boolean;
  summaryText: string;
  quote: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const HonestyModal: React.FC<HonestyModalProps> = ({
  open,
  summaryText,
  quote,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <div className="card modal-pop w-full max-w-md p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'rgba(201,146,75,0.16)', color: 'var(--amber)' }}
          >
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold">Honesty Check Before Saving</h3>
            <p className="text-xs mt-0.5 font-semibold" style={{ color: 'var(--accent)' }}>
              {summaryText}
            </p>
          </div>
        </div>

        <div className="subtle-box p-4 text-sm leading-relaxed italic" style={{ color: 'var(--text-main)' }}>
          <div className="flex items-center gap-1.5 not-italic text-xs font-semibold mb-1.5" style={{ color: 'var(--amber)' }}>
            <Sparkles className="w-3.5 h-3.5" />
            <span>Self-Accountability Promise</span>
          </div>
          “{quote}”
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{ borderColor: 'var(--border-soft)', color: 'var(--text-muted)' }}
          >
            Let Me Re-check
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-95"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Yes, I Am Being 100% Honest
          </button>
        </div>
      </div>
    </div>
  );
};
