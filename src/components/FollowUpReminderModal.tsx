import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Mail, MessageCircle, X } from 'lucide-react';
import { ExpiredMember, PlanConfig } from '../types/membership';
import {
  BRAND_COMMUNICATION_NAME,
  buildExpiredFollowUpMessage,
  buildFollowUpEmailLink,
  normalizePhoneForWhatsApp,
  resolveDisplayPlanName,
} from '../lib/sheets';
import { formatDisplayDate, formatPhoneWithPlus91 } from '../lib/dateUtils';

interface FollowUpReminderModalProps {
  members: ExpiredMember[] | null;
  plans?: PlanConfig[];
  recipientEmail: string;
  expiryTemplate: string;
  justMoved?: boolean;
  onClose: () => void;
}

export function FollowUpReminderModal({
  members,
  plans,
  recipientEmail,
  expiryTemplate,
  justMoved = false,
  onClose,
}: FollowUpReminderModalProps) {
  const [customMessage, setCustomMessage] = useState('');
  const [copied, setCopied] = useState(false);

  const singleMember = members && members.length === 1 ? members[0] : null;

  useEffect(() => {
    if (!members || members.length === 0) return;
    if (members.length === 1) {
      setCustomMessage(buildExpiredFollowUpMessage(members[0], expiryTemplate, plans));
    } else {
      const summaryLines = members
        .map((m) => {
          const msg = buildExpiredFollowUpMessage(m, expiryTemplate, plans);
          return `${m.name} (${m.id} · ${formatPhoneWithPlus91(m.phone) || 'Missing +91 phone'}):\n${msg}`;
        })
        .join('\n\n');
      setCustomMessage(summaryLines);
    }
    setCopied(false);
  }, [members, expiryTemplate, plans]);

  if (!members || members.length === 0) return null;

  const emailTo = recipientEmail.trim() || 'tejas09.ravi@gmail.com';
  const mailtoHref = singleMember
    ? buildFollowUpEmailLink(emailTo, [singleMember], customMessage, plans)
    : buildFollowUpEmailLink(emailTo, members, expiryTemplate, plans);

  const singleWaDigits = singleMember ? normalizePhoneForWhatsApp(singleMember.phone) : '';
  const singleWaHref = singleWaDigits
    ? `https://wa.me/${singleWaDigits}?text=${encodeURIComponent(customMessage)}`
    : '';

  const handleCopy = async () => {
    try {
      const header = `${BRAND_COMMUNICATION_NAME}\nFollow-up reminder for ${emailTo}\n\n`;
      await navigator.clipboard.writeText(`${header}${customMessage}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A38]/35 px-4 py-6 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="followup-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#E6DFEF] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#0F766E]">
              {justMoved
                ? `Moved ${members.length} member${members.length === 1 ? '' : 's'} to Expired Members`
                : 'Expired membership follow-up'}
            </p>
            <h2
              id="followup-modal-title"
              className="mt-1 font-display text-lg font-semibold text-[#1E1B7A]"
            >
              Follow-Up Reminder for {emailTo}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reminder dialog"
            className="rounded-lg p-1.5 text-[#736A8A] transition-colors hover:bg-[#F5F1FA] hover:text-[#1F1A38]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 divide-y divide-[#E6DFEF] rounded-lg border border-[#E6DFEF] bg-[#FCFAFD]">
          {members.map((m) => (
            <div key={`${m.id}-${m.rowNumber}`} className="px-4 py-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium text-[#1F1A38]">{m.name}</span>
                <span className="font-mono text-xs text-[#736A8A] tabular-nums">
                  {m.id} · {formatPhoneWithPlus91(m.phone) || 'Missing +91 phone'}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#554D6B]">
                <span>{resolveDisplayPlanName(m.lastPlanName, undefined, plans)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Expired {formatDisplayDate(m.expiredOn)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#DC2626]">{m.reason}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4">
          <label
            htmlFor="followup-whatsapp-template"
            className="block text-xs font-medium text-[#554D6B]"
          >
            WhatsApp follow-up message template included in reminder
          </label>
          <textarea
            id="followup-whatsapp-template"
            rows={singleMember ? 4 : 6}
            value={customMessage}
            onChange={(e) => setCustomMessage(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#E6DFEF] bg-white p-3 text-sm leading-relaxed text-[#1F1A38] focus:border-[#DB2777] focus:outline-none"
          />
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <a
            href={mailtoHref}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#DB2777] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] whitespace-nowrap"
          >
            <Mail className="h-4 w-4" />
            <span>Email Reminder to {emailTo}</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-80" />
          </a>

          {singleWaHref && (
            <a
              href={singleWaHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#0F766E]/35 bg-[#0F766E]/5 px-4 py-2 text-sm font-medium text-[#0F766E] transition-colors hover:bg-[#0F766E]/10 whitespace-nowrap"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Send Follow-Up Directly on WhatsApp</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-80" />
            </a>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3 py-2 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD] whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#554D6B]" />
                  <span>Copy Reminder</span>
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
