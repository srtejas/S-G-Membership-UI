import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { BirthdayEnquiry, BirthdayStatus, DecorationOption } from '../types/membership';
import { extractIndianLocalDigits, formatPhoneWithPlus91, todayISO } from '../lib/dateUtils';

export type BirthdayFormMode =
  | { kind: 'add'; suggestedId: string }
  | { kind: 'edit'; enquiry: BirthdayEnquiry };

interface BirthdayFormModalProps {
  mode: BirthdayFormMode | null;
  onClose: () => void;
  onSubmit: (payload: {
    kind: 'add' | 'edit';
    rowNumber?: number;
    data: Omit<BirthdayEnquiry, 'rowNumber'>;
  }) => void;
}

const DECORATION_OPTIONS: DecorationOption[] = ['Basic Arch', '3 Arch', 'Custom'];

const TIME_SLOT_PRESETS = [
  '10:30 AM - 1:30 PM',
  '2:30 PM - 5:30 PM',
  '6:00 PM - 9:00 PM',
];

export function BirthdayFormModal({ mode, onClose, onSubmit }: BirthdayFormModalProps) {
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [kidsCount, setKidsCount] = useState('15');
  const [adultsCount, setAdultsCount] = useState('15');
  const [decoration, setDecoration] = useState<DecorationOption>('Basic Arch');
  const [birthdayDate, setBirthdayDate] = useState(todayISO());
  const [preferredTimeSlot, setPreferredTimeSlot] = useState(TIME_SLOT_PRESETS[0]);
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [status, setStatus] = useState<BirthdayStatus>('Enquiry');
  const [createdAt, setCreatedAt] = useState(todayISO());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!mode) return;
    setError(null);
    if (mode.kind === 'add') {
      setId(mode.suggestedId);
      setName('');
      setPhoneDigits('');
      setKidsCount('15');
      setAdultsCount('15');
      setDecoration('Basic Arch');
      setBirthdayDate(todayISO());
      setPreferredTimeSlot(TIME_SLOT_PRESETS[0]);
      setAdditionalInfo('');
      setStatus('Enquiry');
      setCreatedAt(todayISO());
    } else {
      const e = mode.enquiry;
      setId(e.id);
      setName(e.name);
      setPhoneDigits(extractIndianLocalDigits(e.phone));
      setKidsCount(String(e.kidsCount ?? 0));
      setAdultsCount(String(e.adultsCount ?? 0));
      setDecoration(e.decoration || 'Basic Arch');
      setBirthdayDate(e.birthdayDate || todayISO());
      setPreferredTimeSlot(e.preferredTimeSlot || '');
      setAdditionalInfo(e.additionalInfo || '');
      setStatus(e.status || 'Enquiry');
      setCreatedAt(e.createdAt || todayISO());
    }
  }, [mode]);

  if (!mode) return null;

  const handlePhoneInputChange = (rawValue: string) => {
    const cleaned = extractIndianLocalDigits(rawValue);
    setPhoneDigits(cleaned);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter the parent or contact name.');
      return;
    }

    const cleanDigits = extractIndianLocalDigits(phoneDigits);
    if (cleanDigits.length !== 10) {
      setError('Please enter a valid 10-digit Indian phone number.');
      return;
    }

    if (!birthdayDate) {
      setError('Please select the date of the birthday party.');
      return;
    }

    const kids = Math.max(0, Math.round(Number(kidsCount) || 0));
    const adults = Math.max(0, Math.round(Number(adultsCount) || 0));

    onSubmit({
      kind: mode.kind,
      rowNumber: mode.kind === 'edit' ? mode.enquiry.rowNumber : undefined,
      data: {
        id: id.trim() || 'BD-101',
        name: trimmedName,
        phone: formatPhoneWithPlus91(cleanDigits),
        kidsCount: kids,
        adultsCount: adults,
        decoration,
        birthdayDate,
        preferredTimeSlot: preferredTimeSlot.trim(),
        additionalInfo: additionalInfo.trim(),
        status,
        createdAt: createdAt || todayISO(),
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A38]/35 px-4 py-6 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="birthday-form-title"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-xl border border-[#E6DFEF] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="birthday-form-title"
              className="font-display text-lg font-semibold text-[#1E1B7A]"
            >
              {mode.kind === 'add' ? 'New Birthday Enquiry' : `Edit ${mode.enquiry.name}`}
            </h2>
            <p className="mt-1 text-xs text-[#736A8A]">
              Saved directly to the Birthday Enquiries tab in your Google Sheet.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close birthday enquiry form"
            className="rounded-lg p-1.5 text-[#736A8A] transition-colors hover:bg-[#F5F1FA] hover:text-[#1F1A38]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="bd-id" className="block text-xs font-medium text-[#554D6B]">
                Enquiry ID
              </label>
              <input
                id="bd-id"
                type="text"
                value={id}
                onChange={(e) => setId(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="bd-name" className="block text-xs font-medium text-[#554D6B]">
                Contact / Child Name *
              </label>
              <input
                id="bd-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Ananya Rao (Rohan's Birthday)"
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] placeholder:text-[#736A8A] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bd-phone" className="block text-xs font-medium text-[#554D6B]">
                Indian Phone Number (+91) *
              </label>
              <div className="mt-1.5 flex overflow-hidden rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] focus-within:border-[#DB2777] focus-within:bg-white">
                <span className="inline-flex items-center border-r border-[#E6DFEF] bg-[#F5F1FA] px-3 font-mono text-xs font-semibold text-[#1E1B7A]">
                  +91
                </span>
                <input
                  id="bd-phone"
                  type="tel"
                  inputMode="numeric"
                  value={phoneDigits}
                  onChange={(e) => handlePhoneInputChange(e.target.value)}
                  placeholder="9876543210"
                  className="min-h-10 w-full bg-transparent px-3 font-mono text-sm text-[#1F1A38] placeholder:text-[#736A8A] focus:outline-none"
                />
              </div>
              <p className="mt-1 text-[11px] text-[#736A8A]">
                10-digit mobile number (saved as +91 XXXXX XXXXX)
              </p>
            </div>

            <div>
              <label htmlFor="bd-status" className="block text-xs font-medium text-[#554D6B]">
                Booking Status
              </label>
              <select
                id="bd-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as BirthdayStatus)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              >
                <option value="Enquiry">Enquiry</option>
                <option value="Completed Booking">Completed Booking</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="bd-kids" className="block text-xs font-medium text-[#554D6B]">
                Number of Kids
              </label>
              <input
                id="bd-kids"
                type="number"
                min={0}
                value={kidsCount}
                onChange={(e) => setKidsCount(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] tabular-nums focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="bd-adults" className="block text-xs font-medium text-[#554D6B]">
                Number of Adults
              </label>
              <input
                id="bd-adults"
                type="number"
                min={0}
                value={adultsCount}
                onChange={(e) => setAdultsCount(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] tabular-nums focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#554D6B]">Decoration Needs</span>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {DECORATION_OPTIONS.map((option) => {
                const selected = decoration === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setDecoration(option)}
                    className={`min-h-10 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-[#DB2777] bg-[#DB2777]/10 text-[#BE185D]'
                        : 'border-[#E6DFEF] bg-[#FCFAFD] text-[#554D6B] hover:border-[#8B5CF6]/40 hover:text-[#1E1B7A]'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bd-date" className="block text-xs font-medium text-[#554D6B]">
                Date of Birthday *
              </label>
              <input
                id="bd-date"
                type="date"
                value={birthdayDate}
                onChange={(e) => setBirthdayDate(e.target.value)}
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="bd-slot" className="block text-xs font-medium text-[#554D6B]">
                Preferred Time Slot
              </label>
              <input
                id="bd-slot"
                type="text"
                value={preferredTimeSlot}
                onChange={(e) => setPreferredTimeSlot(e.target.value)}
                placeholder="e.g., 2:30 PM - 5:30 PM"
                className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] placeholder:text-[#736A8A] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {TIME_SLOT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setPreferredTimeSlot(preset)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  preferredTimeSlot === preset
                    ? 'border-[#8B5CF6]/50 bg-[#8B5CF6]/10 text-[#6D28D9]'
                    : 'border-[#E6DFEF] bg-[#FCFAFD] text-[#554D6B] hover:text-[#1E1B7A]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="bd-info" className="block text-xs font-medium text-[#554D6B]">
              Additional Information
            </label>
            <textarea
              id="bd-info"
              rows={3}
              value={additionalInfo}
              onChange={(e) => setAdditionalInfo(e.target.value)}
              placeholder="Theme preferences, cake stand/decor requests, snack arrangement notes..."
              className="mt-1.5 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] p-3 text-sm text-[#1F1A38] placeholder:text-[#736A8A] focus:border-[#DB2777] focus:bg-white focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/5 px-3 py-2 text-xs text-[#DC2626]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-[#E6DFEF] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-lg border border-[#E6DFEF] bg-white px-4 py-2 text-xs font-medium text-[#554D6B] transition-colors hover:bg-[#FCFAFD] hover:text-[#1F1A38]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-10 rounded-lg bg-[#DB2777] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE185D]"
            >
              {mode.kind === 'add' ? 'Review & Save Enquiry' : 'Review & Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
