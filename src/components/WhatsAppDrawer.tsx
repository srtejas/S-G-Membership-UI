import { useEffect, useState } from 'react';
import {
  Archive,
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  MessageCircle,
  RotateCcw,
  X,
} from 'lucide-react';
import { ActiveMember, PlanConfig } from '../types/membership';
import {
  buildActiveMemberDigitalCard,
  buildShareableDigitalCardUrl,
  buildWhatsAppMessage,
  normalizePhoneForWhatsApp,
  resolveDisplayPlanName,
} from '../lib/sheets';
import {
  daysRemaining,
  formatDisplayDate,
  formatPhoneWithPlus91,
  getMemberHealthStatus,
  getSessionsLeft,
  isMemberCardActive,
} from '../lib/dateUtils';
import { renderMembershipCardBlob } from '../lib/membershipCardCanvas';

const LOGO_SRC = '/assets/aistudio/Raw_logo_1771e965.png';

interface WhatsAppDrawerProps {
  member: ActiveMember | null;
  plans: PlanConfig[];
  template: string;
  justLoggedSession?: boolean;
  onClose: () => void;
  onMoveToExpired: (member: ActiveMember) => void;
}

export function WhatsAppDrawer({
  member,
  plans,
  template,
  justLoggedSession = false,
  onClose,
  onMoveToExpired,
}: WhatsAppDrawerProps) {
  const [messageText, setMessageText] = useState('');
  const [copiedText, setCopiedText] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [copiedCardLink, setCopiedCardLink] = useState(false);
  const [copyWarning, setCopyWarning] = useState<string | null>(null);
  const [downloadingImage, setDownloadingImage] = useState(false);
  const [imageFeedback, setImageFeedback] = useState<string | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);
  const [cardBlob, setCardBlob] = useState<Blob | null>(null);
  const [cardPreviewUrl, setCardPreviewUrl] = useState<string | null>(null);

  const matchedPlan = member ? plans.find((p) => p.slot === member.planSlot) : undefined;
  const displayPlanName = member
    ? resolveDisplayPlanName(member.planName, member.planSlot, plans)
    : '';

  useEffect(() => {
    if (!member) {
      setCardBlob(null);
      setCardPreviewUrl(null);
      return;
    }
    setMessageText(buildWhatsAppMessage(member, template, matchedPlan?.whatsappNote, plans));
    setCopiedText(false);
    setCopiedImage(false);
    setCopiedCardLink(false);
    setCopyWarning(null);
    setImageFeedback(null);

    let cancelled = false;
    let generatedUrl: string | null = null;
    setCardBlob(null);
    setCardPreviewUrl(null);

    void renderMembershipCardBlob(member, plans)
      .then((blob) => {
        if (cancelled) return;
        generatedUrl = URL.createObjectURL(blob);
        setCardBlob(blob);
        setCardPreviewUrl(generatedUrl);
      })
      .catch(() => {
        // Fallback HTML preview remains visible
      });

    return () => {
      cancelled = true;
      if (generatedUrl) {
        URL.revokeObjectURL(generatedUrl);
      }
    };
  }, [member, plans, template, matchedPlan?.whatsappNote]);

  if (!member) return null;

  const digits = normalizePhoneForWhatsApp(member.phone);
  const formattedPhone = formatPhoneWithPlus91(member.phone);
  const waHref = digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(messageText)}`
    : `https://wa.me/?text=${encodeURIComponent(messageText)}`;

  const hoursLeft = getSessionsLeft(member);
  const daysLeft = daysRemaining(member.expiryDate);
  const health = getMemberHealthStatus(member);

  let progressRatio = 100;
  if (member.trackingMode !== 'Duration' && member.sessionsTotal > 0) {
    progressRatio = Math.max(0, Math.min(100, (hoursLeft / member.sessionsTotal) * 100));
  } else if (daysLeft !== null && member.startDate && member.expiryDate) {
    const startMs = new Date(`${member.startDate}T00:00:00`).getTime();
    const endMs = new Date(`${member.expiryDate}T00:00:00`).getTime();
    const totalDays = Math.max(1, Math.ceil((endMs - startMs) / (1000 * 60 * 60 * 24)));
    progressRatio = Math.max(0, Math.min(100, (daysLeft / totalDays) * 100));
  }

  const handleReset = () => {
    setMessageText(buildWhatsAppMessage(member, template, matchedPlan?.whatsappNote, plans));
  };

  const isCardActive = isMemberCardActive(member);
  const digitalCard = buildActiveMemberDigitalCard(member, plans);
  const digitalCardUrl = buildShareableDigitalCardUrl(digitalCard);

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCopyCardLink = async () => {
    try {
      await navigator.clipboard.writeText(digitalCardUrl);
      setCopiedCardLink(true);
      setTimeout(() => setCopiedCardLink(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleAppendCardLink = () => {
    if (messageText.includes(digitalCardUrl)) return;
    const suffix = `\n\nCheck your digital membership card & remaining benefits:\n${digitalCardUrl}`;
    setMessageText((prev) => `${prev.trimEnd()}${suffix}`);
  };

  const triggerBlobDownload = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${member.id}-${member.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-pass.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCard = async () => {
    setDownloadingImage(true);
    setImageFeedback(null);
    setCopyWarning(null);
    try {
      const blob = cardBlob ?? (await renderMembershipCardBlob(member, plans));
      triggerBlobDownload(blob);
      setImageFeedback('Downloaded membership card PNG with logo.');
    } catch {
      setCopyWarning('Could not generate card image.');
    } finally {
      setDownloadingImage(false);
    }
  };

  const handleCopyCardImage = async () => {
    setImageFeedback(null);
    setCopyWarning(null);

    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      const blob = cardBlob ?? (await renderMembershipCardBlob(member, plans).catch(() => null));
      if (blob) triggerBlobDownload(blob);
      setCopyWarning(
        'Direct image copy is not supported in this browser — card PNG downloaded instead (or right-click the card above to copy).'
      );
      return;
    }

    try {
      // Pass pre-rendered Blob or Promise<Blob> synchronously inside the click event
      // so the browser preserves transient user activation.
      const itemData: Record<string, Blob | Promise<Blob>> = {
        'image/png': cardBlob ?? renderMembershipCardBlob(member, plans),
      };
      await navigator.clipboard.write([new ClipboardItem(itemData)]);
      setCopiedImage(true);
      setImageFeedback('Card image copied—paste directly into WhatsApp.');
      setTimeout(() => setCopiedImage(false), 2500);
    } catch {
      try {
        // Retry once with an already-resolved Blob if the browser rejected Promise<Blob> in ClipboardItem
        const resolvedBlob = cardBlob ?? (await renderMembershipCardBlob(member, plans));
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': resolvedBlob })]);
        setCopiedImage(true);
        setImageFeedback('Card image copied—paste directly into WhatsApp.');
        setTimeout(() => setCopiedImage(false), 2500);
      } catch {
        const fallbackBlob = cardBlob ?? (await renderMembershipCardBlob(member, plans).catch(() => null));
        if (fallbackBlob) triggerBlobDownload(fallbackBlob);
        setCopyWarning(
          'Clipboard image write was blocked in this window — card PNG downloaded instead. You can also right-click the card above and choose "Copy image".'
        );
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[#1F1A38]/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whatsapp-drawer-title"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#E6DFEF] bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#E6DFEF] px-6 py-5">
          <div>
            <p className="text-xs font-medium text-[#0F766E]">
              {justLoggedSession
                ? 'Session recorded in Google Sheets'
                : 'Post-session membership card & WhatsApp'}
            </p>
            <h2
              id="whatsapp-drawer-title"
              className="mt-1 font-display text-lg font-semibold text-[#1E1B7A]"
            >
              {member.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close summary drawer"
            className="rounded-lg p-1.5 text-[#736A8A] transition-colors hover:bg-[#F5F1FA] hover:text-[#1F1A38]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Visual Membership Summary Card matching shareable PNG */}
          {cardPreviewUrl ? (
            <div className="overflow-hidden rounded-xl border border-[#E6DFEF] bg-white">
              <img
                src={cardPreviewUrl}
                alt={`Slide & Glide membership card for ${member.name}`}
                referrerPolicy="no-referrer"
                className="block h-auto w-full"
              />
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#E6DFEF] bg-white">
              <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#EC1C7A] via-[#8B5CF6] to-[#14B8A6] px-4 py-3.5 text-white">
                <div className="flex items-center gap-3 min-w-0">
                  {!logoFailed && (
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-white p-0.5 shadow-xs">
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
                    <p className="font-display text-sm font-bold tracking-tight">Slide &amp; Glide</p>
                    <p className="truncate text-[11px] text-white/90">
                      Kids Play &amp; Party Area, Nagarbhavi
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-sm font-semibold tabular-nums">{member.id}</p>
                  <p className="text-[11px] text-white/90">
                    {health === 'Ready to Expire'
                      ? 'Action Needed'
                      : health === 'Low Balance'
                      ? 'Expiring Soon'
                      : 'Active'}
                  </p>
                </div>
              </div>

              <div className="space-y-4 p-5">
                <div>
                  <p className="font-display text-lg font-semibold text-[#1E1B7A]">{member.name}</p>
                  <p className="mt-0.5 text-xs text-[#554D6B]">
                    {/\bmembership$/i.test(displayPlanName)
                      ? displayPlanName
                      : `${displayPlanName} Membership`}{' '}
                    ·{' '}
                    <span
                      className={`font-mono tabular-nums ${
                        formattedPhone ? '' : 'font-sans text-[#B45309]'
                      }`}
                    >
                      {formattedPhone || 'Missing +91 phone'}
                    </span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 border-t border-[#E6DFEF] pt-4">
                  <div>
                    <p className="text-[11px] font-medium text-[#736A8A]">Hours remaining</p>
                    {member.trackingMode === 'Duration' ? (
                      <>
                        <p className="mt-1 font-display text-xl font-bold text-[#0F766E]">
                          Unlimited
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#736A8A] tabular-nums">
                          {member.sessionsUsed} hrs played
                        </p>
                      </>
                    ) : (
                      <>
                        <p
                          className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                            hoursLeft <= 0
                              ? 'text-[#DC2626]'
                              : hoursLeft <= 2
                              ? 'text-[#B45309]'
                              : 'text-[#0F766E]'
                          }`}
                        >
                          {hoursLeft} hrs
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#736A8A] tabular-nums">
                          of {member.sessionsTotal} hrs ({member.sessionsUsed} used)
                        </p>
                      </>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-medium text-[#736A8A]">Active until</p>
                    <p className="mt-1 font-display text-base font-semibold text-[#1E1B7A] tabular-nums">
                      {formatDisplayDate(member.expiryDate)}
                    </p>
                    <p
                      className={`mt-0.5 font-mono text-[11px] tabular-nums ${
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
                        : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`}
                    </p>
                  </div>
                </div>

                {/* Visual Progress Bar */}
                <div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#F5F1FA]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        health === 'Ready to Expire'
                          ? 'bg-[#DC2626]'
                          : 'bg-gradient-to-r from-[#EC1C7A] via-[#8B5CF6] to-[#14B8A6]'
                      }`}
                      style={{ width: `${progressRatio}%` }}
                    />
                  </div>
                  <p className="mt-2 font-mono text-[11px] text-[#736A8A] tabular-nums">
                    Started {formatDisplayDate(member.startDate)} · Last visit{' '}
                    {formatDisplayDate(member.lastSessionDate)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Share Card Image Controls */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopyCardImage}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 py-2 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#F5F1FA] whitespace-nowrap"
              >
                {copiedImage ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                    <span>Card Copied</span>
                  </>
                ) : (
                  <>
                    <ImageIcon className="h-3.5 w-3.5 text-[#DB2777]" />
                    <span>Copy Card Image</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadCard}
                disabled={downloadingImage}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 py-2 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#F5F1FA] disabled:opacity-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-[#7C3AED]" />
                <span>Download Card PNG</span>
              </button>
            </div>
            {imageFeedback && <p className="text-xs text-[#0F766E]">{imageFeedback}</p>}
            {copyWarning && <p className="text-xs text-[#B45309]">{copyWarning}</p>}
          </div>

          {isCardActive && (
            <div className="rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#1E1B7A]">
                  <Link2 className="h-3.5 w-3.5 text-[#0F766E]" />
                  <span>Digital Membership Card Link</span>
                </p>
                <a
                  href={digitalCardUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E] hover:underline whitespace-nowrap"
                >
                  <span>Open</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <p className="mt-1 truncate font-mono text-[11px] text-[#736A8A]">
                {digitalCardUrl}
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyCardLink}
                  className="inline-flex min-h-8 items-center justify-center gap-1.5 rounded-md border border-[#E6DFEF] bg-white px-2.5 py-1 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#F5F1FA] whitespace-nowrap"
                >
                  {copiedCardLink ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[#6D28D9]" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleAppendCardLink}
                  disabled={messageText.includes(digitalCardUrl)}
                  className="inline-flex min-h-8 items-center justify-center gap-1.5 rounded-md border border-[#E6DFEF] bg-white px-2.5 py-1 text-xs font-medium text-[#DB2777] transition-colors hover:bg-[#F5F1FA] disabled:opacity-50 whitespace-nowrap"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>
                    {messageText.includes(digitalCardUrl) ? 'Added to Message' : 'Add to Message'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {health === 'Ready to Expire' && (
            <div className="rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/5 p-4">
              <p className="text-sm font-medium text-[#DC2626]">
                {hoursLeft <= 0 && member.trackingMode !== 'Duration'
                  ? 'Final hours completed (0 hrs remaining)'
                  : 'Membership end date has passed'}
              </p>
              <p className="mt-1 text-xs text-[#554D6B]">
                After sharing this card, move {member.name} to Expired Members to trigger the
                follow-up reminder.
              </p>
              <button
                type="button"
                onClick={() => onMoveToExpired(member)}
                className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#DC2626]/35 bg-white px-3 py-1.5 text-xs font-medium text-[#DC2626] transition-colors hover:bg-[#DC2626]/5"
              >
                <Archive className="h-3.5 w-3.5" />
                <span>Move to Expired &amp; Notify</span>
              </button>
            </div>
          )}

          {/* Editable WhatsApp Message */}
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="whatsapp-message-editor"
                className="text-xs font-medium text-[#554D6B]"
              >
                WhatsApp text message
              </label>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#554D6B] transition-colors hover:text-[#1F1A38]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset to template</span>
              </button>
            </div>
            <textarea
              id="whatsapp-message-editor"
              rows={4}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="mt-2 w-full rounded-lg border border-[#E6DFEF] bg-white p-3.5 text-sm leading-relaxed text-[#1F1A38] focus:border-[#DB2777] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2.5 border-t border-[#E6DFEF] px-6 py-4">
          {!digits && (
            <p className="rounded-lg border border-[#B45309]/30 bg-[#B45309]/5 px-3 py-2 text-xs text-[#B45309]">
              No +91 phone number saved for this member yet. Edit their entry to enable direct
              one-click WhatsApp messaging, or use Copy Card Image / Copy Message below.
            </p>
          )}
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#DB2777] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] whitespace-nowrap"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{digits ? 'Open in WhatsApp' : 'Pick Contact in WhatsApp'}</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-80" />
          </a>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3 py-2 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD] whitespace-nowrap"
            >
              {copiedText ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                  <span>Copied Text</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#554D6B]" />
                  <span>Copy Message</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#E6DFEF] bg-white px-3 py-2 text-xs font-medium text-[#554D6B] transition-colors hover:bg-[#FCFAFD] hover:text-[#1F1A38] whitespace-nowrap"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
