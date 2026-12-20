import { useState, type ReactNode } from 'react';
import { CalendarDays, CheckCircle2, Clock, Phone, Sparkles } from 'lucide-react';
import { PublicDigitalCard } from '../types/membership';
import { formatDisplayDate } from '../lib/dateUtils';

const LOGO_SRC = '/assets/aistudio/Raw_logo_1771e965.png';

interface DigitalCardDisplayProps {
  card: PublicDigitalCard;
  compact?: boolean;
  actions?: ReactNode;
}

export function DigitalCardDisplay({ card, compact = false, actions }: DigitalCardDisplayProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  const membershipLabel = /\bmembership$/i.test(card.membershipName)
    ? card.membershipName
    : `${card.membershipName} Membership`;

  const isUnlimited = card.trackingMode === 'Duration' || card.sessionsTotal <= 0;

  let progressRatio = 100;
  if (!isUnlimited && card.sessionsTotal > 0) {
    progressRatio = Math.max(0, Math.min(100, (card.sessionsRemaining / card.sessionsTotal) * 100));
  } else if (card.daysRemaining !== null && card.startDate && card.expiryDate) {
    const startMs = new Date(`${card.startDate}T00:00:00Z`).getTime();
    const endMs = new Date(`${card.expiryDate}T00:00:00Z`).getTime();
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs) {
      const totalDays = Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)));
      progressRatio = Math.max(0, Math.min(100, (card.daysRemaining / totalDays) * 100));
    }
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-[#E6DFEF] bg-white shadow-sm">
      {/* Brand Gradient Header */}
      <div
        className={`flex items-center justify-between gap-3 bg-gradient-to-r from-[#EC1C7A] via-[#8B5CF6] to-[#14B8A6] text-white ${
          compact ? 'px-4 py-3.5' : 'px-5 py-4 sm:px-6 sm:py-5'
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          {!logoFailed && (
            <div
              className={`shrink-0 overflow-hidden rounded-xl bg-white p-1 shadow-xs ${
                compact ? 'h-11 w-11' : 'h-13 w-13 sm:h-14 sm:w-14'
              }`}
            >
              <img
                src={LOGO_SRC}
                alt="Slide & Glide logo"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="h-full w-full object-contain"
              />
            </div>
          )}
          <div className="min-w-0">
            <p
              className={`font-display font-bold tracking-tight ${
                compact ? 'text-sm' : 'text-base sm:text-lg'
              }`}
            >
              Slide &amp; Glide
            </p>
            <p className="truncate text-[11px] text-white/90 sm:text-xs">
              Kids Play &amp; Party Area, Nagarbhavi
            </p>
          </div>
        </div>

        <div className="shrink-0 text-right">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold backdrop-blur-xs">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Active</span>
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className={compact ? 'space-y-4 p-4' : 'space-y-5 p-5 sm:p-6'}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#736A8A]">
              Digital Membership Card
            </p>
            <h2
              className={`mt-0.5 truncate font-display font-bold text-[#1E1B7A] ${
                compact ? 'text-lg' : 'text-xl sm:text-2xl'
              }`}
            >
              {card.name}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#554D6B] sm:text-sm">
              <span className="inline-flex items-center gap-1 text-[#DB2777]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{membershipLabel}</span>
              </span>
              {card.maskedPhone && (
                <>
                  <span className="text-[#D4CBE0]" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-[#736A8A] tabular-nums">
                    <Phone className="h-3 w-3" />
                    <span>{card.maskedPhone}</span>
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="shrink-0 rounded-xl border border-[#E6DFEF] bg-[#FCFAFD] px-3 py-1.5 text-right">
            <p className="text-[10px] font-medium uppercase tracking-wider text-[#736A8A]">
              Member ID
            </p>
            <p className="font-mono text-sm font-bold text-[#1E1B7A] tabular-nums">{card.id}</p>
          </div>
        </div>

        {/* Remaining Benefits & Validity */}
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E6DFEF] bg-[#FCFAFD] p-3.5 sm:gap-4 sm:p-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#736A8A]">
              <Clock className="h-3.5 w-3.5 text-[#0F766E]" />
              <span>Remaining Benefits</span>
            </p>
            {isUnlimited ? (
              <>
                <p
                  className={`mt-1.5 font-display font-bold text-[#0F766E] ${
                    compact ? 'text-lg' : 'text-xl sm:text-2xl'
                  }`}
                >
                  Unlimited
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#736A8A] tabular-nums">
                  {card.sessionsUsed > 0
                    ? `${card.sessionsUsed} hr${card.sessionsUsed === 1 ? '' : 's'} visited`
                    : 'Open play access'}
                </p>
              </>
            ) : (
              <>
                <p
                  className={`mt-1.5 font-mono font-bold tabular-nums ${
                    card.sessionsRemaining <= 2 ? 'text-[#B45309]' : 'text-[#0F766E]'
                  } ${compact ? 'text-lg' : 'text-xl sm:text-2xl'}`}
                >
                  {card.sessionsRemaining} hr{card.sessionsRemaining === 1 ? '' : 's'} left
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#736A8A] tabular-nums">
                  of {card.sessionsTotal} hrs ({card.sessionsUsed} used)
                </p>
              </>
            )}
          </div>

          <div className="min-w-0 border-l border-[#E6DFEF] pl-3 sm:pl-4">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#736A8A]">
              <CalendarDays className="h-3.5 w-3.5 text-[#DB2777]" />
              <span>Valid Until</span>
            </p>
            <p
              className={`mt-1.5 font-display font-bold text-[#1E1B7A] tabular-nums ${
                compact ? 'text-base' : 'text-lg sm:text-xl'
              }`}
            >
              {card.expiryDate ? formatDisplayDate(card.expiryDate) : 'Active'}
            </p>
            <p
              className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                card.daysRemaining !== null && card.daysRemaining <= 5
                  ? 'font-medium text-[#B45309]'
                  : 'text-[#DB2777]'
              }`}
            >
              {card.daysRemaining === null
                ? 'Active membership'
                : card.daysRemaining === 0
                ? 'Valid through today'
                : `${card.daysRemaining} day${card.daysRemaining === 1 ? '' : 's'} left`}
            </p>
          </div>
        </div>

        {/* Validity / Balance Progress Bar */}
        <div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F5F1FA]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#EC1C7A] via-[#8B5CF6] to-[#14B8A6] transition-all"
              style={{ width: `${progressRatio}%` }}
            />
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-[#554D6B]">{card.benefitsNote}</p>
        </div>

        {/* Dates Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DFEF] pt-3 font-mono text-[11px] text-[#736A8A] tabular-nums">
          <span>Started {card.startDate ? formatDisplayDate(card.startDate) : '—'}</span>
          <span>Last visit {card.lastSessionDate ? formatDisplayDate(card.lastSessionDate) : '—'}</span>
        </div>

        {actions && <div className="border-t border-[#E6DFEF] pt-3">{actions}</div>}
      </div>
    </article>
  );
}
