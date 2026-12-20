import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  MessageCircle,
  Pencil,
  Phone,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { ActiveMember, ExpiredMember, PlanConfig } from '../types/membership';
import {
  buildActiveMemberDigitalCard,
  buildShareableDigitalCardUrl,
  DEFAULT_PLANS,
  normalizeCommunicationText,
  resolveDisplayPlanName,
} from '../lib/sheets';
import {
  daysRemainingIST,
  formatDisplayDate,
  formatPhoneWithPlus91,
  getMemberHealthStatus,
  getSessionsLeft,
  isMemberCardActive,
  matchesMemberSearch,
} from '../lib/dateUtils';

interface MemberSearchViewProps {
  activeMembers: ActiveMember[];
  expiredMembers: ExpiredMember[];
  plans: PlanConfig[];
  loading: boolean;
  onLogSession: (member: ActiveMember) => void;
  onOpenCard: (member: ActiveMember) => void;
  onEditActive: (member: ActiveMember) => void;
  onMoveToExpired: (member: ActiveMember) => void;
  onRenewExpired: (member: ExpiredMember) => void;
  onFollowUpExpired: (member: ExpiredMember) => void;
  onEditExpired: (member: ExpiredMember) => void;
  onAddMember: () => void;
  onShowToast: (msg: string) => void;
}

function resolveMembershipTerms(
  displayPlanName: string,
  trackingMode: ActiveMember['trackingMode'],
  sessionsTotal: number,
  plans: PlanConfig[],
  slot?: ActiveMember['planSlot']
): string {
  const matched =
    (slot ? plans.find((p) => p.slot === slot) : undefined) ??
    plans.find((p) => p.name.trim().toLowerCase() === displayPlanName.trim().toLowerCase()) ??
    (slot ? DEFAULT_PLANS.find((p) => p.slot === slot) : undefined) ??
    DEFAULT_PLANS.find((p) => p.name.trim().toLowerCase() === displayPlanName.trim().toLowerCase());

  if (matched?.whatsappNote?.trim()) {
    return normalizeCommunicationText(matched.whatsappNote.trim(), displayPlanName, plans);
  }
  if (trackingMode === 'Duration') {
    return `Unlimited sessions with your ${displayPlanName} membership until the validity end date.`;
  }
  if (trackingMode === 'Sessions') {
    return `${sessionsTotal} sessions included with your ${displayPlanName} membership until all hours are used.`;
  }
  return `${displayPlanName} membership ends after ${sessionsTotal} sessions or on the validity end date, whichever comes first.`;
}

function formatValiditySpan(
  displayPlanName: string,
  plans: PlanConfig[],
  slot?: ActiveMember['planSlot']
): string {
  const matched =
    (slot ? plans.find((p) => p.slot === slot) : undefined) ??
    plans.find((p) => p.name.trim().toLowerCase() === displayPlanName.trim().toLowerCase()) ??
    (slot ? DEFAULT_PLANS.find((p) => p.slot === slot) : undefined) ??
    DEFAULT_PLANS.find((p) => p.name.trim().toLowerCase() === displayPlanName.trim().toLowerCase());
  if (!matched || matched.durationValue <= 0) return '';
  const unit =
    matched.durationValue === 1
      ? matched.durationUnit.replace(/s$/, '')
      : matched.durationUnit;
  return `${matched.durationValue} ${unit}`;
}

