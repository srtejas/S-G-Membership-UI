import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertCircle, Info, Search, ShieldCheck, X } from 'lucide-react';
import { PublicDigitalCard } from '../types/membership';
import {
  decodeDigitalCardSnapshot,
  lookupCachedDigitalCardById,
} from '../lib/sheets';
import { isMemberCardActive } from '../lib/dateUtils';
import { DigitalCardDisplay } from './DigitalCardDisplay';

const LOGO_SRC = '/assets/aistudio/Raw_logo_1771e965.png';

interface CardsApiResponse {
  configured?: boolean;
  count?: number;
  cards?: PublicDigitalCard[];
  error?: string;
}

function getInitialQueryFromLocation(): { id: string; phone: string; snapshotToken: string } {
  if (typeof window === 'undefined') return { id: '', phone: '', snapshotToken: '' };
  const params = new URLSearchParams(window.location.search);
  let id = (params.get('id') ?? '').trim();
  const phone = (params.get('phone') ?? '').trim();

  if (!id && window.location.pathname.startsWith('/card/')) {
    const segment = window.location.pathname.slice('/card/'.length).split('/')[0] ?? '';
    try {
      id = decodeURIComponent(segment).trim();
    } catch {
      id = segment.trim();
    }
  }

  let snapshotToken = '';
  const hash = window.location.hash || '';
  if (hash.startsWith('#card=')) {
    snapshotToken = hash.slice('#card='.length).trim();
  }

  return { id, phone, snapshotToken };
}

