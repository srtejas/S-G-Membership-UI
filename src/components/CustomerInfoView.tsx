import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookUser,
  CheckCircle2,
  FileSpreadsheet,
  Image as ImageIcon,
  MessageCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ActiveMember,
  BirthdayEnquiry,
  CustomerContact,
  ExpiredMember,
} from '../types/membership';
import {
  extractIndianLocalDigits,
  formatPhoneWithPlus91,
  matchesMemberSearch,
} from '../lib/dateUtils';
import { normalizePhoneForWhatsApp } from '../lib/sheets';
import {
  PhotoContactEntry,
  UPLOADED_PHOTO_CONTACTS_RAW,
} from '../data/photoContacts';

interface CustomerInfoViewProps {
  contacts: CustomerContact[];
  activeMembers: ActiveMember[];
  expiredMembers: ExpiredMember[];
  birthdayEnquiries: BirthdayEnquiry[];
  loading: boolean;
  missingCustomerTab: boolean;
  onInitializeTabs: () => void;
  onAddCustomer: (name: string, phone: string) => void;
  onSyncEntries: (entries: Array<{ name: string; phone: string }>, label: string) => void;
  onOpenMagicShowInvites?: () => void;
}

type PhotoFilter = 'all' | 'ready' | 'review' | 'duplicate';

interface ClassifiedPhotoRow {
  entry: PhotoContactEntry;
  digits: string;
  status: 'ready' | 'duplicate' | 'invalid';
  reason?: string;
}

