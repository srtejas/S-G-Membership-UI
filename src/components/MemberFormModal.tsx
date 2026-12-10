import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  ActiveMember,
  ExpiredMember,
  PlanConfig,
  PlanSlot,
  TrackingMode,
} from '../types/membership';
import {
  computePlanEndDate,
  extractIndianLocalDigits,
  formatPhoneWithPlus91,
  todayISO,
} from '../lib/dateUtils';

export type MemberFormMode =
  | { kind: 'add'; suggestedId: string }
  | { kind: 'edit'; member: ActiveMember }
  | { kind: 'renew'; expiredMember: ExpiredMember };

interface MemberFormModalProps {
  mode: MemberFormMode | null;
  plans: PlanConfig[];
  onClose: () => void;
  onSubmit: (payload: {
    kind: 'add' | 'edit' | 'renew';
    rowNumber?: number;
    expiredMember?: ExpiredMember;
    data: Omit<ActiveMember, 'rowNumber'>;
  }) => void;
}

export function MemberFormModal({
  mode,
  plans,
  onClose,
  onSubmit,
}: MemberFormModalProps) {
  const [memberId, setMemberId] = useState('');
  const [name, setName] = useState('');
  const [localPhone, setLocalPhone] = useState('');
  const [planSlot, setPlanSlot] = useState<PlanSlot>('Plan 1');
  const [trackingMode, setTrackingMode] = useState<TrackingMode>('Duration');
  const [sessionsUsed, setSessionsUsed] = useState(0);
  const [sessionsTotal, setSessionsTotal] = useState(0);
  const [startDate, setStartDate] = useState(todayISO());
  const [expiryDate, setExpiryDate] = useState('');
  const [lastSessionDate, setLastSessionDate] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!mode) return;
    setFormError(null);

    const firstPlan = plans[0];
    if (mode.kind === 'add') {
      const start = todayISO();
      setMemberId(mode.suggestedId);
      setName('');
      setLocalPhone('');
      setPlanSlot(firstPlan.slot);
      setTrackingMode(firstPlan.trackingMode);
      setSessionsUsed(0);
      setSessionsTotal(firstPlan.defaultSessions);
      setStartDate(start);
      setExpiryDate(computePlanEndDate(start, firstPlan));
      setLastSessionDate('');
      setNotes('');
    } else if (mode.kind === 'edit') {
      const m = mode.member;
      setMemberId(m.id);
      setName(m.name);
      setLocalPhone(extractIndianLocalDigits(m.phone));
      setPlanSlot(m.planSlot);
      setTrackingMode(m.trackingMode);
      setSessionsUsed(m.sessionsUsed);
      setSessionsTotal(m.sessionsTotal);
      setStartDate(m.startDate || todayISO());
      setExpiryDate(m.expiryDate);
      setLastSessionDate(m.lastSessionDate);
      setNotes(m.notes);
    } else if (mode.kind === 'renew') {
      const start = todayISO();
      setMemberId(mode.expiredMember.id);
      setName(mode.expiredMember.name);
      setLocalPhone(extractIndianLocalDigits(mode.expiredMember.phone));
      setPlanSlot(firstPlan.slot);
      setTrackingMode(firstPlan.trackingMode);
      setSessionsUsed(0);
      setSessionsTotal(firstPlan.defaultSessions);
      setStartDate(start);
      setExpiryDate(computePlanEndDate(start, firstPlan));
      setLastSessionDate('');
      setNotes(mode.expiredMember.notes);
    }
  }, [mode, plans]);

  if (!mode) return null;

  const selectedPlan = plans.find((p) => p.slot === planSlot) ?? plans[0];

  const handlePlanChange = (nextSlot: PlanSlot) => {
    setPlanSlot(nextSlot);
    const matched = plans.find((p) => p.slot === nextSlot);
    if (!matched) return;
    setTrackingMode(matched.trackingMode);
    setSessionsTotal(matched.defaultSessions);
    const baseDate = startDate || todayISO();
    setExpiryDate(computePlanEndDate(baseDate, matched));
  };

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart);
    if (nextStart) {
      setExpiryDate(computePlanEndDate(nextStart, selectedPlan));
    }
  };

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

    if (!memberId.trim()) {
      setFormError('Member ID is mandatory.');
      return;
    }
    if (!name.trim()) {
      setFormError('Full name is mandatory.');
      return;
    }
    if (digits.length !== 10) {
      setFormError('WhatsApp phone number is mandatory (enter 10 digits after +91).');
      return;
    }
    if (!startDate || !expiryDate) {
      setFormError('Start date and End date are mandatory.');
      return;
    }
    if (expiryDate < startDate) {
      setFormError('End date cannot be earlier than Start date.');
      return;
    }

    onSubmit({
      kind: mode.kind,
      rowNumber: mode.kind === 'edit' ? mode.member.rowNumber : undefined,
      expiredMember: mode.kind === 'renew' ? mode.expiredMember : undefined,
      data: {
        id: memberId.trim(),
        name: name.trim(),
        phone: formatPhoneWithPlus91(digits),
        planSlot,
        planName: selectedPlan.name,
        trackingMode,
        sessionsUsed: Math.max(0, Number(sessionsUsed) || 0),
        sessionsTotal: Math.max(0, Number(sessionsTotal) || 0),
        startDate,
        expiryDate,
        lastSessionDate,
        notes: notes.trim(),
      },
    });
  };

  const heading =
    mode.kind === 'add'
      ? 'Add Active Member'
      : mode.kind === 'edit'
      ? `Edit ${mode.member.name}`
      : `Renew ${mode.expiredMember.name}`;

  const durationSummary =
    selectedPlan.durationUnit === 'months'
      ? `${selectedPlan.durationValue} month${selectedPlan.durationValue === 1 ? '' : 's'} from start date`
      : `${selectedPlan.durationValue} days from start date`;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F1A38]/35 px-4 py-6 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-form-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#E6DFEF] bg-white p-6 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="member-form-title"
              className="font-display text-lg font-semibold text-[#1E1B7A]"
            >
              {heading}
            </h2>
            <p className="mt-1 text-xs text-[#736A8A]">
              Member ID, +91 WhatsApp number, plan, and start/end dates are mandatory.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close member form"
            className="rounded-lg p-1.5 text-[#736A8A] transition-colors hover:bg-[#F5F1FA] hover:text-[#1F1A38]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="member-id">
                Member ID <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="member-id"
                type="text"
                required
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                placeholder="SG-101"
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="member-name">
                Full name <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="member-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ananya Rao"
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="member-phone">
                WhatsApp phone <span className="text-[#DC2626]">*</span>
              </label>
              <div className="mt-1.5 flex overflow-hidden rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] focus-within:border-[#DB2777] focus-within:bg-white">
                <span className="inline-flex items-center border-r border-[#E6DFEF] bg-[#F5F1FA] px-3 font-mono text-sm font-medium text-[#554D6B]">
                  +91
                </span>
                <input
                  id="member-phone"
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
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="member-plan">
                Membership plan <span className="text-[#DC2626]">*</span>
              </label>
              <select
                id="member-plan"
                required
                value={planSlot}
                onChange={(e) => handlePlanChange(e.target.value as PlanSlot)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              >
                {plans.map((p) => (
                  <option key={p.slot} value={p.slot}>
                    {p.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-[#736A8A]">
                {selectedPlan.trackingMode === 'Duration'
                  ? `Unlimited plays · ${durationSummary}`
                  : `${selectedPlan.defaultSessions} sessions · ${durationSummary}`}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="start-date">
                Start date <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="start-date"
                type="date"
                required
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#554D6B]" htmlFor="expiry-date">
                End date <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="expiry-date"
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {trackingMode !== 'Duration' && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  className="block text-xs font-medium text-[#554D6B]"
                  htmlFor="sessions-total"
                >
                  Total sessions in plan
                </label>
                <input
                  id="sessions-total"
                  type="number"
                  min={0}
                  value={sessionsTotal}
                  onChange={(e) => setSessionsTotal(Number(e.target.value))}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] tabular-nums focus:border-[#DB2777] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-medium text-[#554D6B]"
                  htmlFor="sessions-used"
                >
                  Sessions used so far
                </label>
                <input
                  id="sessions-used"
                  type="number"
                  min={0}
                  value={sessionsUsed}
                  onChange={(e) => setSessionsUsed(Number(e.target.value))}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] tabular-nums focus:border-[#DB2777] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#554D6B]" htmlFor="member-notes">
              Staff notes (optional)
            </label>
            <input
              id="member-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Prefers morning slot"
              className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
            />
          </div>

          {formError && (
            <p className="rounded-lg border border-[#DC2626]/25 bg-[#DC2626]/5 px-3 py-2 text-xs text-[#DC2626]">
              {formError}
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
              {mode.kind === 'add'
                ? 'Review & Add Member'
                : mode.kind === 'edit'
                ? 'Review & Save Changes'
                : 'Review & Renew Plan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
