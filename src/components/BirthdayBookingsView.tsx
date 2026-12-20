import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cake,
  CheckCircle2,
  Copy,
  Check,
  FileSpreadsheet,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { BirthdayEnquiry, BirthdayStatus } from '../types/membership';
import { formatDisplayDate, formatPhoneWithPlus91, matchesMemberSearch } from '../lib/dateUtils';
import { buildBirthdayEnquiryMessage } from '../lib/sheets';

interface BirthdayBookingsViewProps {
  enquiries: BirthdayEnquiry[];
  loading: boolean;
  missingBirthdayTab: boolean;
  onInitializeTabs: () => void;
  onAddEnquiry: () => void;
  onEditEnquiry: (enquiry: BirthdayEnquiry) => void;
  onToggleStatus: (enquiry: BirthdayEnquiry) => void;
  onOpenWhatsApp: (enquiry: BirthdayEnquiry) => void;
}

type StatusFilter = 'ALL' | BirthdayStatus;

export function BirthdayBookingsView({
  enquiries,
  loading,
  missingBirthdayTab,
  onInitializeTabs,
  onAddEnquiry,
  onEditEnquiry,
  onToggleStatus,
  onOpenWhatsApp,
}: BirthdayBookingsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [copiedStandard, setCopiedStandard] = useState(false);

  const openEnquiryCount = useMemo(
    () => enquiries.filter((e) => e.status === 'Enquiry').length,
    [enquiries]
  );

  const completedCount = useMemo(
    () => enquiries.filter((e) => e.status === 'Completed Booking').length,
    [enquiries]
  );

  const filteredEnquiries = useMemo(() => {
    return enquiries
      .filter((item) => {
        if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
        return matchesMemberSearch(searchQuery, {
          name: item.name,
          id: item.id,
          phone: item.phone,
          planName: `${item.decoration} ${item.preferredTimeSlot} ${item.additionalInfo}`,
        });
      })
      .sort((a, b) => {
        // Show open enquiries first, then sort by upcoming birthday date
        if (a.status !== b.status) {
          return a.status === 'Enquiry' ? -1 : 1;
        }
        return (a.birthdayDate || '').localeCompare(b.birthdayDate || '');
      });
  }, [enquiries, searchQuery, statusFilter]);

  const handleCopyStandardMessage = async () => {
    try {
      await navigator.clipboard.writeText(buildBirthdayEnquiryMessage());
      setCopiedStandard(true);
      setTimeout(() => setCopiedStandard(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-5">
      {missingBirthdayTab && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#B45309]/35 bg-[#B45309]/[0.06] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#B45309]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>&ldquo;Birthday Enquiries&rdquo; tab not created in this sheet yet</span>
            </div>
            <p className="mt-1 text-xs text-[#554D6B]">
              Click below to add the Birthday Enquiries tab with all columns right inside your
              connected Google Sheet.
            </p>
          </div>
          <button
            type="button"
            onClick={onInitializeTabs}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#DB2777] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Create Birthday Tab</span>
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-3 divide-x divide-[#E6DFEF] overflow-hidden rounded-xl border border-[#E6DFEF] bg-white">
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#736A8A]">Total Records</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#1E1B7A] tabular-nums">
            {loading ? '—' : enquiries.length}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#736A8A]">Open Enquiries</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#B45309] tabular-nums">
            {loading ? '—' : openEnquiryCount}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#736A8A]">Completed Bookings</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0F766E] tabular-nums">
            {loading ? '—' : completedCount}
          </p>
        </div>
      </div>

      {/* Quick Standard Communication Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#8B5CF6]/25 bg-[#F6F2FA] px-5 py-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#1E1B7A]">
            Standard Birthday Enquiry Communication (₹9,999 offer · 15 kids · ₹299/extra kid)
          </p>
          <p className="mt-0.5 truncate text-xs text-[#554D6B]">
            30+ kids play area &amp; party hall · 2.5–3 hrs · Basic balloon stand &amp; accessories
            included · Snacks arranged by parents or preferred vendor.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyStandardMessage}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3 py-1.5 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD] whitespace-nowrap shrink-0"
          >
            {copiedStandard ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#7C3AED]" />
                <span>Copy Standard Reply</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onAddEnquiry}
            disabled={missingBirthdayTab}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#DB2777] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Birthday Enquiry</span>
          </button>
        </div>
      </div>

      {/* Search & Status Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E6DFEF] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#736A8A]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, phone number, or ID..."
            aria-label="Search birthday enquiries by name, phone number, or ID"
            className="min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] pl-9 pr-9 text-sm text-[#1F1A38] placeholder:text-[#736A8A] focus:border-[#DB2777] focus:bg-white focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#736A8A] hover:bg-[#F5F1FA] hover:text-[#1F1A38]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F5F1FA] p-1">
          {([
            { id: 'ALL', label: `All (${enquiries.length})` },
            { id: 'Enquiry', label: `Enquiries (${openEnquiryCount})` },
            { id: 'Completed Booking', label: `Completed Bookings (${completedCount})` },
          ] as Array<{ id: StatusFilter; label: string }>).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'bg-white text-[#1E1B7A] shadow-xs'
                  : 'text-[#554D6B] hover:text-[#1E1B7A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E6DFEF] bg-white">
        {loading ? (
          <div className="divide-y divide-[#E6DFEF]">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex h-12 items-center justify-between px-4">
                <div className="h-3.5 w-40 animate-pulse rounded bg-[#F5F1FA]" />
                <div className="h-3.5 w-28 animate-pulse rounded bg-[#F5F1FA]" />
                <div className="h-7 w-24 animate-pulse rounded bg-[#F5F1FA]" />
              </div>
            ))}
          </div>
        ) : enquiries.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Cake className="mx-auto h-8 w-8 text-[#DB2777]/70" />
            <p className="mt-3 font-display text-base font-semibold text-[#1E1B7A]">
              No birthday enquiries yet
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#554D6B]">
              Track birthday enquiries and confirmed bookings with guest counts, decoration needs,
              dates, and one-click standard WhatsApp replies.
            </p>
            {!missingBirthdayTab && (
              <button
                type="button"
                onClick={onAddEnquiry}
                className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#DB2777] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#BE185D]"
              >
                <Plus className="h-4 w-4" />
                <span>Add First Birthday Enquiry</span>
              </button>
            )}
          </div>
        ) : filteredEnquiries.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#1F1A38]">
              No birthday records match your filter
            </p>
            <p className="mt-1 text-xs text-[#736A8A]">
              Try clearing your search query or switching status tabs.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E6DFEF] bg-[#FCFAFD] text-xs font-medium text-[#736A8A]">
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Phone (+91)</th>
                  <th className="px-4 py-3">Birthday &amp; Slot</th>
                  <th className="px-4 py-3">Guests</th>
                  <th className="px-4 py-3">Decoration</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFEF] text-sm">
                {filteredEnquiries.map((item) => {
                  const formattedPhone = formatPhoneWithPlus91(item.phone);
                  const isBooked = item.status === 'Completed Booking';
                  return (
                    <tr
                      key={`${item.rowNumber}-${item.id}`}
                      className={`transition-colors ${
                        isBooked
                          ? 'bg-[#0F766E]/[0.03] hover:bg-[#0F766E]/[0.06]'
                          : 'hover:bg-[#FCFAFD]'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#1F1A38]">{item.name}</div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#736A8A]">
                          <span className="font-mono tabular-nums">{item.id}</span>
                          {item.additionalInfo && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className="max-w-[200px] truncate"
                                title={item.additionalInfo}
                              >
                                {item.additionalInfo}
                              </span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap">
                        {formattedPhone ? (
                          <span className="text-[#554D6B]">{formattedPhone}</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onEditEnquiry(item)}
                            className="font-sans font-medium text-[#B45309] underline-offset-2 hover:underline"
                          >
                            Add +91 phone
                          </button>
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono text-xs font-medium text-[#1E1B7A] tabular-nums">
                          {formatDisplayDate(item.birthdayDate)}
                        </div>
                        <div className="mt-0.5 text-xs text-[#736A8A]">
                          {item.preferredTimeSlot || 'Time slot TBD'}
                        </div>
                      </td>

                      <td className="px-4 py-3 font-mono text-xs text-[#554D6B] tabular-nums whitespace-nowrap">
                        {item.kidsCount} kids · {item.adultsCount} adults
                      </td>

                      <td className="px-4 py-3 text-xs font-medium text-[#6D28D9] whitespace-nowrap">
                        {item.decoration}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            isBooked ? 'text-[#0F766E]' : 'text-[#B45309]'
                          }`}
                        >
                          {isBooked ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <Cake className="h-3.5 w-3.5" />
                          )}
                          <span>{item.status}</span>
                        </span>
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenWhatsApp(item)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#DB2777] px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] whitespace-nowrap shrink-0"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>WhatsApp</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleStatus(item)}
                            className={`inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              isBooked
                                ? 'border-[#E6DFEF] bg-white text-[#554D6B] hover:bg-[#FCFAFD] hover:text-[#1F1A38]'
                                : 'border-[#0F766E]/35 bg-[#0F766E]/5 text-[#0F766E] hover:bg-[#0F766E]/10'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{isBooked ? 'Reopen' : 'Mark Booked'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onEditEnquiry(item)}
                            aria-label={`Edit ${item.name}`}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#E6DFEF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#554D6B] transition-colors hover:bg-[#FCFAFD] hover:text-[#1F1A38] whitespace-nowrap shrink-0"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
