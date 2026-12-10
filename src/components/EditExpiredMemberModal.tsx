import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ExpiredMember, PlanConfig } from '../types/membership';
import { extractIndianLocalDigits, formatPhoneWithPlus91 } from '../lib/dateUtils';

interface EditExpiredMemberModalProps {
  member: ExpiredMember | null;
  plans: PlanConfig[];
  onClose: () => void;
  onSubmit: (updated: ExpiredMember) => void;
}

export function EditExpiredMemberModal({
  member,
  plans,
  onClose,
  onSubmit,
}: EditExpiredMemberModalProps) {
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [localPhone, setLocalPhone] = useState('');
  const [lastPlanName, setLastPlanName] = useState('');
  const [sessionsCompleted, setSessionsCompleted] = useState(0);
  const [startDate, setStartDate] = useState('');
  const [expiredOn, setExpiredOn] = useState('');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!member) return;
    setError(null);
    setId(member.id);
    setName(member.name);
    setLocalPhone(extractIndianLocalDigits(member.phone));
    setLastPlanName(member.lastPlanName || plans[0]?.name || 'Lite');
    setSessionsCompleted(member.sessionsCompleted);
    setStartDate(member.startDate);
    setExpiredOn(member.expiredOn);
    setReason(member.reason);
    setNotes(member.notes);
  }, [member, plans]);

  if (!member) return null;

  const handlePhoneInputChange = (rawValue: string) => {
    const digitsOnly = rawValue.replace(/[^0-9]/g, '');
    if (digitsOnly.length > 10) {
      setLocalPhone(extractIndianLocalDigits(digitsOnly));
    } else {
      setLocalPhone(digitsOnly);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawDigits = localPhone.replace(/[^0-9]/g, '');
    const digits = rawDigits.length > 10 ? extractIndianLocalDigits(rawDigits) : rawDigits;
    if (!id.trim()) {
      setError('Member ID is mandatory.');
      return;
    }
    if (!name.trim()) {
      setError('Full name is mandatory.');
      return;
    }
    if (digits.length !== 10) {
      setError('Please enter a valid 10-digit WhatsApp mobile number (+91).');
      return;
    }
    if (!lastPlanName.trim()) {
      setError('Plan name is mandatory.');
      return;
    }
    if (!startDate || !expiredOn) {
      setError('Start date and Expired On date are mandatory.');
      return;
    }

    onSubmit({
      rowNumber: member.rowNumber,
      id: id.trim(),
      name: name.trim(),
      phone: formatPhoneWithPlus91(digits),
      lastPlanName: lastPlanName.trim(),
      sessionsCompleted: Math.max(0, Number(sessionsCompleted) || 0),
      startDate,
      expiredOn,
      reason: reason.trim() || 'Expired',
      notes: notes.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F1A38]/35 px-4 py-6 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-expired-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#E6DFEF] bg-white p-6 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="edit-expired-title"
              className="font-display text-lg font-semibold text-[#1E1B7A]"
            >
              Edit Expired Entry
            </h2>
            <p className="mt-1 text-xs text-[#736A8A]">
              Update expired member details directly in the Expired Members Google Sheet tab.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit expired member form"
            className="rounded-lg p-1.5 text-[#736A8A] transition-colors hover:bg-[#F5F1FA] hover:text-[#1F1A38]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="exp-id">
                Member ID <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="exp-id"
                type="text"
                required
                value={id}
                onChange={(e) => setId(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="exp-name">
                Full name <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="exp-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="exp-phone">
                WhatsApp phone <span className="text-[#DC2626]">*</span>
              </label>
              <div className="mt-1.5 flex overflow-hidden rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] focus-within:border-[#DB2777] focus-within:bg-white">
                <span className="inline-flex items-center border-r border-[#E6DFEF] bg-[#F5F1FA] px-3 font-mono text-sm font-medium text-[#554D6B]">
                  +91
                </span>
                <input
                  id="exp-phone"
                  type="tel"
                  inputMode="numeric"
                  required
                  value={localPhone}
                  onChange={(e) => handlePhoneInputChange(e.target.value)}
                  placeholder="9876543210"
                  className="min-h-10 w-full bg-transparent px-3 font-mono text-sm text-[#1F1A38] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="exp-plan">
                Plan <span className="text-[#DC2626]">*</span>
              </label>
              <select
                id="exp-plan"
                value={lastPlanName}
                onChange={(e) => setLastPlanName(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              >
                {plans.map((p) => (
                  <option key={p.slot} value={p.name}>
                    {p.name}
                  </option>
                ))}
                {!plans.some((p) => p.name === lastPlanName) && lastPlanName && (
                  <option value={lastPlanName}>{lastPlanName}</option>
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="exp-start">
                Start date <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="exp-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="exp-end">
                Expired on <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="exp-end"
                type="date"
                required
                value={expiredOn}
                onChange={(e) => setExpiredOn(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="exp-sessions">
                Sessions done
              </label>
              <input
                id="exp-sessions"
                type="number"
                min={0}
                value={sessionsCompleted}
                onChange={(e) => setSessionsCompleted(Number(e.target.value))}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] tabular-nums focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="exp-reason">
                Expiry reason
              </label>
              <input
                id="exp-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="exp-notes">
                Notes (optional)
              </label>
              <input
                id="exp-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>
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
              className="min-h-10 rounded-lg border border-[#E6DFEF] bg-white px-4 py-2 text-sm font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD] whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-10 rounded-lg bg-[#DB2777] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] whitespace-nowrap shrink-0"
            >
              Review &amp; Save Entry
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
