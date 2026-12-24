import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Image as ImageIcon,
  Link2,
  MessageCircle,
  RotateCcw,
  Save,
  Search,
  Share2,
  Sparkles,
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
import { UPLOADED_PHOTO_CONTACTS_RAW } from '../data/photoContacts';

export const MAGIC_SHOW_POSTER_PATH = '/Magic-show-invitation.jpg';

const SENT_STORAGE_KEY = 'sg_magic_show_sent_v2';
const TEMPLATE_STORAGE_KEY = 'sg_magic_show_template_v3';
const INCLUDE_LINK_STORAGE_KEY = 'sg_magic_show_include_link_v1';

/**
 * Exact 40 unique 10-digit Indian mobile numbers from the 4 uploaded screenshots
 * that have NOT yet received the Magic Show WhatsApp message. Every other contact
 * defaults to Sent until saved progress is synced to Google Sheets.
 */
const MAGIC_SHOW_PENDING_SEED = new Set<string>([
  // Screenshot 1 (Sonu - Sadashiv)
  '9535172775', // Sonu
  '7411699059', // Manjunath
  '8762466362', // Anil
  '9538590780', // Shiny
  '9008077053', // Dinesh
  '8088447339', // Priya
  '6360015626', // Divakar
  '9606428535', // Anand
  '6300928839', // Mallikarjun
  '9880061046', // Renuka
  '9611637974', // Sadashiv
  // Screenshot 4 (Rakshit - Divakar)
  '9611154502', // Rakshit
  '9886553231', // Harshraj
  '9620070666', // Ashok
  '8884764606', // Anoj
  '9986089130', // Kula
  '9632825788', // Chan
  '8792964606', // Vasantha
  '9606597552', // Mahima
  '9538943344', // Sarvesh
  '9481811011', // Jayanthi
  '8904468337', // Rekha
  '6363990757', // Pooja
  '9880858703', // Divakar
  // Screenshot 3 (Durga - Nikhil; remaining rows overlap Screenshot 2)
  '8971971963', // Durga
  '8861122814', // Gayathri
  '9676074491', // Nikhil
  // Screenshot 2 (Srikanthiah - Monika)
  '9060614341', // Srikanthiah
  '9972859989', // Aruna
  '9741426362', // Vijay
  '9916551443', // Amrutha
  '9738219280', // Aruna
  '9538686979', // Bharath
  '9611366779', // Deepti
  '9886130662', // Gaurav
  '9108713461', // Vijay Lakshmi
  '9743707500', // Radhika
  '9686309711', // Priyanka
  '9980006518', // Praneetha
  '9632498295', // Monika
]);

const DEFAULT_MAGIC_SHOW_TEMPLATE = [
  'Greetings from Slide & Glide - Kids Play & Party Area,',
  '',
  '🎄✨ CHRISTMAS SPECIAL: MAGIC & PLAY AT SLIDE & GLIDE! 🎅🪄',
  'Make this Christmas Day unforgettable for your little ones! Join us for 90 minutes of festive excitement combining a Live Magic Show and Soft Play fun! 🎁🎈',
  '🌟 Event Highlights (1.5 Hours of Fun):',
  '🎩 45 Mins of Live Magic Show – Amazing tricks, laughter & holiday cheer!',
  '🛝 45 Mins of Soft Play Fun – Full access to slides, ball pool & play zones!',
  '📅 Date: 25th December (Christmas Day)',
  '⏰ Time: 4:30 PM – 6:00 PM',
  '📍 Venue: Slide & Glide Kids Soft Play Area (3rd Floor, S N Arcade, Above Bakasura Bandi, Annapoorneshwari Nagar, Nagarabhavi)',
  '🎟️ Limited slots available to keep play safe and comfortable—book early!',
  '📞 Call / WhatsApp to Reserve: 9739780837 | 9945958367',
  'Jump, Play & Celebrate the Magic of Christmas with us! 🥳✨',
].join('\n');

type SentFilter = 'all' | 'pending' | 'sent';

interface RecipientRecord {
  digits: string;
  name: string;
  formattedPhone: string;
  source: string;
}

interface MagicShowInvitesViewProps {
  customerContacts: CustomerContact[];
  activeMembers: ActiveMember[];
  expiredMembers: ExpiredMember[];
  birthdayEnquiries: BirthdayEnquiry[];
  sheetSentDigits: string[] | null;
  onSaveSentToSheet: (sentDigits: string[]) => Promise<void>;
  onShowToast: (msg: string) => void;
}

