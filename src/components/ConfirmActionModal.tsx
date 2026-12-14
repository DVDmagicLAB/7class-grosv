import type { ReactNode } from 'react';
import { X } from 'lucide-react';

interface ConfirmActionModalProps {
  open: boolean;
  title: string;
  description: string;
  details?: Array<{ label: string; value: string }>;
  confirmLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  busyLabel?: string;
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Custom confirmation dialog gating every Google Classroom and Google Drive write operation.
 */
export function ConfirmActionModal({
  open,
  title,
  description,
  details,
  confirmLabel,
  cancelLabel = 'Скасувати',
  busy = false,
  busyLabel = 'Виконання…',
  children,
  onConfirm,
  onCancel,
}: ConfirmActionModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#2B3440] rounded-xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#2B3440] flex items-center justify-between gap-3">
          <h2
            id="confirm-modal-title"
            className="font-display font-bold text-base sm:text-lg text-[#0F172A] dark:text-[#F3F4F6]"
          >
            {title}
          </h2>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Закрити вікно"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6] hover:bg-slate-100 dark:hover:bg-[#1C232D] disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-600 dark:text-[#9CA3AF] leading-relaxed">
            {description}
          </p>

          {details && details.length > 0 && (
            <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0E1116] border border-slate-200 dark:border-[#2B3440] divide-y divide-slate-200/70 dark:divide-[#2B3440] text-xs sm:text-sm">
              {details.map((row) => (
                <div key={row.label} className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                  <span className="text-slate-500 dark:text-[#9CA3AF] shrink-0">{row.label}</span>
                  <span className="font-medium text-[#0F172A] dark:text-[#F3F4F6] text-right break-words">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {children}
        </div>

        <div className="px-6 py-4 bg-[#F8FAFC] dark:bg-[#1C232D]/60 border-t border-slate-200 dark:border-[#2B3440] flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-[#2B3440] bg-white dark:bg-[#161B22] text-slate-700 dark:text-[#F3F4F6] hover:bg-slate-50 dark:hover:bg-[#1C232D] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#4338CA] hover:bg-[#3730A3] text-white dark:bg-[#E0A83B] dark:hover:bg-[#F0B94E] dark:text-[#0E1116] disabled:opacity-50"
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