export function MemberSearchView({
  activeMembers,
  expiredMembers,
  plans,
  loading,
  onLogSession,
  onOpenCard,
  onEditActive,
  onMoveToExpired,
  onRenewExpired,
  onFollowUpExpired,
  onEditExpired,
  onAddMember,
  onShowToast,
}: MemberSearchViewProps) {
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const trimmedQuery = query.trim();

  const { matchedActive, matchedExpired } = useMemo(() => {
    if (!trimmedQuery) {
      return { matchedActive: [] as ActiveMember[], matchedExpired: [] as ExpiredMember[] };
    }

    const active = activeMembers.filter((m) => {
      const resolvedName = resolveDisplayPlanName(m.planName, m.planSlot, plans);
      return matchesMemberSearch(trimmedQuery, {
        id: m.id,
        name: m.name,
        phone: m.phone,
        planName: resolvedName,
      });
    });

    const expired = expiredMembers.filter((m) => {
      const resolvedName = resolveDisplayPlanName(m.lastPlanName, undefined, plans);
      return matchesMemberSearch(trimmedQuery, {
        id: m.id,
        name: m.name,
        phone: m.phone,
        planName: resolvedName,
      });
    });

    return { matchedActive: active, matchedExpired: expired };
  }, [trimmedQuery, activeMembers, expiredMembers, plans]);

  const totalMatches = matchedActive.length + matchedExpired.length;

  const handleCopyCardLink = async (member: ActiveMember) => {
    const card = buildActiveMemberDigitalCard(member, plans);
    const shareUrl = buildShareableDigitalCardUrl(card);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(member.id);
      onShowToast(`Copied digital card link for ${member.name}`);
      setTimeout(() => {
        setCopiedId((prev) => (prev === member.id ? null : prev));
      }, 2000);
    } catch {
      onShowToast('Unable to copy automatically.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Primary Front-Desk Search Box */}
      <section className="rounded-2xl border border-[#E6DFEF] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#1E1B7A]">
              Quick Member Lookup
            </h2>
            <p className="mt-1 text-sm text-[#554D6B]">
              Search across all active and expired records by phone number, registered name, or
              Membership ID to check status and terms instantly.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono text-[#736A8A] tabular-nums">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-2.5 py-1">
              <span className="h-2 w-2 rounded-full bg-[#0F766E]" />
              {activeMembers.length} active
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-2.5 py-1">
              <span className="h-2 w-2 rounded-full bg-[#DC2626]" />
              {expiredMembers.length} expired
            </span>
          </div>
        </div>

        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#DB2777]" />
          <input
            ref={inputRef}
            id="member-lookup-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type phone number (e.g. 9876543210), child/parent name, or ID (SG-101)..."
            aria-label="Search member by phone number, name, or Membership ID"
            className="min-h-14 w-full rounded-xl border-2 border-[#E6DFEF] bg-[#FCFAFD] pl-12 pr-12 text-base font-medium text-[#1F1A38] placeholder:font-normal placeholder:text-[#9A90B0] transition-colors focus:border-[#DB2777] focus:bg-white focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#736A8A] hover:bg-[#F5F1FA] hover:text-[#1F1A38]"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {trimmedQuery && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#554D6B]">
            <p>
              Showing <span className="font-mono font-semibold text-[#1E1B7A]">{totalMatches}</span>{' '}
              result{totalMatches === 1 ? '' : 's'} for{' '}
              <span className="font-semibold text-[#1F1A38]">&ldquo;{trimmedQuery}&rdquo;</span>
              {totalMatches > 0 && (
                <span className="ml-2 font-mono tabular-nums">
                  (<span className="text-[#0F766E]">{matchedActive.length} active</span> ·{' '}
                  <span className="text-[#DC2626]">{matchedExpired.length} expired</span>)
                </span>
              )}
            </p>
          </div>
        )}
      </section>

      {/* Initial Empty Prompt */}
      {!trimmedQuery && (
        <section className="rounded-2xl border border-dashed border-[#D4CBE0] bg-white px-6 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F5F1FA] text-[#6D28D9]">
            <Search className="h-6 w-6" />
          </div>
          <h3 className="mt-3 font-display text-base font-semibold text-[#1E1B7A]">
            {loading
              ? 'Loading latest records from Google Sheets...'
              : 'Ready to verify a membership'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#554D6B]">
            Ask the parent for their registered mobile number, name, or Membership ID and type it
            above to see whether their membership is <strong>Active</strong>,{' '}
            <strong>Expired</strong>, or <strong>Not Registered</strong>.
          </p>
        </section>
      )}

      {/* No Registration Found */}
      {trimmedQuery && totalMatches === 0 && (
        <section className="rounded-2xl border border-[#E6DFEF] bg-white px-6 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#B45309]/10 text-[#B45309]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h3 className="mt-3 font-display text-lg font-bold text-[#1E1B7A]">
            No registration found
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#554D6B]">
            There is no active or expired membership matching{' '}
            <span className="font-semibold text-[#1F1A38]">&ldquo;{trimmedQuery}&rdquo;</span>.
            Double-check the spelling or try searching the last 4–5 digits of the phone number.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onAddMember}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#DB2777] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#BE185D]"
            >
              <UserPlus className="h-4 w-4" />
              <span>Register New Member</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-4 py-2 text-sm font-medium text-[#554D6B] hover:text-[#1F1A38]"
            >
              <span>Search Again</span>
            </button>
          </div>
        </section>
      )}

      {/* Active Membership Matches */}
      {matchedActive.length > 0 && (
        <section className="space-y-4">
          <h3 className="flex items-center gap-2 font-display text-base font-semibold text-[#0F766E]">
            <CheckCircle2 className="h-4 w-4" />
            <span>
              Active Membership{matchedActive.length === 1 ? '' : 's'} ({matchedActive.length})
            </span>
          </h3>

          <div className="space-y-4">
            {matchedActive.map((member) => {
              const displayPlan = resolveDisplayPlanName(
                member.planName,
                member.planSlot,
                plans
              );
              const membershipLabel = /\bmembership$/i.test(displayPlan)
                ? displayPlan
                : `${displayPlan} Membership`;
              const hoursLeft = getSessionsLeft(member);
              const daysLeft = daysRemainingIST(member.expiryDate);
              const health = getMemberHealthStatus(member);
              const isCardValid = isMemberCardActive(member);
              const terms = resolveMembershipTerms(
                displayPlan,
                member.trackingMode,
                member.sessionsTotal,
                plans,
                member.planSlot
              );
              const spanText = formatValiditySpan(displayPlan, plans, member.planSlot);
              const formattedPhone = formatPhoneWithPlus91(member.phone);
              const cardUrl = buildShareableDigitalCardUrl(
                buildActiveMemberDigitalCard(member, plans)
              );

              return (
                <article
                  key={`active-${member.rowNumber}-${member.id}`}
                  className={`overflow-hidden rounded-2xl border bg-white shadow-xs ${
                    health === 'Ready to Expire'
                      ? 'border-[#DC2626]/40'
                      : health === 'Low Balance'
                      ? 'border-[#B45309]/35'
                      : 'border-[#0F766E]/35'
                  }`}
                >
                  <div
                    className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm font-semibold ${
                      health === 'Ready to Expire'
                        ? 'bg-[#DC2626]/10 text-[#DC2626]'
                        : health === 'Low Balance'
                        ? 'bg-[#B45309]/10 text-[#B45309]'
                        : 'bg-[#0F766E]/10 text-[#0F766E]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {health === 'Ready to Expire' ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      <span>
                        {health === 'Ready to Expire'
                          ? 'Active Tab — Expired / Action Needed'
                          : health === 'Low Balance'
                          ? 'Active — Ending Soon'
                          : 'Active Membership'}
                      </span>
                    </span>
                    <span className="font-mono text-xs font-bold tabular-nums">{member.id}</span>
                  </div>

                  <div className="space-y-4 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <h4 className="font-display text-xl font-bold text-[#1E1B7A]">
                          {member.name}
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#554D6B]">
                          <span className="inline-flex items-center gap-1 font-medium text-[#DB2777]">
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>
                              {membershipLabel}
                              {spanText ? ` (${spanText})` : ''}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums">
                            <Phone className="h-3.5 w-3.5 text-[#736A8A]" />
                            <span>{formattedPhone || 'No phone saved'}</span>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onLogSession(member)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#DB2777] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#BE185D] whitespace-nowrap"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>Log Session</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenCard(member)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3 py-1.5 text-xs font-medium text-[#1E1B7A] hover:bg-[#FCFAFD] whitespace-nowrap"
                        >
                          <MessageCircle className="h-3.5 w-3.5 text-[#0F766E]" />
                          <span>WhatsApp / Card</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditActive(member)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3 py-1.5 text-xs font-medium text-[#554D6B] hover:text-[#1E1B7A] whitespace-nowrap"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        {health === 'Ready to Expire' && (
                          <button
                            type="button"
                            onClick={() => onMoveToExpired(member)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#DC2626]/35 bg-white px-3 py-1.5 text-xs font-medium text-[#DC2626] hover:bg-[#DC2626]/5 whitespace-nowrap"
                          >
                            <Archive className="h-3.5 w-3.5" />
                            <span>Move to Expired</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Key Metrics Grid */}
                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E6DFEF] bg-[#FCFAFD] p-4 sm:grid-cols-4">
                      <div>
                        <p className="flex items-center gap-1 text-[11px] font-medium text-[#736A8A]">
                          <Clock className="h-3 w-3 text-[#0F766E]" />
                          <span>Remaining</span>
                        </p>
                        {member.trackingMode === 'Duration' ? (
                          <p className="mt-1 font-display text-base font-bold text-[#0F766E]">
                            Unlimited
                          </p>
                        ) : (
                          <p
                            className={`mt-1 font-mono text-base font-bold tabular-nums ${
                              hoursLeft <= 0
                                ? 'text-[#DC2626]'
                                : hoursLeft <= 2
                                ? 'text-[#B45309]'
                                : 'text-[#0F766E]'
                            }`}
                          >
                            {hoursLeft} hr{hoursLeft === 1 ? '' : 's'} left
                          </p>
                        )}
                        <p className="font-mono text-[11px] text-[#736A8A] tabular-nums">
                          {member.trackingMode === 'Duration'
                            ? `${member.sessionsUsed} hr visited`
                            : `${member.sessionsUsed} of ${member.sessionsTotal} used`}
                        </p>
                      </div>

                      <div>
                        <p className="flex items-center gap-1 text-[11px] font-medium text-[#736A8A]">
                          <CalendarDays className="h-3 w-3 text-[#DB2777]" />
                          <span>Valid Until</span>
                        </p>
                        <p className="mt-1 font-display text-base font-bold text-[#1E1B7A] tabular-nums">
                          {formatDisplayDate(member.expiryDate)}
                        </p>
                        <p
                          className={`font-mono text-[11px] tabular-nums ${
                            daysLeft !== null && daysLeft < 0
                              ? 'text-[#DC2626]'
                              : daysLeft !== null && daysLeft <= 5
                              ? 'text-[#B45309]'
                              : 'text-[#DB2777]'
                          }`}
                        >
                          {daysLeft === null
                            ? 'No expiry date'
                            : daysLeft < 0
                            ? `Ended ${Math.abs(daysLeft)}d ago`
                            : daysLeft === 0
                            ? 'Ends today'
                            : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`}
                        </p>
                      </div>

                      <div>
                        <p className="text-[11px] font-medium text-[#736A8A]">Start Date</p>
                        <p className="mt-1 font-mono text-sm font-semibold text-[#1F1A38] tabular-nums">
                          {formatDisplayDate(member.startDate)}
                        </p>
                        <p className="text-[11px] text-[#736A8A]">Mode: {member.trackingMode}</p>
                      </div>

                      <div>
                        <p className="text-[11px] font-medium text-[#736A8A]">Last Visit</p>
                        <p className="mt-1 font-mono text-sm font-semibold text-[#1F1A38] tabular-nums">
                          {formatDisplayDate(member.lastSessionDate)}
                        </p>
                        {isCardValid && (
                          <div className="mt-1 flex items-center gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() => void handleCopyCardLink(member)}
                              className="inline-flex items-center gap-1 font-medium text-[#6D28D9] hover:underline"
                            >
                              {copiedId === member.id ? (
                                <>
                                  <Check className="h-3 w-3 text-[#0F766E]" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Card Link</span>
                                </>
                              )}
                            </button>
                            <a
                              href={cardUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 font-medium text-[#0F766E] hover:underline"
                            >
                              <span>Open</span>
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Membership Terms */}
                    <div className="rounded-xl border border-[#E6DFEF] bg-[#F6F2FA]/60 px-4 py-3">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-[#1E1B7A]">
                        <FileText className="h-3.5 w-3.5 text-[#6D28D9]" />
                        <span>Membership Terms</span>
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#433B59]">{terms}</p>
                      {member.notes && (
                        <p className="mt-1.5 border-t border-[#E6DFEF] pt-1.5 text-xs text-[#554D6B]">
                          <strong className="font-medium text-[#1F1A38]">Staff note:</strong>{' '}
                          {member.notes}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Expired Membership Matches */}
      {matchedExpired.length > 0 && (
        <section className="space-y-4">
          <h3 className="flex items-center gap-2 font-display text-base font-semibold text-[#DC2626]">
            <Archive className="h-4 w-4" />
            <span>
              Expired Membership{matchedExpired.length === 1 ? '' : 's'} ({matchedExpired.length})
            </span>
          </h3>

          <div className="space-y-4">
            {matchedExpired.map((member) => {
              const displayPlan = resolveDisplayPlanName(
                member.lastPlanName,
                undefined,
                plans
              );
              const membershipLabel = /\bmembership$/i.test(displayPlan)
                ? displayPlan
                : `${displayPlan} Membership`;
              const formattedPhone = formatPhoneWithPlus91(member.phone);
              const terms = resolveMembershipTerms(displayPlan, 'Both', 0, plans);

              return (
                <article
                  key={`expired-${member.rowNumber}-${member.id}`}
                  className="overflow-hidden rounded-2xl border border-[#DC2626]/30 bg-white shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-[#DC2626]/[0.07] px-5 py-3 text-sm font-semibold text-[#DC2626]">
                    <span className="inline-flex items-center gap-2">
                      <Archive className="h-4 w-4" />
                      <span>Membership Expired</span>
                    </span>
                    <span className="font-mono text-xs font-bold tabular-nums">{member.id}</span>
                  </div>

                  <div className="space-y-4 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <h4 className="font-display text-xl font-bold text-[#1E1B7A]">
                          {member.name}
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#554D6B]">
                          <span>Last: {membershipLabel}</span>
                          <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums">
                            <Phone className="h-3.5 w-3.5 text-[#736A8A]" />
                            <span>{formattedPhone || 'No phone saved'}</span>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onRenewExpired(member)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#DB2777] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#BE185D] whitespace-nowrap"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Renew Membership</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onFollowUpExpired(member)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3 py-1.5 text-xs font-medium text-[#1E1B7A] hover:bg-[#FCFAFD] whitespace-nowrap"
                        >
                          <MessageCircle className="h-3.5 w-3.5 text-[#0F766E]" />
                          <span>Follow-Up</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditExpired(member)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3 py-1.5 text-xs font-medium text-[#554D6B] hover:text-[#1E1B7A] whitespace-nowrap"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E6DFEF] bg-[#FCFAFD] p-4 sm:grid-cols-4">
                      <div>
                        <p className="text-[11px] font-medium text-[#736A8A]">Expired On</p>
                        <p className="mt-1 font-mono text-sm font-bold text-[#DC2626] tabular-nums">
                          {formatDisplayDate(member.expiredOn)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-[#736A8A]">Started</p>
                        <p className="mt-1 font-mono text-sm font-semibold text-[#1F1A38] tabular-nums">
                          {formatDisplayDate(member.startDate)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-[#736A8A]">Hours Completed</p>
                        <p className="mt-1 font-mono text-sm font-semibold text-[#1F1A38] tabular-nums">
                          {member.sessionsCompleted} hr{member.sessionsCompleted === 1 ? '' : 's'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-[#736A8A]">Reason</p>
                        <p className="mt-1 text-xs font-medium text-[#554D6B]">
                          {member.reason || 'Expired'}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E6DFEF] bg-[#F6F2FA]/60 px-4 py-3">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-[#1E1B7A]">
                        <FileText className="h-3.5 w-3.5 text-[#6D28D9]" />
                        <span>Previous Membership Terms</span>
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#433B59]">{terms}</p>
                      {member.notes && (
                        <p className="mt-1.5 border-t border-[#E6DFEF] pt-1.5 text-xs text-[#554D6B]">
                          <strong className="font-medium text-[#1F1A38]">Staff note:</strong>{' '}
                          {member.notes}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
