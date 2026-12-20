import { useMemo, useState } from 'react';
import { Mail, Pencil, RefreshCw, Search, X } from 'lucide-react';
import { ExpiredMember } from '../types/membership';
import { formatDisplayDate, formatPhoneWithPlus91, matchesMemberSearch } from '../lib/dateUtils';

interface ExpiredMembersTableProps {
  members: ExpiredMember[];
  loading: boolean;
  onEditMember: (member: ExpiredMember) => void;
  onFollowUpMember: (member: ExpiredMember) => void;
  onRenewMember: (member: ExpiredMember) => void;
}

export function ExpiredMembersTable({
  members,
  loading,
  onEditMember,
  onFollowUpMember,
  onRenewMember,
}: ExpiredMembersTableProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredMembers = useMemo(() => {
    return members.filter((m) =>
      matchesMemberSearch(searchQuery, {
        name: m.name,
        id: m.id,
        phone: m.phone,
        planName: m.lastPlanName,
      })
    );
  }, [members, searchQuery]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-[#E6DFEF] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#736A8A]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, phone number, or ID..."
            aria-label="Search expired members by name, phone number, or ID"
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
        <p className="text-xs text-[#736A8A] tabular-nums">
          {filteredMembers.length} expired record{filteredMembers.length === 1 ? '' : 's'}
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E6DFEF] bg-white">
        {loading ? (
          <div className="divide-y divide-[#E6DFEF]">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex h-12 items-center justify-between px-4">
                <div className="h-3.5 w-36 animate-pulse rounded bg-[#F5F1FA]" />
                <div className="h-3.5 w-28 animate-pulse rounded bg-[#F5F1FA]" />
                <div className="h-7 w-20 animate-pulse rounded bg-[#F5F1FA]" />
              </div>
            ))}
          </div>
        ) : members.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-display text-base font-semibold text-[#1E1B7A]">
              No expired members recorded
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#554D6B]">
              When an active member passes their end date or finishes all hours, moving them
              places their record here with a follow-up reminder.
            </p>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#1F1A38]">No expired records match your search</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E6DFEF] bg-[#FCFAFD] text-xs font-medium text-[#736A8A]">
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">WhatsApp (+91)</th>
                  <th className="px-4 py-3">Last Plan</th>
                  <th className="px-4 py-3 text-right">Hours Done</th>
                  <th className="px-4 py-3">Expired On</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3 text-right">Staff Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFEF] text-sm">
                {filteredMembers.map((member) => {
                  const formattedPhone = formatPhoneWithPlus91(member.phone);
                  return (
                    <tr
                      key={`${member.rowNumber}-${member.id}`}
                      className="transition-colors hover:bg-[#FCFAFD]/80"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#1F1A38]">{member.name}</div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#736A8A]">
                          <span className="font-mono tabular-nums">{member.id}</span>
                          {member.notes && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="max-w-[180px] truncate">{member.notes}</span>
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
                            onClick={() => onEditMember(member)}
                            className="font-sans font-medium text-[#B45309] underline-offset-2 hover:underline"
                          >
                            Add +91 phone
                          </button>
                        )}
                      </td>

                      <td className="px-4 py-3 text-[#1F1A38]">{member.lastPlanName}</td>

                      <td className="px-4 py-3 text-right font-mono text-xs text-[#554D6B] tabular-nums">
                        {member.sessionsCompleted} hrs
                      </td>

                      <td className="px-4 py-3 font-mono text-xs text-[#554D6B] tabular-nums whitespace-nowrap">
                        {formatDisplayDate(member.expiredOn)}
                      </td>

                      <td className="px-4 py-3 text-xs text-[#DC2626]">{member.reason}</td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onFollowUpMember(member)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD] whitespace-nowrap shrink-0"
                          >
                            <Mail className="h-3.5 w-3.5 text-[#554D6B]" />
                            <span>Follow Up</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onEditMember(member)}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#E6DFEF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#554D6B] transition-colors hover:bg-[#FCFAFD] hover:text-[#1F1A38] whitespace-nowrap shrink-0"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onRenewMember(member)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#0F766E]/35 bg-[#0F766E]/5 px-3 py-1.5 text-xs font-medium text-[#0F766E] transition-colors hover:bg-[#0F766E]/10 whitespace-nowrap shrink-0"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Renew Plan</span>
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