export function PublicCardView() {
  const [logoFailed, setLogoFailed] = useState(false);
  const [idInput, setIdInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [unconfigured, setUnconfigured] = useState(false);
  const [isSnapshotFallback, setIsSnapshotFallback] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cards, setCards] = useState<PublicDigitalCard[]>([]);

  const resolveSnapshotOrCache = useCallback(
    (cleanId: string, snapshotToken: string): PublicDigitalCard | null => {
      if (snapshotToken) {
        const decoded = decodeDigitalCardSnapshot(snapshotToken);
        if (decoded && isMemberCardActive(decoded)) {
          return decoded;
        }
      }
      if (cleanId) {
        const cached = lookupCachedDigitalCardById(cleanId);
        if (cached && isMemberCardActive(cached)) {
          return cached;
        }
      }
      return null;
    },
    []
  );

  const fetchCards = useCallback(
    async (id: string, phone: string, updateHistory = true, snapshotToken = '') => {
      const cleanId = id.trim();
      const cleanPhone = phone.trim();

      if (!cleanId && !cleanPhone && !snapshotToken) {
        setErrorMessage('Enter a Membership ID (e.g. SG-101) or 10-digit Indian mobile number.');
        setCards([]);
        setHasSearched(false);
        setIsSnapshotFallback(false);
        return;
      }

      if (updateHistory && typeof window !== 'undefined') {
        const nextParams = new URLSearchParams();
        if (cleanId) nextParams.set('id', cleanId);
        if (cleanPhone) nextParams.set('phone', cleanPhone);
        const nextUrl = `/card?${nextParams.toString()}`;
        window.history.replaceState({}, '', nextUrl);
      }

      setLoading(true);
      setErrorMessage(null);
      setUnconfigured(false);
      setIsSnapshotFallback(false);
      setHasSearched(true);

      // If opened with a snapshot token and no id/phone params, try decoding directly first
      if (!cleanId && !cleanPhone && snapshotToken) {
        const decoded = decodeDigitalCardSnapshot(snapshotToken);
        if (decoded && isMemberCardActive(decoded)) {
          setCards([decoded]);
          setIsSnapshotFallback(true);
        } else {
          setCards([]);
        }
        setLoading(false);
        return;
      }

      try {
        const qs = new URLSearchParams();
        if (cleanId) qs.set('id', cleanId);
        if (cleanPhone) qs.set('phone', cleanPhone);

        const res = await fetch(`/api/cards?${qs.toString()}`, {
          method: 'GET',
          cache: 'no-store',
        });

        const data = (await res.json()) as CardsApiResponse;

        if (res.status === 503 || data.configured === false) {
          const fallbackCard = resolveSnapshotOrCache(cleanId, snapshotToken);
          if (fallbackCard) {
            setCards([fallbackCard]);
            setIsSnapshotFallback(true);
            setErrorMessage(null);
            return;
          }

          if (snapshotToken) {
            const decoded = decodeDigitalCardSnapshot(snapshotToken);
            if (decoded && !isMemberCardActive(decoded)) {
              setCards([]);
              setErrorMessage(null);
              return;
            }
          }

          setUnconfigured(true);
          setCards([]);
          setErrorMessage(
            data.error ||
              'Live phone/ID lookup is not connected yet. Please open the shareable digital card link sent by Slide & Glide - Kids Play & Party Area, Nagarbhavi. (Staff: add GOOGLE_SERVICE_ACCOUNT_JSON on the server and redeploy.)'
          );
          return;
        }

        if (!res.ok) {
          setCards([]);
          setErrorMessage(data.error ?? 'Unable to look up membership card right now.');
          return;
        }

        setCards(Array.isArray(data.cards) ? data.cards : []);
      } catch {
        const fallbackCard = resolveSnapshotOrCache(cleanId, snapshotToken);
        if (fallbackCard) {
          setCards([fallbackCard]);
          setIsSnapshotFallback(true);
          setErrorMessage(null);
          return;
        }
        setCards([]);
        setErrorMessage('Network error while checking your membership card. Please try again.');
      } finally {
        setLoading(false);
      }
    },
    [resolveSnapshotOrCache]
  );

  useEffect(() => {
    const initial = getInitialQueryFromLocation();
    if (initial.id || initial.phone || initial.snapshotToken) {
      setIdInput(initial.id);
      setPhoneInput(initial.phone);
      void fetchCards(initial.id, initial.phone, false, initial.snapshotToken);
    }
  }, [fetchCards]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void fetchCards(idInput, phoneInput, true, '');
  };

  const handleClear = () => {
    setIdInput('');
    setPhoneInput('');
    setCards([]);
    setErrorMessage(null);
    setUnconfigured(false);
    setIsSnapshotFallback(false);
    setHasSearched(false);
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/card');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FCFAFD] text-[#1F1A38]">
      <div className="h-1.5 w-full bg-gradient-to-r from-[#EC1C7A] via-[#8B5CF6] to-[#14B8A6]" />

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-8 sm:px-6 sm:py-12">
        {/* Header */}
        <header className="text-center">
          <div className="mx-auto flex justify-center">
            {!logoFailed ? (
              <img
                src={LOGO_SRC}
                alt="Slide & Glide — Kids Play & Party Area, Nagarbhavi"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="h-24 w-auto object-contain sm:h-28"
              />
            ) : (
              <div className="rounded-xl bg-gradient-to-r from-[#EC1C7A] via-[#8B5CF6] to-[#14B8A6] px-5 py-2.5 text-white">
                <span className="font-display text-xl font-bold">Slide &amp; Glide</span>
              </div>
            )}
          </div>
          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#1E1B7A] sm:text-3xl">
            Digital Membership Card
          </h1>
          <p className="mt-1.5 text-sm text-[#554D6B]">
            Slide &amp; Glide - Kids Play &amp; Party Area, Nagarbhavi
          </p>
        </header>

        {/* Lookup Form */}
        <form
          onSubmit={handleSubmit}
          className="mt-6 rounded-2xl border border-[#E6DFEF] bg-white p-4 shadow-xs sm:p-5"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="public-card-id"
                className="block text-xs font-medium text-[#554D6B]"
              >
                Membership ID
              </label>
              <input
                id="public-card-id"
                type="text"
                value={idInput}
                onChange={(e) => setIdInput(e.target.value)}
                placeholder="e.g. SG-101"
                maxLength={40}
                autoComplete="off"
                className="mt-1.5 min-h-11 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3.5 text-sm text-[#1F1A38] placeholder:text-[#9A90B0] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="public-card-phone"
                className="block text-xs font-medium text-[#554D6B]"
              >
                Registered Phone Number
              </label>
              <input
                id="public-card-phone"
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="e.g. 9876543210"
                maxLength={25}
                autoComplete="tel"
                className="mt-1.5 min-h-11 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3.5 text-sm text-[#1F1A38] placeholder:text-[#9A90B0] focus:border-[#DB2777] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#DB2777] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] disabled:opacity-60 whitespace-nowrap"
            >
              <Search className="h-4 w-4" />
              <span>{loading ? 'Checking Membership...' : 'View Digital Card'}</span>
            </button>

            {(idInput || phoneInput || hasSearched) && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-4 py-2.5 text-sm font-medium text-[#554D6B] transition-colors hover:bg-[#FCFAFD] hover:text-[#1F1A38] whitespace-nowrap"
              >
                <X className="h-4 w-4" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#736A8A]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
            <span>
              Only active, non-expired memberships are shown. Phone numbers are masked for privacy.
            </span>
          </p>
        </form>

        {/* Results */}
        <section className="mt-6 space-y-4" aria-live="polite">
          {loading && (
            <div className="animate-pulse overflow-hidden rounded-2xl border border-[#E6DFEF] bg-white">
              <div className="h-20 bg-gradient-to-r from-[#EC1C7A]/20 via-[#8B5CF6]/20 to-[#14B8A6]/20" />
              <div className="space-y-4 p-6">
                <div className="h-6 w-48 rounded bg-[#F5F1FA]" />
                <div className="h-4 w-36 rounded bg-[#F5F1FA]" />
                <div className="h-24 rounded-xl bg-[#F5F1FA]" />
              </div>
            </div>
          )}

          {!loading && errorMessage && (
            <div
              className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 text-sm ${
                unconfigured
                  ? 'border-[#B45309]/30 bg-[#B45309]/[0.06] text-[#92400E]'
                  : 'border-[#DC2626]/30 bg-[#DC2626]/5 text-[#DC2626]'
              }`}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="leading-relaxed">{errorMessage}</p>
            </div>
          )}

          {!loading && !errorMessage && hasSearched && cards.length === 0 && (
            <div className="rounded-2xl border border-[#E6DFEF] bg-white px-6 py-10 text-center">
              <p className="font-display text-base font-semibold text-[#1E1B7A]">
                No active membership found
              </p>
              <p className="mt-1.5 text-sm text-[#554D6B]">
                Only active, non-expired memberships appear here. Please double-check your
                Membership ID or 10-digit phone number, or contact Slide &amp; Glide, Nagarbhavi
                to renew.
              </p>
            </div>
          )}

          {!loading &&
            cards.map((card) => (
              <DigitalCardDisplay key={`${card.id}-${card.expiryDate}`} card={card} />
            ))}

          {!loading && isSnapshotFallback && cards.length > 0 && (
            <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-[#736A8A]">
              <Info className="h-3.5 w-3.5 shrink-0 text-[#6D28D9]" />
              <span>
                Shared card snapshot · Contact Slide &amp; Glide, Nagarbhavi for your latest
                balance after a visit.
              </span>
            </p>
          )}
        </section>
      </main>

      <footer className="border-t border-[#E6DFEF] bg-white px-4 py-4 text-center text-xs text-[#736A8A]">
        <span>Slide &amp; Glide - Kids Play &amp; Party Area, Nagarbhavi</span>
        <span className="mx-2 text-[#D4CBE0]" aria-hidden="true">
          ·
        </span>
        <a href="/privacy" className="font-medium text-[#554D6B] hover:text-[#1E1B7A] hover:underline">
          Privacy Policy
        </a>
      </footer>
    </div>
  );
}
