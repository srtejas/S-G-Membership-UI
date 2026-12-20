import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { ActiveMember, PlanConfig, PlanSlot } from '../types/membership';
import {
  daysRemaining,
  formatDisplayDate,
  formatPhoneWithPlus91,
  getMemberHealthStatus,
  getSessionsLeft,
  matchesMemberSearch,
} from '../lib/dateUtils';

interface ActiveMembersTableProps {
  members: ActiveMember[];
  plans: PlanConfig[];
  loading: boolean;
  onLogSession: (member: ActiveMember) => void;
  onOpenWhatsApp: (member: ActiveMember) => void;
  onEditMember: (member: ActiveMember) => void;
  onMoveToExpired: (member: ActiveMember) => void;
  onMoveAllOverdue: (overdueMembers: ActiveMember[]) => void;
  onAddMember: () => void;
}

export function ActiveMembersTable({
  members,
  plans,
  loading,
  onLogSession,
  onOpenWhatsApp,
  onEditMember,
  onMoveToExpired,
  onMoveAllOverdue,
  onAddMember,
}: ActiveMembersTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<'ALL' | PlanSlot>('ALL');
  const [attentionOnly, setAttentionOnly] = useState(false);

  const readyToExpireMembers = useMemo(
    () => members.filter((m) => getMemberHealthStatus(m) === 'Ready to Expire'),
    [members]
  );

  const expiringSoonMembers = useMemo(
    () => members.filter((m) => getMemberHealthStatus(m) === 'Low Balance'),
    [members]
  );

  const filteredMembers = useMemo(() => {
    return members.filter((member) => {
      if (selectedPlan !== 'ALL' && member.planSlot !== selectedPlan) return false;
      if (attentionOnly) {
        const health = getMemberHealthStatus(member);
        if (health === 'Active') return false;
      }
      return matchesMemberSearch(searchQuery, {
        name: member.name,
        id: member.id,
        phone: member.phone,
        planName: member.planName,
      });
    });
  }, [members, searchQuery, selectedPlan, attentionOnly]);

  const attentionCount = readyToExpireMembers.length + expiringSoonMembers.length;

  return (
    <div className="space-y-4">
      {/* Expired Memberships Highlight Banner */}
      {readyToExpireMembers.length > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#DC2626]/35 bg-[#DC2626]/[0.06] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#DC2626]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {readyToExpireMembers.length} membership
                {readyToExpireMembers.length === 1 ? ' has' : 's have'} expired — follow up for
                renewal &amp; move to Expired
              </span>
            </div>
            <p className="mt-1 text-xs text-[#554D6B]">
              {readyToExpireMembers.map((m) => `${m.name} (${m.id})`).join(', ')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onMoveAllOverdue(readyToExpireMembers)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
          >
            <Archive className="h-3.5 w-3.5" />
            <span>Move All to Expired &amp; Follow Up</span>
          </button>
        </div>
      )}

      {/* Low Balance / Expiring Soon Alert */}
      {expiringSoonMembers.length > 0 && readyToExpireMembers.length === 0 && (
        <div className="flex flex-col justify-between gap-2 rounded-xl border border-[#B45309]/30 bg-[#B45309]/[0.05] px-5 py-3.5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-xs font-medium text-[#B45309]">
            <Clock className="h-4 w-4 shrink-0" />
            <span>
              {expiringSoonMembers.length} member
              {expiringSoonMembers.length === 1 ? ' is' : 's are'} nearing expiry or low on hours:{' '}
              <span className="text-[#1F1A38]">
                {expiringSoonMembers.map((m) => m.name).join(', ')}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAttentionOnly(true)}
            className="text-xs font-semibold text-[#B45309] hover:underline whitespace-nowrap shrink-0"
          >
            Show expiring members
          </button>
        </div>
      )}

      {/* Toolbar: Search, Plan Filters, Attention Filter */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E6DFEF] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#736A8A]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, phone number, or ID..."
            aria-label="Search active members by name, phone number, or ID"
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

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F5F1FA] p-1">
            <button
              type="button"
              onClick={() => setSelectedPlan('ALL')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedPlan === 'ALL'
                  ? 'bg-white text-[#1E1B7A] shadow-xs'
                  : 'text-[#554D6B] hover:text-[#1E1B7A]'
              }`}
            >
              All Plans
            </button>
            {plans.map((plan) => (
              <button
                key={plan.slot}
                type="button"
                onClick={() => setSelectedPlan(plan.slot)}
                className={`max-w-[160px] truncate rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedPlan === plan.slot
                    ? 'bg-white text-[#1E1B7A] shadow-xs'
                    : 'text-[#554D6B] hover:text-[#1E1B7A]'
                }`}
                title={plan.name}
              >
                {plan.name}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAttentionOnly((prev) => !prev)}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              attentionOnly
                ? 'border-[#B45309]/40 bg-[#B45309]/10 text-[#B45309]'
                : 'border-[#E6DFEF] bg-white text-[#554D6B] hover:text-[#1E1B7A]'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Expiring / Expired ({attentionCount})</span>
          </button>
        </div>
      </div>

      {/* Ledger Data Table */}
      <div className="overflow-hidden rounded-xl border border-[#E6DFEF] bg-white">
        {loading ? (
          <div className="divide-y divide-[#E6DFEF]">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex h-12 items-center justify-between px-4">
                <div className="h-3.5 w-40 animate-pulse rounded bg-[#F5F1FA]" />
                <div className="h-3.5 w-28 animate-pulse rounded bg-[#F5F1FA]" />
                <div className="h-3.5 w-24 animate-pulse rounded bg-[#F5F1FA]" />
                <div className="h-7 w-24 animate-pulse rounded bg-[#F5F1FA]" />
              </div>
            ))}
          </div>
        ) : members.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-display text-base font-semibold text-[#1E1B7A]">
              No active members yet
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#554D6B]">
              Add your first member to start tracking hours and validity across your team.
            </p>
            <button
              type="button"
              onClick={onAddMember}
              className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#DB2777] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add First Member</span>
            </button>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#1F1A38]">No members match your filter</p>
            <p className="mt-1 text-xs text-[#736A8A]">
              Try clearing the search query or switching back to All Plans.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E6DFEF] bg-[#FCFAFD] text-xs font-medium text-[#736A8A]">
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">WhatsApp (+91)</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3 text-right">Hours Left</th>
                  <th className="px-4 py-3">Validity / Status</th>
                  <th className="px-4 py-3">Last Visit</th>
                  <th className="px-4 py-3 text-right">Staff Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFEF] text-sm">
                {filteredMembers.map((member) => {
                  const sessionsLeft = getSessionsLeft(member);
                  const daysLeft = daysRemaining(member.expiryDate);
                  const health = getMemberHealthStatus(member);
                  const formattedPhone = formatPhoneWithPlus91(member.phone);

                  const rowHighlightClass =
                    health === 'Ready to Expire'
                      ? 'bg-[#DC2626]/[0.05] hover:bg-[#DC2626]/[0.09]'
                      : health === 'Low Balance'
                      ? 'bg-[#B45309]/[0.04] hover:bg-[#B45309]/[0.08]'
                      : 'hover:bg-[#FCFAFD]';

                  return (
                    <tr
                      key={`${member.rowNumber}-${member.id}`}
                      className={`transition-colors ${rowHighlightClass}`}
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

                      <td className="px-4 py-3">
                        <div className="font-medium text-[#1F1A38]">{member.planName}</div>
                        <div className="mt-0.5 text-xs text-[#736A8A]">{member.trackingMode}</div>
                      </td>

                      <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {member.trackingMode === 'Duration' ? (
                          <span className="text-xs text-[#554D6B]">
                            {member.sessionsUsed} hrs played
                          </span>
                        ) : (
                          <div>
                            <span
                              className={`font-semibold ${
                                sessionsLeft <= 0
                                  ? 'text-[#DC2626]'
                                  : sessionsLeft <= 2
                                  ? 'text-[#B45309]'
                                  : 'text-[#1F1A38]'
                              }`}
                            >
                              {sessionsLeft} hrs
                            </span>
                            <span className="text-xs text-[#736A8A]">
                              {' '}
                              / {member.sessionsTotal}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-xs font-medium">
                          {health === 'Ready to Expire' ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#DC2626]">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              <span>Expired — Follow up &amp; Move</span>
                            </span>
                          ) : health === 'Low Balance' ? (
                            <span className="inline-flex items-center gap-1 text-[#B45309]">
                              <Clock className="h-3.5 w-3.5" />
                              <span>Expiring Soon</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#0F766E]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Active</span>
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-[#736A8A] tabular-nums">
                          {member.expiryDate ? (
                            <>
                              {formatDisplayDate(member.expiryDate)}
                              {daysLeft !== null && (
                                <span
                                  className={
                                    daysLeft < 0
                                      ? 'font-medium text-[#DC2626]'
                                      : daysLeft <= 5
                                      ? 'font-medium text-[#B45309]'
                                      : ''
                                  }
                                >
                                  {' '}
                                  ·{' '}
                                  {daysLeft < 0
                                    ? `${Math.abs(daysLeft)}d overdue`
                                    : `${daysLeft}d left`}
                                </span>
                              )}
                            </>
                          ) : (
                            'No expiry date'
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3 font-mono text-xs text-[#554D6B] tabular-nums whitespace-nowrap">
                        {formatDisplayDate(member.lastSessionDate)}
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onLogSession(member)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#DB2777] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] whitespace-nowrap shrink-0"
                          >
                            <span>Log Session</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenWhatsApp(member)}
                            title="Preview & share post-session membership card"
                            aria-label={`Open summary card and WhatsApp for ${member.name}`}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD] whitespace-nowrap shrink-0"
                          >
                            <MessageCircle className="h-3.5 w-3.5 text-[#7C3AED]" />
                            <span>Card</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onEditMember(member)}
                            title="Edit member entry"
                            aria-label={`Edit ${member.name}`}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#E6DFEF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#554D6B] transition-colors hover:bg-[#FCFAFD] hover:text-[#1F1A38] whitespace-nowrap shrink-0"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onMoveToExpired(member)}
                            title="Move to Expired Members sheet & send renewal follow-up"
                            aria-label={`Move ${member.name} to Expired Members`}
                            className={`inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              health === 'Ready to Expire'
                                ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                                : 'border border-[#E6DFEF] bg-white text-[#554D6B] hover:bg-[#FCFAFD] hover:text-[#1F1A38]'
                            }`}
                          >
                            <Archive className="h-3.5 w-3.5" />
                            <span>{health === 'Ready to Expire' ? 'Expire & Follow Up' : 'Expire'}</span>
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