async function fetchPosterAssets(): Promise<{ jpegFile: File; pngBlob: Blob } | null> {
  try {
    const res = await fetch(MAGIC_SHOW_POSTER_PATH);
    if (!res.ok) return null;
    const rawBlob = await res.blob();
    const jpegFile = new File([rawBlob], 'Magic show invitation.jpg', {
      type: rawBlob.type || 'image/jpeg',
    });

    const objectUrl = URL.createObjectURL(rawBlob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Failed to decode invite image'));
        el.src = objectUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return { jpegFile, pngBlob: rawBlob };
      ctx.drawImage(img, 0, 0);
      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => {
          if (b) resolve(b);
          else reject(new Error('PNG conversion failed'));
        }, 'image/png');
      });
      return { jpegFile, pngBlob };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return null;
  }
}

export function MagicShowInvitesView({
  customerContacts,
  activeMembers,
  expiredMembers,
  birthdayEnquiries,
  sheetSentDigits,
  onSaveSentToSheet,
  onShowToast,
}: MagicShowInvitesViewProps) {
  const [messageTemplate, setMessageTemplate] = useState<string>(() => {
    if (typeof window === 'undefined') return DEFAULT_MAGIC_SHOW_TEMPLATE;
    return localStorage.getItem(TEMPLATE_STORAGE_KEY) || DEFAULT_MAGIC_SHOW_TEMPLATE;
  });

  const [includePosterLink, setIncludePosterLink] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return localStorage.getItem(INCLUDE_LINK_STORAGE_KEY) !== 'false';
  });

  const [localOverrides, setLocalOverrides] = useState<Record<string, boolean>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = localStorage.getItem(SENT_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, boolean>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });
  const [resetAllLocal, setResetAllLocal] = useState(false);
  const [savingSent, setSavingSent] = useState(false);

  const [includeCustomerTab, setIncludeCustomerTab] = useState(true);
  const [includeMembers, setIncludeMembers] = useState(true);
  const [includeBirthdays, setIncludeBirthdays] = useState(true);
  const [includePhotos, setIncludePhotos] = useState(
    () => customerContacts.length === 0
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [sentFilter, setSentFilter] = useState<SentFilter>('pending');
  const [posterReady, setPosterReady] = useState(false);
  const [canShareFiles, setCanShareFiles] = useState(false);
  const [imageCopiedFlag, setImageCopiedFlag] = useState(false);

  const cachedPngBlobRef = useRef<Blob | null>(null);
  const cachedJpegFileRef = useRef<File | null>(null);

  const sheetSentSet = useMemo(
    () => (sheetSentDigits !== null ? new Set(sheetSentDigits) : null),
    [sheetSentDigits]
  );

  const isDigitsSent = (digits: string): boolean => {
    if (Object.prototype.hasOwnProperty.call(localOverrides, digits)) {
      return Boolean(localOverrides[digits]);
    }
    if (resetAllLocal) return false;
    if (sheetSentSet !== null) return sheetSentSet.has(digits);
    return !MAGIC_SHOW_PENDING_SEED.has(digits);
  };

  const hasUnsavedSentChanges =
    sheetSentDigits === null || resetAllLocal || Object.keys(localOverrides).length > 0;

  const posterAbsoluteUrl = useMemo(() => {
    if (typeof window === 'undefined') return MAGIC_SHOW_POSTER_PATH;
    return `${window.location.origin}${MAGIC_SHOW_POSTER_PATH}`;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(TEMPLATE_STORAGE_KEY, messageTemplate);
  }, [messageTemplate]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(INCLUDE_LINK_STORAGE_KEY, String(includePosterLink));
  }, [includePosterLink]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(SENT_STORAGE_KEY, JSON.stringify(localOverrides));
  }, [localOverrides]);

  useEffect(() => {
    let active = true;
    void fetchPosterAssets().then((assets) => {
      if (!active || !assets) return;
      cachedPngBlobRef.current = assets.pngBlob;
      cachedJpegFileRef.current = assets.jpegFile;
      setPosterReady(true);
      try {
        if (
          typeof navigator !== 'undefined' &&
          typeof navigator.share === 'function' &&
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: [assets.jpegFile] })
        ) {
          setCanShareFiles(true);
        }
      } catch {
        setCanShareFiles(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const recipients = useMemo<RecipientRecord[]>(() => {
    const seen = new Map<string, RecipientRecord>();
    const addCandidate = (name: string, phone: string, source: string) => {
      const cleanName = name.trim();
      const digits = extractIndianLocalDigits(phone);
      if (!cleanName || digits.length !== 10 || seen.has(digits)) return;
      seen.set(digits, {
        digits,
        name: cleanName,
        formattedPhone: formatPhoneWithPlus91(digits),
        source,
      });
    };

    if (includeCustomerTab) {
      for (const c of customerContacts) addCandidate(c.name, c.phone, 'Customer Info');
    }
    if (includeMembers) {
      for (const m of activeMembers) addCandidate(m.name, m.phone, 'Active Member');
      for (const m of expiredMembers) addCandidate(m.name, m.phone, 'Expired Member');
    }
    if (includeBirthdays) {
      for (const b of birthdayEnquiries) addCandidate(b.name, b.phone, 'Birthday');
    }
    if (includePhotos) {
      for (const p of UPLOADED_PHOTO_CONTACTS_RAW) {
        addCandidate(p.name, p.phone, p.source);
      }
    }

    return Array.from(seen.values());
  }, [
    includeCustomerTab,
    includeMembers,
    includeBirthdays,
    includePhotos,
    customerContacts,
    activeMembers,
    expiredMembers,
    birthdayEnquiries,
  ]);

  const allKnownDigits = useMemo(() => {
    const set = new Set<string>();
    const add = (phone: string) => {
      const d = extractIndianLocalDigits(phone);
      if (d.length === 10) set.add(d);
    };
    for (const c of customerContacts) add(c.phone);
    for (const m of activeMembers) add(m.phone);
    for (const m of expiredMembers) add(m.phone);
    for (const b of birthdayEnquiries) add(b.phone);
    for (const p of UPLOADED_PHOTO_CONTACTS_RAW) add(p.phone);
    for (const r of recipients) set.add(r.digits);
    return set;
  }, [customerContacts, activeMembers, expiredMembers, birthdayEnquiries, recipients]);

  const sentCount = recipients.filter((r) => isDigitsSent(r.digits)).length;
  const pendingCount = Math.max(0, recipients.length - sentCount);

  const filteredRecipients = recipients.filter((r) => {
    const isSent = isDigitsSent(r.digits);
    if (sentFilter === 'sent' && !isSent) return false;
    if (sentFilter === 'pending' && isSent) return false;
    if (!searchQuery.trim()) return true;
    return matchesMemberSearch(searchQuery, { name: r.name, phone: r.formattedPhone });
  });

  const buildMessage = () => {
    let body = messageTemplate || DEFAULT_MAGIC_SHOW_TEMPLATE;
    if (includePosterLink && !body.includes(posterAbsoluteUrl)) {
      body = `${body}\n\nInvite image: ${posterAbsoluteUrl}`;
    }
    return body;
  };

  const buildWhatsAppUrl = (recipient: RecipientRecord) => {
    const text = buildMessage();
    return `https://wa.me/91${recipient.digits}?text=${encodeURIComponent(text)}`;
  };

  const copyPosterImageToClipboard = async (): Promise<boolean> => {
    try {
      const pngBlob = cachedPngBlobRef.current;
      if (!pngBlob) return false;
      if (typeof navigator === 'undefined' || !navigator.clipboard?.write) return false;
      if (typeof ClipboardItem === 'undefined') return false;
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
      setImageCopiedFlag(true);
      setTimeout(() => setImageCopiedFlag(false), 2500);
      return true;
    } catch {
      return false;
    }
  };

  const handleCopyImageClick = async () => {
    const ok = await copyPosterImageToClipboard();
    if (ok) {
      onShowToast('Magic Show invite image copied — press Ctrl+V in WhatsApp to attach');
    } else {
      onShowToast('Could not copy image automatically. Use Download Poster to attach it.');
    }
  };

  const handleCopyPosterLink = () => {
    void navigator.clipboard
      ?.writeText(posterAbsoluteUrl)
      .then(() => onShowToast('Copied invite poster link'))
      .catch(() => onShowToast('Unable to copy link in this browser'));
  };

  const handleCopyMessageSample = () => {
    const msg = buildMessage();
    void navigator.clipboard
      ?.writeText(msg)
      .then(() => onShowToast('Copied WhatsApp invite message'))
      .catch(() => onShowToast('Unable to copy message'));
  };

  const markSent = (digits: string, value = true) => {
    setLocalOverrides((prev) => ({ ...prev, [digits]: value }));
  };

  const handleWhatsAppLinkClick = (recipient: RecipientRecord) => {
    markSent(recipient.digits, true);
    void copyPosterImageToClipboard().then((copied) => {
      if (copied) {
        onShowToast(
          `Opened WhatsApp for ${recipient.name} & copied invite image — press Ctrl+V (or ⌘+V) to attach`
        );
      } else {
        onShowToast(`Opened WhatsApp for ${recipient.name} with invite link included`);
      }
    });
  };

  const handleNativeShare = async (recipient: RecipientRecord) => {
    const file = cachedJpegFileRef.current;
    const text = buildMessage();
    if (!file || !canShareFiles) {
      onShowToast('Direct image sharing is not supported on this browser — use WhatsApp button');
      return;
    }
    try {
      await navigator.share({
        title: 'Slide & Glide Live Magic Show',
        text,
        files: [file],
      });
      markSent(recipient.digits, true);
      onShowToast(`Shared invite image & message for ${recipient.name}`);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      onShowToast('Share cancelled or unavailable — use the WhatsApp button instead');
    }
  };

  const handleResetSent = () => {
    setResetAllLocal(true);
    setLocalOverrides({});
    onShowToast('Reset all contacts to Not sent — click Save to Sheet to sync across devices');
  };

  const handleSaveProgress = async () => {
    setSavingSent(true);
    try {
      const sentDigitsToSave: string[] = [];
      for (const digits of allKnownDigits) {
        if (isDigitsSent(digits)) sentDigitsToSave.push(digits);
      }
      await onSaveSentToSheet(sentDigitsToSave);
      setResetAllLocal(false);
      setLocalOverrides({});
    } finally {
      setSavingSent(false);
    }
  };

  const nextPendingRecipient = recipients.find((r) => !isDigitsSent(r.digits)) ?? null;

  return (
    <div className="space-y-6">
      {/* Top Progress Strip */}
      <div className="grid grid-cols-1 divide-y divide-[#E6DFEF] overflow-hidden rounded-xl border border-[#E6DFEF] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#736A8A]">Unique Customers Ready</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#1E1B7A] tabular-nums">
            {recipients.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#736A8A]">
            Deduplicated across selected sources
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-[#736A8A]">Invites Opened / Sent</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0F766E] tabular-nums">
            {sentCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#736A8A]">
            {recipients.length > 0
              ? `${Math.round((sentCount / recipients.length) * 100)}% completed`
              : 'No recipients selected'}
          </p>
        </div>
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <div>
            <p className="text-xs font-medium text-[#736A8A]">Remaining to Send</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#DB2777] tabular-nums">
              {pendingCount}
            </p>
          </div>
          {nextPendingRecipient && (
            <a
              href={buildWhatsAppUrl(nextPendingRecipient)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleWhatsAppLinkClick(nextPendingRecipient)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#DB2777] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] whitespace-nowrap shrink-0"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Send Next</span>
            </a>
          )}
        </div>
      </div>

      {/* Recipients List (Sending Details Moved Up) */}
      <section className="overflow-hidden rounded-xl border border-[#E6DFEF] bg-white">
        <div className="space-y-3 border-b border-[#E6DFEF] px-5 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-[#1E1B7A]">
                One-Click Customer Invites ({filteredRecipients.length} of {recipients.length})
              </h2>
              <p className="text-xs text-[#736A8A]">
                Every contact appears once (filtered by 10-digit Indian mobile number).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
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
                    aria-label="Clear invite search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#736A8A] hover:text-[#1F1A38]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleSaveProgress()}
                disabled={savingSent}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                  hasUnsavedSentChanges
                    ? 'bg-[#6D28D9] text-white hover:bg-[#5B21B6]'
                    : 'border border-[#0F766E]/35 bg-[#0F766E]/[0.06] text-[#0F766E] hover:bg-[#0F766E]/[0.12]'
                }`}
              >
                <Save className="h-3.5 w-3.5" />
                <span>
                  {savingSent
                    ? 'Saving...'
                    : hasUnsavedSentChanges
                    ? 'Save Progress to Sheet'
                    : 'Synced with Sheet'}
                </span>
              </button>

              {sentCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetSent}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E6DFEF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#554D6B] hover:text-[#1E1B7A] whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset Sent</span>
                </button>
              )}
            </div>
          </div>

          {/* Source & Status Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#554D6B]">
              <span className="font-medium text-[#736A8A]">Include:</span>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeCustomerTab}
                  onChange={(e) => setIncludeCustomerTab(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#D4CBE0] text-[#DB2777]"
                />
                <span>Customer Info ({customerContacts.length})</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeMembers}
                  onChange={(e) => setIncludeMembers(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#D4CBE0] text-[#DB2777]"
                />
                <span>Members ({activeMembers.length + expiredMembers.length})</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeBirthdays}
                  onChange={(e) => setIncludeBirthdays(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#D4CBE0] text-[#DB2777]"
                />
                <span>Birthdays ({birthdayEnquiries.length})</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includePhotos}
                  onChange={(e) => setIncludePhotos(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#D4CBE0] text-[#DB2777]"
                />
                <span>Uploaded Photos</span>
              </label>
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { key: 'all', label: `All (${recipients.length})` },
                  { key: 'pending', label: `Not Sent (${pendingCount})` },
                  { key: 'sent', label: `Sent (${sentCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSentFilter(tab.key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    sentFilter === tab.key
                      ? 'bg-[#1E1B7A] text-white'
                      : 'bg-[#F6F2FA] text-[#554D6B] hover:text-[#1E1B7A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E6DFEF] bg-[#FCFAFD] text-xs text-[#736A8A]">
              <tr>
                <th className="px-5 py-3 font-medium">Customer</th>
                <th className="px-5 py-3 font-medium">Contact Number</th>
                <th className="px-5 py-3 font-medium">Source</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Send Invite</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6DFEF]">
              {filteredRecipients.map((recipient) => {
                const isSent = isDigitsSent(recipient.digits);
                return (
                  <tr
                    key={recipient.digits}
                    className={`transition-colors ${
                      isSent ? 'bg-[#0F766E]/[0.03]' : 'hover:bg-[#FCFAFD]'
                    }`}
                  >
                    <td className="px-5 py-3 font-medium text-[#1F1A38] whitespace-nowrap">
                      {recipient.name}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-[#554D6B] tabular-nums whitespace-nowrap">
                      {recipient.formattedPhone}
                    </td>
                    <td className="px-5 py-3 text-xs text-[#736A8A] whitespace-nowrap">
                      {recipient.source}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => markSent(recipient.digits, !isSent)}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium transition-colors ${
                          isSent
                            ? 'bg-[#0F766E]/10 text-[#0F766E] hover:bg-[#0F766E]/20'
                            : 'bg-[#F6F2FA] text-[#736A8A] hover:text-[#1E1B7A]'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{isSent ? 'Sent' : 'Not sent'}</span>
                      </button>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {canShareFiles && (
                          <button
                            type="button"
                            onClick={() => void handleNativeShare(recipient)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#8B5CF6]/35 bg-[#F6F2FA] px-2.5 py-1.5 text-xs font-medium text-[#6D28D9] transition-colors hover:bg-[#EDE6F5]"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                            <span>Share + Image</span>
                          </button>
                        )}
                        <a
                          href={buildWhatsAppUrl(recipient)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleWhatsAppLinkClick(recipient)}
                          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                            isSent
                              ? 'border border-[#14B8A6]/40 bg-white text-[#0F766E] hover:bg-[#14B8A6]/[0.08]'
                              : 'bg-[#14B8A6] text-white hover:bg-[#0F766E]'
                          }`}
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>WhatsApp</span>
                          {posterReady && (
                            <ImageIcon className="h-3 w-3 opacity-80" aria-hidden="true" />
                          )}
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredRecipients.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-sm text-[#736A8A]">
                    {recipients.length === 0
                      ? 'Select at least one customer source above to generate WhatsApp invites.'
                      : 'No contacts match your current search or filter.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Invite Poster & Editable Message Composer */}
      <section className="grid grid-cols-1 gap-6 rounded-xl border border-[#E6DFEF] bg-white p-5 lg:grid-cols-12">
        {/* Poster Image Column */}
        <div className="flex flex-col gap-3 lg:col-span-4">
          <div className="overflow-hidden rounded-xl border border-[#E6DFEF] bg-[#FCFAFD]">
            <img
              src={MAGIC_SHOW_POSTER_PATH}
              alt="Christmas Special Live Magic Show at Slide & Glide — 25th Dec, 4:30 PM to 6:00 PM, ₹350 per Kid"
              className="h-auto w-full object-contain"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void handleCopyImageClick()}
              disabled={!posterReady}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-[#8B5CF6]/35 bg-[#F6F2FA] px-3 py-1.5 text-xs font-medium text-[#1E1B7A] transition-colors hover:bg-[#EDE6F5] disabled:opacity-50"
            >
              {imageCopiedFlag ? (
                <Check className="h-3.5 w-3.5 text-[#0F766E]" />
              ) : (
                <ClipboardCopy className="h-3.5 w-3.5 text-[#6D28D9]" />
              )}
              <span>{imageCopiedFlag ? 'Copied!' : 'Copy Image'}</span>
            </button>

            <a
              href={MAGIC_SHOW_POSTER_PATH}
              download="Magic show invitation.jpg"
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3 py-1.5 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD]"
            >
              <Download className="h-3.5 w-3.5 text-[#554D6B]" />
              <span>Download</span>
            </a>
          </div>

          <button
            type="button"
            onClick={handleCopyPosterLink}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 py-1.5 text-xs font-medium text-[#554D6B] transition-colors hover:text-[#1E1B7A]"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Copy Direct Poster Link</span>
          </button>
        </div>

        {/* Message Template Column */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-8">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#1E1B7A]">
                <Sparkles className="h-4 w-4 text-[#DB2777]" />
                <span>Christmas Special — Live Magic Show</span>
              </h2>
              <button
                type="button"
                onClick={() => setMessageTemplate(DEFAULT_MAGIC_SHOW_TEMPLATE)}
                className="inline-flex items-center gap-1 rounded-md border border-[#E6DFEF] bg-white px-2.5 py-1 text-xs font-medium text-[#554D6B] hover:text-[#1E1B7A]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset Text</span>
              </button>
            </div>
            <p className="mt-1 text-xs text-[#554D6B]">
              Uses the <strong>Greetings from Slide &amp; Glide - Kids Play &amp; Party Area</strong>{' '}
              greeting with no customer names. The invite poster link stays attached below
              automatically.
            </p>

            <label htmlFor="magic-show-template" className="mt-3 block text-xs font-medium text-[#554D6B]">
              WhatsApp Message Template
            </label>
            <textarea
              id="magic-show-template"
              rows={12}
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 py-2.5 text-xs leading-relaxed text-[#1F1A38] focus:border-[#8B5CF6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/20"
            />

            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-[#1F1A38]">
              <input
                type="checkbox"
                checked={includePosterLink}
                onChange={(e) => setIncludePosterLink(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#D4CBE0] text-[#DB2777] focus:ring-[#8B5CF6]"
              />
              <span>Include clickable poster image link inside the WhatsApp message</span>
            </label>
          </div>

          {/* Honest How-It-Works Note */}
          <div className="rounded-lg border border-[#14B8A6]/30 bg-[#14B8A6]/[0.06] px-4 py-3 text-xs leading-relaxed text-[#1F1A38]">
            <p className="font-semibold text-[#0F766E]">How image attachment works on WhatsApp</p>
            <p className="mt-1 text-[#554D6B]">
              WhatsApp links (<code className="font-mono">wa.me</code>) only pre-fill text—so each{' '}
              <strong>WhatsApp</strong> click above automatically{' '}
              <strong>copies the invite image to your clipboard</strong> and opens the chat with the
              message ready. Just press <strong>Ctrl+V</strong> (or{' '}
              <strong>⌘+V</strong>) inside WhatsApp to attach the poster and send.
              {canShareFiles && (
                <>
                  {' '}
                  On this device you can also tap <strong>Share + Image</strong> to hand both the
                  actual image and message directly to WhatsApp in one tap.
                </>
              )}
            </p>
          </div>

          {/* Live Preview */}
          <div className="rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium uppercase tracking-wide text-[#736A8A]">
                Message Preview
              </span>
              <button
                type="button"
                onClick={handleCopyMessageSample}
                className="text-[11px] font-medium text-[#6D28D9] hover:underline"
              >
                Copy Message
              </button>
            </div>
            <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-[#1F1A38]">
              {buildMessage()}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
