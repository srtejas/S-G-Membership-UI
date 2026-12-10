import { useState } from 'react';
import { AlertCircle, Check, Loader2, X } from 'lucide-react';
import { ConfirmRequest } from '../types/membership';

interface ConfirmMutationModalProps {
  request: ConfirmRequest | null;
  onClose: () => void;
}

export function ConfirmMutationModal({ request, onClose }: ConfirmMutationModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!request) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await request.onConfirm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update Google Sheets.');
    } finally {
      setSubmitting(false);
    }
  };

  const isDanger = request.tone === 'danger';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A38]/35 px-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#E6DFEF] bg-white p-6 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="confirm-modal-title"
              className="font-display text-lg font-semibold text-[#1E1B7A]"
            >
              {request.title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#554D6B]">
              {request.description}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close confirmation dialog"
            className="rounded-lg p-1.5 text-[#736A8A] transition-colors hover:bg-[#F5F1FA] hover:text-[#1F1A38] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {request.details.length > 0 && (
          <div className="mt-4 border-y border-[#E6DFEF] py-3">
            <p className="text-xs font-medium text-[#736A8A]">Google Sheet update summary</p>
            <ul className="mt-2 space-y-1.5 text-sm text-[#1F1A38]">
              {request.details.map((detail, idx) => (
                <li key={idx} className="flex items-baseline gap-2">
                  <span className="text-[#736A8A]" aria-hidden="true">
                    ·
                  </span>
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#DC2626]/25 bg-[#DC2626]/5 px-3 py-2.5 text-sm text-[#DC2626]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-10 rounded-lg border border-[#E6DFEF] bg-white px-4 py-2 text-sm font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 ${
              isDanger
                ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                : 'bg-[#DB2777] hover:bg-[#BE185D]'
            }`}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Updating Sheet...</span>
              </>
            ) : (
              <>
                <Check className="h-4 w-4" />
                <span>{request.confirmLabel}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
