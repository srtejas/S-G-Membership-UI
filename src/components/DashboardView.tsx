import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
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

interface DashboardViewProps {
  activeMembers: ActiveMember[];
  plans: PlanConfig[];
  loading: boolean;
  onLogSession: (member: ActiveMember) => void;
  onOpenCard: (member: ActiveMember) => void;
  onMoveToExpired: (member: ActiveMember) => void;
  onMoveAllOverdue: (overdueMembers: ActiveMember[]) => void;
  onOpenActiveLedger: () => void;
  onAddMember: () => void;
}

const PLAN_ACCENT_BARS: Record<PlanSlot, string> = {
  'Plan 1': 'bg-[#EC1C7A]',
  'Plan 2': 'bg-[#8B5CF6]',
  'Plan 3': 'bg-[#14B8A6]',
  'Plan 4': 'bg-[#1E1B7A]',
};

export function DashboardView({
  activeMembers,
  plans,
  loading,
  onLogSession,
  onOpenCard,
  onMoveToExpired,
  onMoveAllOverdue,
  onOpenActiveLedger,
  onAddMember,
}: DashboardViewProps) {
  const [selectedPlan, setSelectedPlan] = useState<'ALL' | PlanSlot>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredMembers = useMemo(() => {
    return activeMembers.filter((m) => {
      if (selectedPlan !== 'ALL' && m.planSlot !== selectedPlan) return false;
      return matchesMemberSearch(searchQuery, {
        name: m.name,
        id: m.id,
        phone: m.phone,
        planName: m.planName,
      });
    });
  }, [activeMembers, selectedPlan, searchQuery]);

  const readyToExpireList = useMemo(
    () => filteredMembers.filter((m) => getMemberHealthStatus(m) === 'Ready to Expire'),
    [filteredMembers]
  );

  const expiringSoonList = useMemo(
    () => filteredMembers.filter((m) => getMemberHealthStatus(m) === 'Low Balance'),
    [filteredMembers]
  );

  const metrics = useMemo(() => {
    let healthy = 0;
    let lowBalance = 0;
    let readyToExpire = 0;
    let totalHoursRemaining = 0;
    let sessionBasedCount = 0;

    for (const m of filteredMembers) {
      const status = getMemberHealthStatus(m);
      if (status === 'Active') healthy += 1;
      else if (status === 'Low Balance') lowBalance += 1;
      else readyToExpire += 1;

      if (m.trackingMode !== 'Duration') {
        sessionBasedCount += 1;
        totalHoursRemaining += getSessionsLeft(m);
      }
    }

    return {
      totalFiltered: filteredMembers.length,
      totalAll: activeMembers.length,
      healthy,
      lowBalance,
      readyToExpire,
      totalHoursRemaining: Math.round(totalHoursRemaining * 100) / 100,
      sessionBasedCount,
    };
  }, [filteredMembers, activeMembers.length]);

  const planDistribution = useMemo(() => {
    const total = Math.max(1, activeMembers.length);
    return plans.map((plan) => {
      const membersInPlan = activeMembers.filter((m) => m.planSlot === plan.slot);
      let healthy = 0;
      let attention = 0;
      let hoursLeft = 0;
      for (const m of membersInPlan) {
        const status = getMemberHealthStatus(m);
        if (status === 'Active') healthy += 1;
        else attention += 1;
        if (m.trackingMode !== 'Duration') {
          hoursLeft += getSessionsLeft(m);
        }
      }
      return {
        plan,
        count: membersInPlan.length,
        percentage: Math.round((membersInPlan.length / total) * 100),
        healthy,
        attention,
        hoursLeft: Math.round(hoursLeft * 100) / 100,
      };
    });
  }, [activeMembers, plans]);

  const expiryHorizon = useMemo(() => {
    let overdue = 0;
    let within7Days = 0;
    let within30Days = 0;
    let beyond30Days = 0;

    for (const m of filteredMembers) {
      const days = daysRemaining(m.expiryDate);
      if (days === null || days > 30) beyond30Days += 1;
      else if (days < 0) overdue += 1;
      else if (days <= 7) within7Days += 1;
      else within30Days += 1;
    }

    const total = Math.max(1, filteredMembers.length);
    return [
      {
        label: 'Past End Date',
        count: overdue,
        pct: Math.round((overdue / total) * 100),
        barClass: 'bg-[#DC2626]',
        textClass: 'text-[#DC2626]',
      },
      {
        label: 'Expiring within 7 days',
        count: within7Days,
        pct: Math.round((within7Days / total) * 100),
        barClass: 'bg-[#B45309]',
        textClass: 'text-[#B45309]',
      },
      {
        label: '8 to 30 days left',
        count: within30Days,
        pct: Math.round((within30Days / total) * 100),
        barClass: 'bg-[#8B5CF6]',
        textClass: 'text-[#6D28D9]',
      },
      {
        label: '30+ days active',
        count: beyond30Days,
        pct: Math.round((beyond30Days / total) * 100),
        barClass: 'bg-[#14B8A6]',
        textClass: 'text-[#0F766E]',
      },
    ];
  }, [filteredMembers]);

  const activePlanLabel =
    selectedPlan === 'ALL'
      ? 'All Plans'
      : plans.find((p) => p.slot === selectedPlan)?.name ?? selectedPlan;

  return (
    <div className="space-y-6">
      {/* Search & Plan Filter Header */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E6DFEF] bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#1E1B7A]">
              Active Membership Overview
            </h2>
            <p className="mt-0.5 text-xs text-[#736A8A]">
              Quickly find any member by name or phone number, or filter by membership.
            </p>
          </div>

          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#736A8A]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, phone number, or ID..."
              aria-label="Search members by name, phone number, or ID"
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
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DFEF] pt-3">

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
            All Plans ({activeMembers.length})
          </button>
          {plans.map((plan) => {
            const count = activeMembers.filter((m) => m.planSlot === plan.slot).length;
            return (
              <button
                key={plan.slot}
                type="button"
                onClick={() => setSelectedPlan(plan.slot)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedPlan === plan.slot
                    ? 'bg-white text-[#1E1B7A] shadow-xs'
                    : 'text-[#554D6B] hover:text-[#1E1B7A]'
                }`}
              >
                {plan.name} ({count})
              </button>
            );
          })}
        </div>
        {searchQuery.trim() && (
          <p className="text-xs text-[#736A8A] tabular-nums">
            Showing {filteredMembers.length} match{filteredMembers.length === 1 ? '' : 'es'} for
            &ldquo;{searchQuery.trim()}&rdquo;
          </p>
        )}
        </div>
      </div>

      {/* Filtered 4-Column KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-[#E6DFEF] overflow-hidden rounded-xl border border-[#E6DFEF] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#736A8A]">
            Total Active ({activePlanLabel})
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#1E1B7A] tabular-nums">
            {loading ? '—' : metrics.totalFiltered}
          </p>
          <p className="mt-0.5 text-xs text-[#736A8A] tabular-nums">
            {selectedPlan === 'ALL'
              ? 'Across 4 plans'
              : `${
                  metrics.totalAll > 0
                    ? Math.round((metrics.totalFiltered / metrics.totalAll) * 100)
                    : 0
                }% of ${metrics.totalAll} total`}
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#736A8A]">Healthy &amp; Active</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0F766E] tabular-nums">
            {loading ? '—' : metrics.healthy}
          </p>
          <p className="mt-0.5 text-xs text-[#736A8A]">Within hours &amp; validity</p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#736A8A]">Expired / Expiring Soon</p>
          <p
            className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              metrics.readyToExpire > 0
                ? 'text-[#DC2626]'
                : metrics.lowBalance > 0
                ? 'text-[#B45309]'
                : 'text-[#1F1A38]'
            }`}
          >
            {loading ? '—' : metrics.lowBalance + metrics.readyToExpire}
          </p>
          <p className="mt-0.5 text-xs text-[#736A8A] tabular-nums">
            {metrics.readyToExpire} expired · {metrics.lowBalance} expiring soon
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#736A8A]">Hours Remaining</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#DB2777] tabular-nums">
            {loading
              ? '—'
              : metrics.sessionBasedCount === 0 && filteredMembers.length > 0
              ? 'Unlimited'
              : `${metrics.totalHoursRemaining} hrs`}
          </p>
          <p className="mt-0.5 text-xs text-[#736A8A]">
            {metrics.sessionBasedCount > 0
              ? `Across ${metrics.sessionBasedCount} session-pack member${
                  metrics.sessionBasedCount === 1 ? '' : 's'
                }`
              : 'Duration-based pass'}
          </p>
        </div>
      </div>

      {/* Highlighted Renewal & Expiry Follow-Up Panel */}
      {(readyToExpireList.length > 0 || expiringSoonList.length > 0) && (
        <section className="overflow-hidden rounded-xl border border-[#DC2626]/30 bg-white">
          <div className="flex flex-col justify-between gap-3 border-b border-[#E6DFEF] bg-[#DC2626]/[0.05] px-6 py-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-[#DC2626]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Renewal &amp; Expiry Follow-Ups (
                  {readyToExpireList.length + expiringSoonList.length})
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#554D6B]">
                Follow up with these members for renewal and move expired memberships to the Expired
                tab.
              </p>
            </div>
            {readyToExpireList.length > 0 && (
              <button
                type="button"
                onClick={() => onMoveAllOverdue(readyToExpireList)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
              >
                <Archive className="h-3.5 w-3.5" />
                <span>Move {readyToExpireList.length} Expired &amp; Follow Up</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-[#E6DFEF]">
            {[...readyToExpireList, ...expiringSoonList].map((member) => {
              const isExpired = getMemberHealthStatus(member) === 'Ready to Expire';
              const daysLeft = daysRemaining(member.expiryDate);
              const hoursLeft = getSessionsLeft(member);
              const formattedPhone = formatPhoneWithPlus91(member.phone) || 'Missing +91 phone';

              return (
                <div
                  key={`followup-${member.rowNumber}-${member.id}`}
                  className={`flex flex-col justify-between gap-3 px-6 py-3.5 sm:flex-row sm:items-center ${
                    isExpired ? 'bg-[#DC2626]/[0.03]' : 'bg-[#B45309]/[0.03]'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold text-[#1F1A38]">{member.name}</span>
                      <span className="font-mono text-xs text-[#736A8A] tabular-nums">
                        {member.id} · {formattedPhone}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-[#554D6B]">{member.planName}</span>
                      <span aria-hidden="true">·</span>
                      {isExpired ? (
                        <span className="font-semibold text-[#DC2626]">
                          {daysLeft !== null && daysLeft < 0
                            ? `Expired ${formatDisplayDate(member.expiryDate)} (${Math.abs(daysLeft)}d overdue)`
                            : '0 hrs remaining'}
                        </span>
                      ) : (
                        <span className="font-medium text-[#B45309]">
                          {member.trackingMode !== 'Duration' && hoursLeft <= 2
                            ? `Only ${hoursLeft} hrs left`
                            : `Expires ${formatDisplayDate(member.expiryDate)} (${daysLeft}d left)`}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenCard(member)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3 py-1.5 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD] whitespace-nowrap shrink-0"
                    >
                      <CreditCard className="h-3.5 w-3.5 text-[#DB2777]" />
                      <span>Renewal Card</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveToExpired(member)}
                      className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isExpired
                          ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                          : 'border border-[#E6DFEF] bg-white text-[#554D6B] hover:bg-[#FCFAFD]'
                      }`}
                    >
                      <Archive className="h-3.5 w-3.5" />
                      <span>{isExpired ? 'Expire & Follow Up' : 'Move to Expired'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Visualizations Row: Plan Distribution + Validity Horizon */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Plan Distribution Visual */}
        <section className="rounded-xl border border-[#E6DFEF] bg-white p-6 lg:col-span-7">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-[#1E1B7A]">
                Active Memberships by Plan
              </h3>
              <p className="mt-0.5 text-xs text-[#736A8A]">
                Click any plan bar to filter the dashboard view.
              </p>
            </div>
            {selectedPlan !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedPlan('ALL')}
                className="text-xs font-medium text-[#DB2777] hover:underline"
              >
                Clear filter
              </button>
            )}
          </div>

          <div className="mt-5 space-y-4">
            {planDistribution.map((row) => {
              const isSelected = selectedPlan === row.plan.slot;
              const isDimmed = selectedPlan !== 'ALL' && !isSelected;
              const healthyPct =
                row.count > 0 ? (row.healthy / Math.max(1, activeMembers.length)) * 100 : 0;
              const attentionPct =
                row.count > 0 ? (row.attention / Math.max(1, activeMembers.length)) * 100 : 0;

              return (
                <button
                  key={row.plan.slot}
                  type="button"
                  onClick={() =>
                    setSelectedPlan((prev) =>
                      prev === row.plan.slot ? 'ALL' : row.plan.slot
                    )
                  }
                  className={`block w-full rounded-lg border p-3.5 text-left transition-colors ${
                    isSelected
                      ? 'border-[#DB2777] bg-[#DB2777]/[0.05]'
                      : 'border-[#E6DFEF] bg-[#FCFAFD] hover:bg-[#F5F1FA]/60'
                  } ${isDimmed ? 'opacity-55' : ''}`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-medium text-sm text-[#1E1B7A]">
                        {row.plan.name}
                      </span>
                      <span className="text-xs text-[#736A8A]">
                        {row.plan.trackingMode === 'Duration'
                          ? `${row.plan.durationValue} ${row.plan.durationUnit}`
                          : `${row.plan.defaultSessions} hrs / ${row.plan.durationValue} ${row.plan.durationUnit}`}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-2 font-mono text-xs tabular-nums">
                      <span className="font-semibold text-[#1F1A38]">
                        {row.count} member{row.count === 1 ? '' : 's'}
                      </span>
                      <span className="text-[#736A8A]">({row.percentage}%)</span>
                    </div>
                  </div>

                  <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-[#E6DFEF]/75">
                    {healthyPct > 0 && (
                      <div
                        className={`h-full ${PLAN_ACCENT_BARS[row.plan.slot]}`}
                        style={{ width: `${Math.max(3, healthyPct)}%` }}
                      />
                    )}
                    {attentionPct > 0 && (
                      <div
                        className="h-full bg-[#B45309]"
                        style={{ width: `${Math.max(3, attentionPct)}%` }}
                      />
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#736A8A]">
                    <span>
                      {row.healthy} active · {row.attention} expiring/expired
                    </span>
                    <span className="font-mono tabular-nums">
                      {row.plan.trackingMode === 'Duration'
                        ? 'Unlimited hours'
                        : `${row.hoursLeft} hrs remaining`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Validity Horizon Visual */}
        <section className="rounded-xl border border-[#E6DFEF] bg-white p-6 lg:col-span-5">
          <h3 className="font-display text-base font-semibold text-[#1E1B7A]">
            Validity Horizon ({activePlanLabel})
          </h3>
          <p className="mt-0.5 text-xs text-[#736A8A]">
            How long filtered active memberships remain valid.
          </p>

          <div className="mt-5 space-y-4">
            {expiryHorizon.map((bucket) => (
              <div key={bucket.label} className="space-y-1.5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className={`font-medium ${bucket.textClass}`}>{bucket.label}</span>
                  <span className="font-mono text-[#554D6B] tabular-nums">
                    {bucket.count} ({bucket.pct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#F5F1FA]">
                  <div
                    className={`h-full rounded-full ${bucket.barClass}`}
                    style={{ width: `${bucket.count > 0 ? Math.max(4, bucket.pct) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 border-t border-[#E6DFEF] pt-4">
            <button
              type="button"
              onClick={onOpenActiveLedger}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DB2777] hover:underline"
            >
              <span>Open full Active Members ledger</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Filtered Member Quick Action List */}
      <section className="overflow-hidden rounded-xl border border-[#E6DFEF] bg-white">
        <div className="flex items-center justify-between border-b border-[#E6DFEF] px-6 py-4">
          <div>
            <h3 className="font-display text-base font-semibold text-[#1E1B7A]">
              {activePlanLabel} Members ({filteredMembers.length})
            </h3>
            <p className="mt-0.5 text-xs text-[#736A8A]">
              Log sessions used, open summary cards, or move expired memberships.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddMember}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3 py-1.5 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Member</span>
          </button>
        </div>

        {loading ? (
          <div className="divide-y divide-[#E6DFEF]">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex h-12 items-center justify-between px-6">
                <div className="h-3.5 w-40 animate-pulse rounded bg-[#F5F1FA]" />
                <div className="h-3.5 w-28 animate-pulse rounded bg-[#F5F1FA]" />
                <div className="h-7 w-24 animate-pulse rounded bg-[#F5F1FA]" />
              </div>
            ))}
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#1F1A38]">
              {searchQuery.trim()
                ? `No active members match "${searchQuery.trim()}"`
                : `No active members in ${activePlanLabel}`}
            </p>
            <p className="mt-1 text-xs text-[#736A8A]">
              {searchQuery.trim()
                ? 'Try a different name, phone number, or clear your search filter.'
                : 'Select another membership above or add a new member to get started.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E6DFEF] bg-[#FCFAFD] text-xs font-medium text-[#736A8A]">
                  <th className="px-6 py-3">Member</th>
                  <th className="px-6 py-3">Plan</th>
                  <th className="px-6 py-3 text-right">Hours Left</th>
                  <th className="px-6 py-3">Active Until</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFEF] text-sm">
                {filteredMembers.map((member) => {
                  const hoursLeft = getSessionsLeft(member);
                  const daysLeft = daysRemaining(member.expiryDate);
                  const health = getMemberHealthStatus(member);
                  const formattedPhone = formatPhoneWithPlus91(member.phone) || 'Missing +91 phone';

                  const rowClass =
                    health === 'Ready to Expire'
                      ? 'bg-[#DC2626]/[0.05] hover:bg-[#DC2626]/[0.09]'
                      : health === 'Low Balance'
                      ? 'bg-[#B45309]/[0.04] hover:bg-[#B45309]/[0.08]'
                      : 'hover:bg-[#FCFAFD]';

                  return (
                    <tr
                      key={`${member.rowNumber}-${member.id}`}
                      className={`transition-colors ${rowClass}`}
                    >
                      <td className="px-6 py-3">
                        <div className="font-medium text-[#1F1A38]">{member.name}</div>
                        <div className="font-mono text-xs text-[#736A8A] tabular-nums">
                          {member.id} · {formattedPhone}
                        </div>
                      </td>
                      <td className="px-6 py-3 text-[#1F1A38]">{member.planName}</td>
                      <td className="px-6 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {member.trackingMode === 'Duration' ? (
                          <span className="text-xs text-[#554D6B]">
                            Unlimited ({member.sessionsUsed} hrs used)
                          </span>
                        ) : (
                          <span>
                            <span
                              className={`font-semibold ${
                                hoursLeft <= 0
                                  ? 'text-[#DC2626]'
                                  : hoursLeft <= 2
                                  ? 'text-[#B45309]'
                                  : 'text-[#1F1A38]'
                              }`}
                            >
                              {hoursLeft} hrs
                            </span>
                            <span className="text-xs text-[#736A8A]">
                              {' '}
                              / {member.sessionsTotal} hrs
                            </span>
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3 font-mono text-xs text-[#554D6B] tabular-nums whitespace-nowrap">
                        {formatDisplayDate(member.expiryDate)}
                        {daysLeft !== null && (
                          <span
                            className={
                              daysLeft < 0
                                ? 'font-medium text-[#DC2626]'
                                : daysLeft <= 5
                                ? 'font-medium text-[#B45309]'
                                : 'text-[#736A8A]'
                            }
                          >
                            {' '}
                            · {daysLeft < 0 ? `${Math.abs(daysLeft)}d overdue` : `${daysLeft}d left`}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3 whitespace-nowrap text-xs font-medium">
                        {health === 'Ready to Expire' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#DC2626]">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            <span>Expired</span>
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
                      </td>
                      <td className="px-6 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onLogSession(member)}
                            className="inline-flex min-h-8 items-center rounded-lg bg-[#DB2777] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] whitespace-nowrap shrink-0"
                          >
                            Log Session
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenCard(member)}
                            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD] whitespace-nowrap shrink-0"
                          >
                            <CreditCard className="h-3.5 w-3.5 text-[#7C3AED]" />
                            <span>Summary Card</span>
                          </button>
                          {health === 'Ready to Expire' && (
                            <button
                              type="button"
                              onClick={() => onMoveToExpired(member)}
                              className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-[#DC2626] px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
                            >
                              <Archive className="h-3.5 w-3.5" />
                              <span>Expire</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
