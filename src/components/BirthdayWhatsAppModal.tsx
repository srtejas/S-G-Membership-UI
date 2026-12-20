import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, RotateCcw, X } from 'lucide-react';
import { BirthdayEnquiry } from '../types/membership';
import {
  buildBirthdayEnquiryMessage,
  normalizePhoneForWhatsApp,
} from '../lib/sheets';
import { formatDisplayDate, formatPhoneWithPlus91 } from '../lib/dateUtils';

interface BirthdayWhatsAppModalProps {
  enquiry: BirthdayEnquiry | null;
  justAdded?: boolean;
  onClose: () => void;
}

export function BirthdayWhatsAppModal({
  enquiry,
  justAdded = false,
  onClose,
}: BirthdayWhatsAppModalProps) {
  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!enquiry) return;
    setMessageText(buildBirthdayEnquiryMessage(enquiry));
    setCopied(false);
  }, [enquiry]);

  if (!enquiry) return null;

  const digits = normalizePhoneForWhatsApp(enquiry.phone);
  const formattedPhone = formatPhoneWithPlus91(enquiry.phone);
  const waHref = digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(messageText)}`
    : `https://wa.me/?text=${encodeURIComponent(messageText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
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
      aria-labelledby="birthday-whatsapp-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-[#E6DFEF] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#0F766E]">
              {justAdded
                ? 'Birthday enquiry saved to Google Sheets'
                : 'Standard birthday enquiry communication'}
            </p>
            <h2
              id="birthday-whatsapp-title"
              className="mt-1 font-display text-lg font-semibold text-[#1E1B7A]"
            >
              WhatsApp Reply for {enquiry.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close WhatsApp enquiry dialog"
            className="rounded-lg p-1.5 text-[#736A8A] transition-colors hover:bg-[#F5F1FA] hover:text-[#1F1A38]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] p-4 text-xs sm:grid-cols-3">
          <div>
            <p className="text-[#736A8A]">Phone (+91)</p>
            <p className="mt-0.5 font-mono font-medium text-[#1F1A38]">
              {formattedPhone || 'Missing phone'}
            </p>
          </div>
          <div>
            <p className="text-[#736A8A]">Birthday Date</p>
            <p className="mt-0.5 font-mono font-medium text-[#1F1A38]">
              {formatDisplayDate(enquiry.birthdayDate)}
            </p>
          </div>
          <div>
            <p className="text-[#736A8A]">Time Slot</p>
            <p className="mt-0.5 font-medium text-[#1F1A38]">
              {enquiry.preferredTimeSlot || 'Not specified'}
            </p>
          </div>
          <div>
            <p className="text-[#736A8A]">Guests</p>
            <p className="mt-0.5 font-mono font-medium text-[#1F1A38]">
              {enquiry.kidsCount} kids · {enquiry.adultsCount} adults
            </p>
          </div>
          <div>
            <p className="text-[#736A8A]">Decoration</p>
            <p className="mt-0.5 font-medium text-[#6D28D9]">{enquiry.decoration}</p>
          </div>
          <div>
            <p className="text-[#736A8A]">Status</p>
            <p
              className={`mt-0.5 font-medium ${
                enquiry.status === 'Completed Booking' ? 'text-[#0F766E]' : 'text-[#B45309]'
              }`}
            >
              {enquiry.status}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between">
            <label
              htmlFor="birthday-whatsapp-editor"
              className="text-xs font-medium text-[#554D6B]"
            >
              WhatsApp message
            </label>
            <button
              type="button"
              onClick={() => setMessageText(buildBirthdayEnquiryMessage(enquiry))}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#554D6B] hover:text-[#1F1A38]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset standard message</span>
            </button>
          </div>
          <textarea
            id="birthday-whatsapp-editor"
            rows={8}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#E6DFEF] bg-white p-3.5 text-sm leading-relaxed text-[#1F1A38] focus:border-[#DB2777] focus:outline-none"
          />
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          {!digits && (
            <p className="rounded-lg border border-[#B45309]/30 bg-[#B45309]/5 px-3 py-2 text-xs text-[#B45309]">
              No valid +91 phone number saved yet. Edit the enquiry to enable one-click WhatsApp.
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
              onClick={handleCopy}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3 py-2 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD] whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                  <span>Copied Message</span>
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
