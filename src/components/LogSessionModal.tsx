import { useEffect, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { ActiveMember } from '../types/membership';
import { formatDisplayDate, getSessionsLeft } from '../lib/dateUtils';

interface LogSessionModalProps {
  member: ActiveMember | null;
  onClose: () => void;
  onConfirmLog: (member: ActiveMember, sessionsUsedCount: number) => Promise<void>;
}

const QUICK_HOURS = [1, 2, 3, 4];

export function LogSessionModal({ member, onClose, onConfirmLog }: LogSessionModalProps) {
  const [hoursCount, setHoursCount] = useState<string>('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!member) return;
    setHoursCount('1');
    setError(null);
    setSubmitting(false);
  }, [member]);

  if (!member) return null;

  const numericHours = Number(hoursCount);
  const validHours = !Number.isNaN(numericHours) && numericHours > 0;
  const beforeLeft = getSessionsLeft(member);
  const afterUsed = validHours
    ? Math.round((member.sessionsUsed + numericHours) * 100) / 100
    : member.sessionsUsed;
  const afterLeft = Math.max(0, Math.round((member.sessionsTotal - afterUsed) * 100) / 100);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validHours) {
      setError('Enter how many sessions / hours were used (minimum 0.5).');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onConfirmLog(member, numericHours);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log session in Google Sheets.');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A38]/35 px-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-session-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#E6DFEF] bg-white p-6 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="log-session-title"
              className="font-display text-lg font-semibold text-[#1E1B7A]"
            >
              Log Session for {member.name}
            </h2>
            <p className="mt-1 text-xs text-[#736A8A] font-mono tabular-nums">
              {member.id} · {member.planName} · 1 session = 1 hour
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close log session modal"
            className="rounded-lg p-1.5 text-[#736A8A] transition-colors hover:bg-[#F5F1FA] hover:text-[#1F1A38] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#554D6B]">
              Sessions / hours used today
            </label>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {QUICK_HOURS.map((val) => {
                const active = numericHours === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setHoursCount(String(val))}
                    className={`min-h-10 rounded-lg border px-2 py-2 font-mono text-xs font-medium transition-colors tabular-nums ${
                      active
                        ? 'border-[#DB2777] bg-[#DB2777]/10 text-[#BE185D]'
                        : 'border-[#E6DFEF] bg-[#FCFAFD] text-[#1F1A38] hover:bg-[#F5F1FA]'
                    }`}
                  >
                    {val} {val === 1 ? 'hr' : 'hrs'}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center gap-3">
              <label htmlFor="custom-hours-input" className="text-xs text-[#736A8A] whitespace-nowrap">
                Custom hours:
              </label>
              <input
                id="custom-hours-input"
                type="number"
                min="0.5"
                step="0.5"
                value={hoursCount}
                onChange={(e) => setHoursCount(e.target.value)}
                className="min-h-10 w-28 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] tabular-nums focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] p-4 text-sm">
            <p className="text-xs font-medium text-[#736A8A]">Google Sheet update preview</p>
            {member.trackingMode === 'Duration' ? (
              <div className="mt-2 space-y-1 text-[#1F1A38]">
                <p>
                  Hours logged:{' '}
                  <span className="font-mono font-semibold tabular-nums">
                    {member.sessionsUsed} → {afterUsed} hrs
                  </span>
                </p>
                <p className="text-xs text-[#554D6B]">
                  Active until {formatDisplayDate(member.expiryDate)} (unlimited hours)
                </p>
              </div>
            ) : (
              <div className="mt-2 space-y-1 text-[#1F1A38]">
                <p>
                  Hours remaining:{' '}
                  <span className="font-mono font-semibold tabular-nums">
                    {beforeLeft} → {afterLeft} hrs
                  </span>{' '}
                  <span className="text-xs text-[#736A8A]">(of {member.sessionsTotal} hrs)</span>
                </p>
                {afterLeft <= 0 && (
                  <p className="text-xs font-medium text-[#DC2626]">
                    This uses the final remaining hours. You can move the member to Expired after
                    sending their summary card.
                  </p>
                )}
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-lg border border-[#DC2626]/25 bg-[#DC2626]/5 px-3 py-2 text-xs text-[#DC2626]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-[#E6DFEF] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-10 rounded-lg border border-[#E6DFEF] bg-white px-4 py-2 text-sm font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !validHours}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#DB2777] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Updating Sheet...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  <span>Confirm &amp; Log Session</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
