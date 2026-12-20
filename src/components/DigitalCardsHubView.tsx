import { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  MessageCircle,
  Search,
  X,
} from 'lucide-react';
import { ActiveMember, PlanConfig } from '../types/membership';
import {
  buildActiveMemberDigitalCard,
  buildDigitalCardShareMessage,
  buildShareableDigitalCardUrl,
  normalizePhoneForWhatsApp,
} from '../lib/sheets';
import { isMemberCardActive, matchesMemberSearch } from '../lib/dateUtils';
import { DigitalCardDisplay } from './DigitalCardDisplay';

interface DigitalCardsHubViewProps {
  activeMembers: ActiveMember[];
  plans: PlanConfig[];
  loading: boolean;
  onShowToast: (msg: string) => void;
}

export function DigitalCardsHubView({
  activeMembers,
  plans,
  loading,
  onShowToast,
}: DigitalCardsHubViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const activeValidCards = useMemo(() => {
    return activeMembers
      .filter((m) => isMemberCardActive(m))
      .map((member) => ({
        member,
        card: buildActiveMemberDigitalCard(member, plans, origin),
      }));
  }, [activeMembers, plans, origin]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return activeValidCards;
    return activeValidCards.filter(({ member, card }) =>
      matchesMemberSearch(q, {
        id: member.id,
        name: member.name,
        phone: member.phone,
        planName: card.membershipName || member.planName,
      })
    );
  }, [activeValidCards, searchQuery]);

  const handleCopy = async (value: string, key: string, toastText: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onShowToast(toastText);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      onShowToast('Unable to copy automatically. Please copy the link manually.');
    }
  };

  const apiExamples = [
    {
      label: 'By Membership ID',
      key: 'api-id',
      path: `${origin}/api/cards?id=SG-101`,
    },
    {
      label: 'By Phone Number',
      key: 'api-phone',
      path: `${origin}/api/cards?phone=9876543210`,
    },
    {
      label: 'Direct Card Path',
      key: 'api-path',
      path: `${origin}/api/cards/SG-101`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <section className="rounded-xl border border-[#E6DFEF] bg-white p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1E1B7A]">
              Active Digital Membership Cards
            </h2>
            <p className="mt-1 text-sm text-[#554D6B]">
              Share a live card link so members can check their membership validity and remaining
              benefits anytime. Only active, non-expired memberships are listed (
              <span className="font-mono font-semibold text-[#0F766E] tabular-nums">
                {activeValidCards.length}
              </span>
              ).
            </p>
          </div>

          <a
            href="/card"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3.5 py-1.5 text-xs font-medium text-[#1E1B7A] transition-colors hover:bg-[#F5F1FA] whitespace-nowrap"
          >
            <span>Open Public Lookup</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#DB2777]" />
          </a>
        </div>

        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A90B0]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search active cards by member name, ID (SG-101), phone number, or membership..."
            className="min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] pl-10 pr-10 text-sm text-[#1F1A38] placeholder:text-[#9A90B0] focus:border-[#DB2777] focus:bg-white focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#736A8A] hover:bg-[#F5F1FA] hover:text-[#1F1A38]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      {/* Cards Grid */}
      {loading && activeValidCards.length === 0 ? (
        <div className="rounded-xl border border-[#E6DFEF] bg-white px-6 py-12 text-center text-sm text-[#736A8A]">
          Loading active digital cards...
        </div>
      ) : filteredCards.length === 0 ? (
        <div className="rounded-xl border border-[#E6DFEF] bg-white px-6 py-12 text-center">
          <p className="font-display text-base font-semibold text-[#1E1B7A]">
            {searchQuery ? 'No matching active digital cards' : 'No active, non-expired cards'}
          </p>
          <p className="mt-1 text-sm text-[#554D6B]">
            {searchQuery
              ? 'Try searching with a different name, Membership ID, or 10-digit phone number.'
              : 'Add a member or renew an expired membership to generate a shareable digital card.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filteredCards.map(({ member, card }) => {
            const digits = normalizePhoneForWhatsApp(member.phone);
            const shareUrl = buildShareableDigitalCardUrl(card, origin);
            const shareText = buildDigitalCardShareMessage(card, shareUrl);
            const waHref = digits
              ? `https://wa.me/${digits}?text=${encodeURIComponent(shareText)}`
              : `https://wa.me/?text=${encodeURIComponent(shareText)}`;
            const linkCopyKey = `link-${member.id}`;

            return (
              <DigitalCardDisplay
                key={`${member.rowNumber}-${member.id}`}
                card={card}
                compact
                actions={
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          shareUrl,
                          linkCopyKey,
                          `Copied digital card link for ${card.name}`
                        )
                      }
                      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-2.5 py-1.5 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#F5F1FA] whitespace-nowrap"
                    >
                      {copiedKey === linkCopyKey ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-[#6D28D9]" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>

                    <a
                      href={shareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1E1B7A] transition-colors hover:bg-[#FCFAFD] whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#0F766E]" />
                      <span>Open</span>
                    </a>

                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-[#DB2777] px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] whitespace-nowrap"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                }
              />
            );
          })}
        </div>
      )}

      {/* Public API Reference */}
      <section className="rounded-xl border border-[#E6DFEF] bg-white p-5">
        <div className="flex items-start gap-2.5">
          <Code2 className="mt-0.5 h-5 w-5 shrink-0 text-[#6D28D9]" />
          <div>
            <h3 className="font-display text-base font-semibold text-[#1E1B7A]">
              Public Digital Card API
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#554D6B]">
              Returns only active, non-expired memberships with masked phone numbers. Requires
              either <span className="font-mono font-medium text-[#1F1A38]">id</span> or a 10-digit{' '}
              <span className="font-mono font-medium text-[#1F1A38]">phone</span> parameter (no full
              member list is exposed).
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {apiExamples.map((ex) => (
            <div
              key={ex.key}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#736A8A]">{ex.label}</p>
                <p className="truncate font-mono text-xs text-[#1E1B7A]">GET {ex.path}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(ex.path, ex.key, `Copied ${ex.label} API URL`)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E6DFEF] bg-white px-2.5 py-1 text-xs font-medium text-[#554D6B] hover:text-[#1E1B7A]"
              >
                {copiedKey === ex.key ? (
                  <>
                    <Check className="h-3 w-3 text-[#0F766E]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#736A8A]">
          Share links generated above open immediately on any phone. To enable live phone/ID API
          lookups on Vercel, add{' '}
          <span className="font-mono text-[#1F1A38]">GOOGLE_SERVICE_ACCOUNT_JSON</span> in your
          project environment variables (the Sheet ID is already defaulted) and share your Google
          Sheet with the service account email as Viewer.
        </p>
      </section>
    </div>
  );
}