export function CustomerInfoView({
  contacts,
  activeMembers,
  expiredMembers,
  birthdayEnquiries,
  loading,
  missingCustomerTab,
  onInitializeTabs,
  onAddCustomer,
  onSyncEntries,
  onOpenMagicShowInvites,
}: CustomerInfoViewProps) {
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [showPhotoPanel, setShowPhotoPanel] = useState<boolean>(
    () => contacts.length === 0
  );
  const [photoRows, setPhotoRows] = useState<PhotoContactEntry[]>(() =>
    UPLOADED_PHOTO_CONTACTS_RAW.map((r) => ({ ...r }))
  );
  const [photoFilter, setPhotoFilter] = useState<PhotoFilter>('all');

  const existingByDigits = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of contacts) {
      const digits = extractIndianLocalDigits(c.phone);
      if (digits.length === 10 && !map.has(digits)) {
        map.set(digits, c.name || 'Customer');
      }
    }
    return map;
  }, [contacts]);

  // Quick-add live validation & duplicate detection
  const enteredDigits = extractIndianLocalDigits(phoneInput);
  const quickAddDuplicateName =
    enteredDigits.length === 10 ? existingByDigits.get(enteredDigits) : undefined;

  const handleQuickAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const digits = extractIndianLocalDigits(phoneInput);

    if (!cleanName) {
      setFormError('Please enter the customer name.');
      return;
    }
    if (digits.length !== 10) {
      setFormError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    const existing = existingByDigits.get(digits);
    if (existing) {
      setFormError(
        `Duplicate filtered out: ${formatPhoneWithPlus91(digits)} is already saved under "${existing}".`
      );
      return;
    }

    setFormError(null);
    onAddCustomer(cleanName, formatPhoneWithPlus91(digits));
    setNameInput('');
    setPhoneInput('');
  };

  // Deduplicated pool from existing Memberships + Birthdays
  const existingRecordSyncStats = useMemo(() => {
    const combined: Array<{ name: string; phone: string }> = [
      ...activeMembers.map((m) => ({ name: m.name, phone: m.phone })),
      ...expiredMembers.map((m) => ({ name: m.name, phone: m.phone })),
      ...birthdayEnquiries.map((b) => ({ name: b.name, phone: b.phone })),
    ];

    const seen = new Set(existingByDigits.keys());
    const newUnique: Array<{ name: string; phone: string }> = [];
    let duplicatesSkipped = 0;

    for (const item of combined) {
      const cleanName = item.name.trim();
      const digits = extractIndianLocalDigits(item.phone);
      if (!cleanName || digits.length !== 10) continue;
      if (seen.has(digits)) {
        duplicatesSkipped += 1;
        continue;
      }
      seen.add(digits);
      newUnique.push({ name: cleanName, phone: formatPhoneWithPlus91(digits) });
    }

    return {
      totalSourceRows: combined.length,
      newUnique,
      duplicatesSkipped,
    };
  }, [activeMembers, expiredMembers, birthdayEnquiries, existingByDigits]);

  // Classify photo contacts against existing sheet AND earlier rows inside the photos
  const classifiedPhotos = useMemo(() => {
    const seenInBatch = new Map<string, string>();
    const results: ClassifiedPhotoRow[] = [];
    let readyCount = 0;
    let duplicateCount = 0;
    let invalidCount = 0;
    let flaggedCount = 0;

    for (const entry of photoRows) {
      const digits = extractIndianLocalDigits(entry.phone);
      if (entry.needsReview) flaggedCount += 1;

      if (!entry.name.trim()) {
        invalidCount += 1;
        results.push({
          entry,
          digits,
          status: 'invalid',
          reason: 'Name is empty',
        });
        continue;
      }

      if (digits.length !== 10) {
        invalidCount += 1;
        results.push({
          entry,
          digits,
          status: 'invalid',
          reason:
            digits.length === 9
              ? 'Only 9 digits — add missing digit to include'
              : `Invalid length (${digits.length} digits)`,
        });
        continue;
      }

      const alreadyInSheet = existingByDigits.get(digits);
      if (alreadyInSheet) {
        duplicateCount += 1;
        results.push({
          entry,
          digits,
          status: 'duplicate',
          reason: `Already in sheet as "${alreadyInSheet}"`,
        });
        continue;
      }

      const earlierLabel = seenInBatch.get(digits);
      if (earlierLabel) {
        duplicateCount += 1;
        results.push({
          entry,
          digits,
          status: 'duplicate',
          reason: `Duplicate of ${earlierLabel}`,
        });
        continue;
      }

      seenInBatch.set(digits, `${entry.name.trim()} (${entry.source})`);
      readyCount += 1;
      results.push({
        entry,
        digits,
        status: 'ready',
      });
    }

    return {
      rows: results,
      readyCount,
      duplicateCount,
      invalidCount,
      flaggedCount,
      readyEntries: results
        .filter((r) => r.status === 'ready')
        .map((r) => ({
          name: r.entry.name.trim(),
          phone: formatPhoneWithPlus91(r.digits),
        })),
    };
  }, [photoRows, existingByDigits]);

  const visiblePhotoRows = useMemo(() => {
    if (photoFilter === 'all') return classifiedPhotos.rows;
    if (photoFilter === 'ready') {
      return classifiedPhotos.rows.filter((r) => r.status === 'ready');
    }
    if (photoFilter === 'duplicate') {
      return classifiedPhotos.rows.filter((r) => r.status === 'duplicate');
    }
    return classifiedPhotos.rows.filter(
      (r) => r.status === 'invalid' || Boolean(r.entry.needsReview)
    );
  }, [classifiedPhotos.rows, photoFilter]);

  const filteredContacts = useMemo(() => {
    if (!searchQuery.trim()) return contacts;
    return contacts.filter((c) =>
      matchesMemberSearch(searchQuery, { name: c.name, phone: c.phone })
    );
  }, [contacts, searchQuery]);

  const updatePhotoRow = (id: string, patch: Partial<Pick<PhotoContactEntry, 'name' | 'phone'>>) => {
    setPhotoRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const removePhotoRow = (id: string) => {
    setPhotoRows((prev) => prev.filter((row) => row.id !== id));
  };

  const resetPhotoRows = () => {
    setPhotoRows(UPLOADED_PHOTO_CONTACTS_RAW.map((r) => ({ ...r })));
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Row */}
      <div className="grid grid-cols-1 divide-y divide-[#E6DFEF] overflow-hidden rounded-xl border border-[#E6DFEF] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#736A8A]">Unique Customers Saved</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#1E1B7A] tabular-nums">
            {contacts.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#736A8A]">
            Duplicates automatically filtered by 10-digit number
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#736A8A]">New from Members &amp; Birthdays</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0F766E] tabular-nums">
            {existingRecordSyncStats.newUnique.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#736A8A]">
            {existingRecordSyncStats.duplicatesSkipped} duplicate
            {existingRecordSyncStats.duplicatesSkipped === 1 ? '' : 's'} skipped automatically
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#736A8A]">Ready from Uploaded Photos</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#DB2777] tabular-nums">
            {classifiedPhotos.readyCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#736A8A]">
            {classifiedPhotos.duplicateCount} duplicate
            {classifiedPhotos.duplicateCount === 1 ? '' : 's'} filtered ·{' '}
            {classifiedPhotos.invalidCount} need 10-digit fix
          </p>
        </div>
      </div>

      {/* Missing Tab Callout */}
      {missingCustomerTab && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#8B5CF6]/35 bg-[#F6F2FA] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1E1B7A]">
              <FileSpreadsheet className="h-4 w-4 text-[#6D28D9]" />
              <span>&ldquo;Customer Information&rdquo; tab not created yet</span>
            </div>
            <p className="mt-1 text-xs text-[#554D6B]">
              Create the 2-column tab (<strong>Name</strong> &amp; <strong>Contact Number</strong>)
              in your connected Google Sheet — or click Insert below to create and populate it in
              one step.
            </p>
          </div>
          <button
            type="button"
            onClick={onInitializeTabs}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#5B21B6] whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Create Customer Tab</span>
          </button>
        </div>
      )}

      {/* Separate Quick-Add Customer Form */}
      <section className="rounded-xl border border-[#E6DFEF] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#1E1B7A]">
              <BookUser className="h-4 w-4 text-[#DB2777]" />
              <span>Add Customer Information</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#554D6B]">
              Separate entry form for saving Name and Contact Number. All new memberships and
              birthday enquiries are also synced here automatically with duplicates ignored.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onSyncEntries(
                  existingRecordSyncStats.newUnique,
                  'existing members & birthday enquiries'
                )
              }
              disabled={loading || existingRecordSyncStats.newUnique.length === 0}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#0F766E]/35 bg-[#0F766E]/[0.06] px-3 py-1.5 text-xs font-medium text-[#0F766E] transition-colors hover:bg-[#0F766E]/[0.12] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>
                {existingRecordSyncStats.newUnique.length > 0
                  ? `Sync ${existingRecordSyncStats.newUnique.length} from Members & Birthdays`
                  : 'Members & Birthdays Synced'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowPhotoPanel((prev) => !prev)}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                showPhotoPanel
                  ? 'border-[#DB2777]/40 bg-[#DB2777]/10 text-[#BE185D]'
                  : 'border-[#E6DFEF] bg-white text-[#1F1A38] hover:bg-[#FCFAFD]'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>
                {showPhotoPanel ? 'Hide Photo Import' : 'Import Uploaded Photos'}
              </span>
            </button>

            {onOpenMagicShowInvites && (
              <button
                type="button"
                onClick={onOpenMagicShowInvites}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#14B8A6] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#0F766E] whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Magic Show Invites</span>
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleQuickAddSubmit} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label htmlFor="cust-name" className="block text-xs font-medium text-[#554D6B]">
              Customer Name
            </label>
            <input
              id="cust-name"
              type="text"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="e.g. Rajeshwari"
              className="mt-1 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 py-2 text-sm text-[#1F1A38] placeholder:text-[#9A90B0] focus:border-[#8B5CF6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/20"
            />
          </div>

          <div className="sm:col-span-4">
            <label htmlFor="cust-phone" className="block text-xs font-medium text-[#554D6B]">
              Contact Number (India)
            </label>
            <div className="mt-1 flex items-center overflow-hidden rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] focus-within:border-[#8B5CF6] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#8B5CF6]/20">
              <span className="border-r border-[#E6DFEF] bg-[#F6F2FA] px-2.5 py-2 font-mono text-xs font-medium text-[#554D6B]">
                +91
              </span>
              <input
                id="cust-phone"
                type="tel"
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="98765 43210"
                className="w-full bg-transparent px-3 py-2 font-mono text-sm text-[#1F1A38] placeholder:text-[#9A90B0] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-end sm:col-span-3">
            <button
              type="submit"
              disabled={loading || Boolean(quickAddDuplicateName)}
              className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#DB2777] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span>Save Customer</span>
            </button>
          </div>
        </form>

        {quickAddDuplicateName && !formError && (
          <p className="mt-2.5 flex items-center gap-1.5 text-xs text-[#B45309]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              Duplicate detected — {formatPhoneWithPlus91(enteredDigits)} is already saved under{' '}
              <strong>{quickAddDuplicateName}</strong>.
            </span>
          </p>
        )}

        {formError && (
          <p className="mt-2.5 flex items-center gap-1.5 text-xs text-[#DC2626]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{formError}</span>
          </p>
        )}
      </section>

      {/* Uploaded Notebook Photos Review & One-Click Insert Panel */}
      {showPhotoPanel && (
        <section className="overflow-hidden rounded-xl border border-[#8B5CF6]/35 bg-white">
          <div className="flex flex-col gap-3 border-b border-[#E6DFEF] bg-[#F6F2FA] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-[#1E1B7A]">
                <ImageIcon className="h-4 w-4 text-[#DB2777]" />
                <span>Uploaded Notebook Photos (3 Pages · {photoRows.length} rows transcribed)</span>
              </h3>
              <p className="mt-0.5 text-xs text-[#554D6B]">
                Review any flagged spellings or missing digits (like <strong>Prasad</strong> &amp;{' '}
                <strong>Sanjana</strong>), then insert all unique 10-digit contacts straight into
                your Google Sheet.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={resetPhotoRows}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3 py-1.5 text-xs font-medium text-[#554D6B] hover:text-[#1E1B7A] whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onSyncEntries(classifiedPhotos.readyEntries, 'uploaded notebook photos')
                }
                disabled={loading || classifiedPhotos.readyCount === 0}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#DB2777] px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {missingCustomerTab
                    ? `Create Tab & Insert ${classifiedPhotos.readyCount} Unique Contacts`
                    : `Insert ${classifiedPhotos.readyCount} Unique Contacts`}
                </span>
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[#E6DFEF] px-5 py-3">
            {(
              [
                { key: 'all', label: `All (${photoRows.length})` },
                { key: 'ready', label: `Ready to Add (${classifiedPhotos.readyCount})` },
                {
                  key: 'review',
                  label: `Needs Review (${classifiedPhotos.invalidCount + classifiedPhotos.flaggedCount})`,
                },
                {
                  key: 'duplicate',
                  label: `Duplicates Filtered (${classifiedPhotos.duplicateCount})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setPhotoFilter(tab.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  photoFilter === tab.key
                    ? 'bg-[#1E1B7A] text-white'
                    : 'bg-[#F6F2FA] text-[#554D6B] hover:text-[#1E1B7A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Scrollable Review Table */}
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-[#E6DFEF] bg-[#FCFAFD] text-[#736A8A]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Page</th>
                  <th className="px-4 py-2.5 font-medium">Name</th>
                  <th className="px-4 py-2.5 font-medium">Contact Number</th>
                  <th className="px-4 py-2.5 font-medium">Status &amp; Notes</th>
                  <th className="px-4 py-2.5 text-right font-medium">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFEF]">
                {visiblePhotoRows.map(({ entry, status, reason }) => {
                  const rowBg =
                    status === 'invalid'
                      ? 'bg-[#DC2626]/[0.04]'
                      : status === 'duplicate'
                      ? 'bg-[#F6F2FA]/70 opacity-75'
                      : entry.needsReview
                      ? 'bg-[#B45309]/[0.04]'
                      : '';

                  return (
                    <tr key={entry.id} className={rowBg}>
                      <td className="px-4 py-2 font-mono text-[11px] text-[#736A8A] whitespace-nowrap">
                        {entry.source}
                      </td>
                      <td className="px-4 py-2 min-w-[150px]">
                        <input
                          type="text"
                          value={entry.name}
                          onChange={(e) => updatePhotoRow(entry.id, { name: e.target.value })}
                          aria-label={`Name for ${entry.id}`}
                          className="w-full rounded-md border border-[#E6DFEF] bg-white px-2.5 py-1 text-xs text-[#1F1A38] focus:border-[#8B5CF6] focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-2 min-w-[150px]">
                        <input
                          type="tel"
                          value={entry.phone}
                          onChange={(e) => updatePhotoRow(entry.id, { phone: e.target.value })}
                          aria-label={`Phone for ${entry.name}`}
                          className={`w-full rounded-md border bg-white px-2.5 py-1 font-mono text-xs focus:outline-none ${
                            status === 'invalid'
                              ? 'border-[#DC2626]/50 text-[#DC2626] focus:border-[#DC2626]'
                              : 'border-[#E6DFEF] text-[#1F1A38] focus:border-[#8B5CF6]'
                          }`}
                        />
                      </td>
                      <td className="px-4 py-2">
                        {status === 'ready' && !entry.needsReview && (
                          <span className="font-medium text-[#0F766E]">Ready to insert</span>
                        )}
                        {status === 'ready' && entry.needsReview && (
                          <div className="space-y-0.5">
                            <span className="font-medium text-[#B45309]">Ready · Please verify</span>
                            {entry.reviewNote && (
                              <p className="text-[11px] text-[#736A8A]">{entry.reviewNote}</p>
                            )}
                          </div>
                        )}
                        {status === 'duplicate' && (
                          <span className="text-[#554D6B]">
                            Skipped · {reason}
                          </span>
                        )}
                        {status === 'invalid' && (
                          <div className="space-y-0.5">
                            <span className="font-medium text-[#DC2626]">
                              Needs fix · {reason}
                            </span>
                            {entry.reviewNote && (
                              <p className="text-[11px] text-[#736A8A]">{entry.reviewNote}</p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removePhotoRow(entry.id)}
                          aria-label={`Remove ${entry.name}`}
                          className="rounded-md p-1 text-[#736A8A] hover:bg-[#DC2626]/10 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {visiblePhotoRows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#736A8A]">
                      No entries match this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Saved Customer Information Table (Name + Contact Number) */}
      <section className="overflow-hidden rounded-xl border border-[#E6DFEF] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#E6DFEF] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#1E1B7A]">
              Customer Information Directory
            </h2>
            <p className="text-xs text-[#736A8A]">
              Mirrors the 2-column &ldquo;Customer Information&rdquo; tab in your Google Sheet
              ({filteredContacts.length} of {contacts.length} shown).
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#736A8A]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or phone..."
              className="w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] py-2 pl-9 pr-8 text-xs text-[#1F1A38] placeholder:text-[#9A90B0] focus:border-[#8B5CF6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear customer search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#736A8A] hover:text-[#1F1A38]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E6DFEF] bg-[#FCFAFD] text-xs text-[#736A8A]">
              <tr>
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Contact Number</th>
                <th className="px-5 py-3 text-right font-medium">WhatsApp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6DFEF]">
              {filteredContacts.map((customer) => {
                const waDigits = normalizePhoneForWhatsApp(customer.phone);
                return (
                  <tr
                    key={`${customer.rowNumber}-${customer.phone}`}
                    className="transition-colors hover:bg-[#FCFAFD]"
                  >
                    <td className="px-5 py-3 font-medium text-[#1F1A38]">{customer.name}</td>
                    <td className="px-5 py-3 font-mono text-xs text-[#554D6B] tabular-nums">
                      {formatPhoneWithPlus91(customer.phone) || customer.phone}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {waDigits ? (
                        <a
                          href={`https://wa.me/${waDigits}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-[#14B8A6]/35 bg-[#14B8A6]/[0.08] px-2.5 py-1 text-xs font-medium text-[#0F766E] transition-colors hover:bg-[#14B8A6]/[0.16]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Chat</span>
                        </a>
                      ) : (
                        <span className="text-xs text-[#9A90B0]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredContacts.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-5 py-12 text-center text-sm text-[#736A8A]">
                    {contacts.length === 0
                      ? missingCustomerTab
                        ? 'Click "Create Tab & Insert Unique Contacts" above to populate your Customer Information sheet from the uploaded photos.'
                        : 'No customer contacts saved yet. Add one above or import from the uploaded photos.'
                      : `No customers matched "${searchQuery}".`}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
