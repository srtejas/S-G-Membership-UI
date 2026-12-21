import {
  ActiveMember,
  BirthdayEnquiry,
  BirthdayStatus,
  CustomerContact,
  DecorationOption,
  DurationUnit,
  ExpiredMember,
  LedgerPayload,
  PlanConfig,
  PlanSlot,
  PublicDigitalCard,
  SessionLogEntry,
  TrackingMode,
  WorkbookMeta,
} from '../types/membership';
import {
  daysRemaining,
  daysRemainingIST,
  extractIndianLocalDigits,
  formatDisplayDate,
  formatPhoneWithPlus91,
  getSessionsLeft,
  maskIndianPhone,
  normalizeDateISO,
  todayISO,
} from './dateUtils';

export const DEFAULT_SPREADSHEET_ID =
  extractSpreadsheetId(import.meta.env.VITE_DEFAULT_SPREADSHEET_ID ?? '') ||
  '1XRqL1cw5WgQzHpijA_z5iPRiG0HMMWAcaJRVVjkggNI';

export const BRAND_COMMUNICATION_NAME =
  'Slide & Glide - Kids Play & Party Area, Nagarbhavi';

export const DEFAULT_PLANS: PlanConfig[] = [
  {
    slot: 'Plan 1',
    name: 'Lite',
    trackingMode: 'Duration',
    defaultSessions: 0,
    durationValue: 1,
    durationUnit: 'months',
    whatsappNote: 'Unlimited sessions with your Lite membership until your end date.',
  },
  {
    slot: 'Plan 2',
    name: 'Standard',
    trackingMode: 'Both',
    defaultSessions: 10,
    durationValue: 3,
    durationUnit: 'months',
    whatsappNote:
      'Standard membership ends after 10 sessions or on your end date, whichever comes first.',
  },
  {
    slot: 'Plan 3',
    name: 'Plus',
    trackingMode: 'Both',
    defaultSessions: 20,
    durationValue: 6,
    durationUnit: 'months',
    whatsappNote:
      'Plus membership ends after 20 sessions or on your end date, whichever comes first.',
  },
  {
    slot: 'Plan 4',
    name: 'Premier',
    trackingMode: 'Duration',
    defaultSessions: 0,
    durationValue: 365,
    durationUnit: 'days',
    whatsappNote: 'Unlimited plays with your Premier membership until your end date.',
  },
];

export const DEFAULT_WHATSAPP_TEMPLATE =
  'Hi {name}, thank you for visiting Slide & Glide - Kids Play & Party Area, Nagarbhavi today! Here is your {plan} membership update: {balance_summary}. See you at your next session!';

export const DEFAULT_EXPIRY_WHATSAPP_TEMPLATE =
  'Hi {name}, your {plan} membership (ID: {id}) at Slide & Glide - Kids Play & Party Area, Nagarbhavi ended on {expiry_date}. We would love to have you back—reply here to renew your membership!';

export const DEFAULT_FOLLOWUP_EMAIL = 'tejas09.ravi@gmail.com';

const ACTIVE_HEADERS = [
  'Member ID',
  'Full Name',
  'WhatsApp Phone',
  'Plan Slot',
  'Plan Name',
  'Tracking Mode',
  'Sessions Used',
  'Sessions Total',
  'Start Date',
  'Expiry Date',
  'Last Session Date',
  'Notes',
];

const EXPIRED_HEADERS = [
  'Member ID',
  'Full Name',
  'WhatsApp Phone',
  'Last Plan Name',
  'Sessions Completed',
  'Start Date',
  'Expired On',
  'Reason',
  'Notes',
];

const PLANS_HEADERS = [
  'Plan Slot',
  'Plan Name',
  'Tracking Mode',
  'Default Sessions',
  'Duration Spec',
  'WhatsApp Note',
];

const LOG_HEADERS = [
  'Timestamp',
  'Member ID',
  'Full Name',
  'Plan Name',
  'Change',
  'Staff Email',
];

const BIRTHDAY_HEADERS = [
  'Enquiry ID',
  'Name',
  'Phone (+91)',
  'No. of Kids',
  'No. of Adults',
  'Decoration',
  'Birthday Date',
  'Preferred Time Slot',
  'Additional Information',
  'Status',
  'Created Date',
];

const CUSTOMER_HEADERS = ['Name', 'Contact Number'];

const DEFAULT_CUSTOMER_COL_MAP: Record<string, number> = {
  name: 0,
  phone: 1,
};

export const DEFAULT_BIRTHDAY_ENQUIRY_MESSAGE =
  "Thanks for the details. We can accommodate 30+ kids inside the play area and their parents in the party hall area. Party venue for 2.5-3 hours, basic decoration of 1 balloon stand, accessories including cake stand etc, cleaning, entry for 15 kids will be charged at 9,999 Rs as an initial offer price. It will be an additional 299 Rs per kid's entry. We encourage you to arrange snacks based on your taste and preferences. We can also get it arranged from a place you prefer and you can pay them directly. We can discuss if you need specific themed decor or anything additional, we will cater for you.";

export function buildBirthdayEnquiryMessage(enquiry?: Partial<BirthdayEnquiry>): string {
  const greeting = enquiry?.name?.trim()
    ? `Hi ${enquiry.name.trim()}, thank you for reaching out to ${BRAND_COMMUNICATION_NAME}!`
    : `Hello from ${BRAND_COMMUNICATION_NAME}!`;

  const detailParts: string[] = [];
  if (enquiry?.birthdayDate) {
    detailParts.push(`Date: ${formatDisplayDate(enquiry.birthdayDate)}`);
  }
  if (enquiry?.preferredTimeSlot?.trim()) {
    detailParts.push(`Slot: ${enquiry.preferredTimeSlot.trim()}`);
  }
  if (typeof enquiry?.kidsCount === 'number' || typeof enquiry?.adultsCount === 'number') {
    detailParts.push(
      `Guests: ${enquiry?.kidsCount ?? 0} kids, ${enquiry?.adultsCount ?? 0} adults`
    );
  }
  if (enquiry?.decoration) {
    detailParts.push(`Decoration: ${enquiry.decoration}`);
  }

  const lines = [greeting, '', DEFAULT_BIRTHDAY_ENQUIRY_MESSAGE];
  if (detailParts.length > 0) {
    lines.push('', `Your enquiry summary (${enquiry?.id || 'Birthday'}):`, detailParts.join(' · '));
  }
  lines.push('', `— ${BRAND_COMMUNICATION_NAME}`);
  return lines.join('\n');
}

export function generateBirthdayId(enquiries: BirthdayEnquiry[]): string {
  const existingNums = enquiries
    .map((e) => {
      const num = parseInt(e.id.replace(/[^0-9]/g, ''), 10);
      return Number.isNaN(num) ? 0 : num;
    })
    .filter((n) => n > 0);
  const next = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 101;
  return `BD-${next}`;
}

const NULL_TOKENS = new Set([
  'null',
  'undefined',
  'none',
  'na',
  'n/a',
  '-',
  '—',
  'nan',
  '#error!',
  '#value!',
  '#name?',
  '#ref!',
  '#n/a',
]);

export class SheetsAuthError extends Error {
  constructor(message = 'Your Google session has expired. Please sign in again.') {
    super(message);
    this.name = 'SheetsAuthError';
  }
}

function cleanCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  if (!str || NULL_TOKENS.has(str.toLowerCase())) return '';
  return str;
}

export function extractSpreadsheetId(raw: string): string {
  const cleaned = raw.trim().replace(/^["'`]+|["'`]+$/g, '').trim();
  if (!cleaned) return '';
  const sheetMatch = cleaned.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (sheetMatch?.[1]) return sheetMatch[1];
  const fileMatch = cleaned.match(/\/file\/d\/([a-zA-Z0-9-_]+)/);
  if (fileMatch?.[1]) return fileMatch[1];
  const queryMatch = cleaned.match(/[?&]id=([a-zA-Z0-9-_]+)/);
  if (queryMatch?.[1]) return queryMatch[1];
  if (/^[a-zA-Z0-9-_]{15,}$/.test(cleaned)) return cleaned;
  return '';
}

/**
 * Uploaded Excel (.xlsx/.xls) and Drive-hosted non-native files typically have
 * 33-character Drive IDs, whereas native Google Sheets usually have 44-character IDs.
 */
export function isLikelyExcelDriveId(spreadsheetId: string): boolean {
  const clean = extractSpreadsheetId(spreadsheetId);
  return clean.length > 0 && clean.length <= 35;
}

/**
 * Always normalizes to +91 (91 + 10 digits) for wa.me URLs.
 * Returns '' if no valid digits exist (never returns 'null').
 */
export function normalizePhoneForWhatsApp(phone: unknown): string {
  const local = extractIndianLocalDigits(phone);
  if (!local) return '';
  return `91${local}`;
}

function isGenericPlanLabel(raw: string): boolean {
  const lower = raw.trim().toLowerCase();
  if (!lower) return true;
  if (/^plan\s*[1-4]$/.test(lower)) return true;
  if (/^(\d+\s*(month|months|mo|day|days|yr|yrs|year|years)|monthly|quarterly|half[- ]?yearly|yearly|annual)$/.test(lower)) {
    return true;
  }
  return false;
}

export function resolveDisplayPlanName(
  rawPlanName: string | undefined,
  planSlot?: PlanSlot,
  plans: PlanConfig[] = DEFAULT_PLANS
): string {
  const catalog = plans.length > 0 ? plans : DEFAULT_PLANS;
  const trimmed = (rawPlanName ?? '').trim();

  if (trimmed && !isGenericPlanLabel(trimmed)) {
    return trimmed;
  }

  if (trimmed) {
    const lower = trimmed.toLowerCase();
    const slotMatch = lower.match(/^plan\s*([1-4])$/);
    if (slotMatch) {
      const targetSlot = `Plan ${slotMatch[1]}` as PlanSlot;
      const found = catalog.find((p) => p.slot === targetSlot) ?? DEFAULT_PLANS.find((p) => p.slot === targetSlot);
      if (found) return found.name;
    }

    const inferredSlot = inferPlanSlotFromName(trimmed);
    const byInferred =
      catalog.find((p) => p.slot === inferredSlot) ??
      DEFAULT_PLANS.find((p) => p.slot === inferredSlot);
    if (byInferred) return byInferred.name;
  }

  if (planSlot) {
    const found = catalog.find((p) => p.slot === planSlot) ?? DEFAULT_PLANS.find((p) => p.slot === planSlot);
    if (found) return found.name;
  }

  return catalog[0]?.name ?? 'Lite';
}

export function buildBalanceSummary(member: ActiveMember): string {
  const hoursLeft = getSessionsLeft(member);
  const daysLeft = daysRemaining(member.expiryDate);
  const formattedExpiry = formatDisplayDate(member.expiryDate);

  if (member.trackingMode === 'Sessions') {
    return `${hoursLeft} hr${hoursLeft === 1 ? '' : 's'} of ${member.sessionsTotal} hrs remaining`;
  }
  if (member.trackingMode === 'Duration') {
    if (daysLeft === null) return `Active until ${formattedExpiry}`;
    if (daysLeft < 0) return `Ended on ${formattedExpiry}`;
    return `Active for ${daysLeft} more day${daysLeft === 1 ? '' : 's'} (until ${formattedExpiry})`;
  }
  const dayText =
    daysLeft === null
      ? ''
      : daysLeft < 0
      ? ` (ended ${formattedExpiry})`
      : ` · active until ${formattedExpiry} (${daysLeft} day${daysLeft === 1 ? '' : 's'} left)`;
  return `${hoursLeft} hr${hoursLeft === 1 ? '' : 's'} of ${member.sessionsTotal} hrs remaining${dayText}`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeCommunicationText(
  text: string,
  displayPlan: string,
  plans: PlanConfig[] = DEFAULT_PLANS
): string {
  const catalog = plans.length > 0 ? plans : DEFAULT_PLANS;
  let result = text;

  // Map any leftover "Plan 1"-"Plan 4" references to the real membership name
  result = result.replace(/\bplan\s*([1-4])\b/gi, (_, digit: string) => {
    const slot = `Plan ${digit}` as PlanSlot;
    const matched = catalog.find((p) => p.slot === slot) ?? DEFAULT_PLANS.find((p) => p.slot === slot);
    return matched?.name ?? displayPlan;
  });

  // Replace "<membershipName> plan" or "your plan" with membership wording
  if (displayPlan) {
    const escaped = escapeRegExp(displayPlan);
    result = result.replace(
      new RegExp(`\\b${escaped}\\s+plan\\b`, 'gi'),
      /\bmembership$/i.test(displayPlan) ? displayPlan : `${displayPlan} membership`
    );
    result = result.replace(/\bmembership\s+membership\b/gi, 'membership');
  }

  for (const plan of catalog) {
    const escaped = escapeRegExp(plan.name);
    result = result.replace(
      new RegExp(`\\b${escaped}\\s+plan\\b`, 'gi'),
      /\bmembership$/i.test(plan.name) ? plan.name : `${plan.name} membership`
    );
  }

  result = result
    .replace(/\bplan update\b/gi, 'membership update')
    .replace(/\brenew your plan\b/gi, 'renew your membership')
    .replace(/\byour plan\b/gi, displayPlan ? `your ${displayPlan} membership` : 'your membership')
    .replace(/\b(\d+)[- ]month\s+/gi, '');

  // Ensure full venue & location name in communication
  if (/slide\s*&\s*glide/i.test(result)) {
    result = result.replace(
      /slide\s*&\s*glide(?:\s*[-–—]\s*kids play\s*&\s*party area(?:,\s*nagarbhavi)?)?/gi,
      BRAND_COMMUNICATION_NAME
    );
  }

  return result;
}

export function buildWhatsAppMessage(
  member: ActiveMember,
  template: string,
  planNote?: string,
  plans: PlanConfig[] = DEFAULT_PLANS
): string {
  const hoursLeft = getSessionsLeft(member);
  const daysLeft = daysRemaining(member.expiryDate);
  const daysLeftText = daysLeft === null ? 'N/A' : String(Math.max(0, daysLeft));
  const balanceSummary = buildBalanceSummary(member);
  const displayPlan = resolveDisplayPlanName(member.planName, member.planSlot, plans);

  let resolved = (template || DEFAULT_WHATSAPP_TEMPLATE)
    .replaceAll('{id}', member.id)
    .replaceAll('{name}', member.name)
    .replaceAll('{plan}', displayPlan)
    .replaceAll('{hours_left}', String(hoursLeft))
    .replaceAll('{total_hours}', String(member.sessionsTotal))
    .replaceAll('{sessions_left}', String(hoursLeft))
    .replaceAll('{total_sessions}', String(member.sessionsTotal))
    .replaceAll('{expiry_date}', formatDisplayDate(member.expiryDate))
    .replaceAll('{days_left}', daysLeftText)
    .replaceAll('{balance_summary}', balanceSummary);

  resolved = normalizeCommunicationText(resolved, displayPlan, plans);

  if (!resolved.includes(BRAND_COMMUNICATION_NAME)) {
    resolved = `${resolved}\n\n— ${BRAND_COMMUNICATION_NAME}`;
  }

  const normalizedNote = planNote?.trim()
    ? normalizeCommunicationText(planNote.trim(), displayPlan, plans)
    : '';
  if (normalizedNote && !resolved.includes(normalizedNote)) {
    return `${resolved}\n\n${normalizedNote}`;
  }
  return resolved;
}

export function buildExpiredFollowUpMessage(
  member: Pick<ExpiredMember, 'id' | 'name' | 'lastPlanName' | 'expiredOn'> & {
    expiryDate?: string;
  },
  expiryTemplate: string,
  plans: PlanConfig[] = DEFAULT_PLANS
): string {
  const endDate = member.expiryDate || member.expiredOn;
  const displayPlan = resolveDisplayPlanName(member.lastPlanName, undefined, plans);
  let resolved = (expiryTemplate || DEFAULT_EXPIRY_WHATSAPP_TEMPLATE)
    .replaceAll('{id}', member.id)
    .replaceAll('{name}', member.name)
    .replaceAll('{plan}', displayPlan)
    .replaceAll('{expiry_date}', formatDisplayDate(endDate));

  resolved = normalizeCommunicationText(resolved, displayPlan, plans);

  if (!resolved.includes(BRAND_COMMUNICATION_NAME)) {
    resolved = `${resolved}\n\n— ${BRAND_COMMUNICATION_NAME}`;
  }

  return resolved;
}

export const DIGITAL_CARD_CACHE_KEY = 'sg_active_digital_cards_v1';

function toBase64UrlUTF8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64UrlUTF8(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeDigitalCardSnapshot(card: PublicDigitalCard): string {
  const compact = {
    v: 1,
    i: card.id.slice(0, 40),
    n: card.name.slice(0, 80),
    m: card.membershipName.slice(0, 60),
    t: card.trackingMode,
    u: Math.max(0, Number(card.sessionsUsed) || 0),
    tot: Math.max(0, Number(card.sessionsTotal) || 0),
    s: normalizeDateISO(card.startDate),
    e: normalizeDateISO(card.expiryDate),
    l: normalizeDateISO(card.lastSessionDate),
    b: card.benefitsNote.slice(0, 260),
    p: card.maskedPhone.slice(0, 24),
  };
  return toBase64UrlUTF8(JSON.stringify(compact));
}

export function decodeDigitalCardSnapshot(token: string): PublicDigitalCard | null {
  try {
    const cleanToken = token.trim();
    if (!cleanToken || cleanToken.length > 2000) return null;
    const raw = JSON.parse(fromBase64UrlUTF8(cleanToken)) as Record<string, unknown>;
    if (!raw || typeof raw !== 'object') return null;

    const id = typeof raw.i === 'string' ? raw.i.trim().slice(0, 40) : '';
    const name = typeof raw.n === 'string' ? raw.n.trim().slice(0, 80) : '';
    if (!id && !name) return null;

    const membershipName =
      typeof raw.m === 'string' && raw.m.trim() ? raw.m.trim().slice(0, 60) : 'Lite';
    const modeRaw = typeof raw.t === 'string' ? raw.t : 'Duration';
    const trackingMode: TrackingMode =
      modeRaw === 'Sessions' || modeRaw === 'Duration' || modeRaw === 'Both'
        ? modeRaw
        : 'Duration';
    const sessionsUsed = Math.max(0, Number(raw.u) || 0);
    const sessionsTotal = Math.max(0, Number(raw.tot) || 0);
    const sessionsRemaining = Math.max(0, sessionsTotal - sessionsUsed);
    const startDate = normalizeDateISO(raw.s);
    const expiryDate = normalizeDateISO(raw.e);
    const lastSessionDate = normalizeDateISO(raw.l);
    const daysRemainingValue = daysRemainingIST(expiryDate);
    const benefitsNote =
      typeof raw.b === 'string' && raw.b.trim()
        ? normalizeCommunicationText(raw.b.trim().slice(0, 260), membershipName)
        : trackingMode === 'Duration'
        ? `Unlimited sessions with your ${membershipName} membership until your validity end date.`
        : `${sessionsTotal} sessions included with your ${membershipName} membership.`;
    const maskedPhone = typeof raw.p === 'string' ? raw.p.trim().slice(0, 24) : '';

    return {
      id,
      name,
      membershipName,
      trackingMode,
      sessionsUsed,
      sessionsTotal,
      sessionsRemaining,
      startDate,
      expiryDate,
      daysRemaining: daysRemainingValue,
      lastSessionDate,
      venue: BRAND_COMMUNICATION_NAME,
      benefitsNote,
      maskedPhone,
      cardUrl: buildDigitalCardUrl(id),
    };
  } catch {
    return null;
  }
}

export function buildDigitalCardUrl(memberId: string, origin?: string): string {
  const base =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  const cleanId = memberId.trim();
  const path = cleanId ? `/card?id=${encodeURIComponent(cleanId)}` : '/card';
  return base ? `${base}${path}` : path;
}

export function buildShareableDigitalCardUrl(card: PublicDigitalCard, origin?: string): string {
  const baseUrl = buildDigitalCardUrl(card.id, origin);
  try {
    const encoded = encodeDigitalCardSnapshot(card);
    return `${baseUrl}#card=${encoded}`;
  } catch {
    return baseUrl;
  }
}

export function buildActiveMemberDigitalCard(
  member: ActiveMember,
  plans: PlanConfig[] = DEFAULT_PLANS,
  origin?: string
): PublicDigitalCard {
  const displayPlan = resolveDisplayPlanName(member.planName, member.planSlot, plans);
  const matchedPlan =
    plans.find((p) => p.slot === member.planSlot) ??
    DEFAULT_PLANS.find((p) => p.slot === member.planSlot);
  const rawNote = matchedPlan?.whatsappNote?.trim() ?? '';
  const benefitsNote = rawNote
    ? normalizeCommunicationText(rawNote, displayPlan, plans)
    : member.trackingMode === 'Duration'
    ? `Unlimited sessions with your ${displayPlan} membership until your validity end date.`
    : `${member.sessionsTotal} sessions included with your ${displayPlan} membership.`;

  return {
    id: member.id,
    name: member.name,
    membershipName: displayPlan,
    trackingMode: member.trackingMode,
    sessionsUsed: member.sessionsUsed,
    sessionsTotal: member.sessionsTotal,
    sessionsRemaining: getSessionsLeft(member),
    startDate: member.startDate,
    expiryDate: member.expiryDate,
    daysRemaining: daysRemainingIST(member.expiryDate),
    lastSessionDate: member.lastSessionDate,
    venue: BRAND_COMMUNICATION_NAME,
    benefitsNote,
    maskedPhone: maskIndianPhone(member.phone),
    cardUrl: buildDigitalCardUrl(member.id, origin),
  };
}

export function cacheActiveDigitalCards(
  members: ActiveMember[],
  plans: PlanConfig[] = DEFAULT_PLANS
): void {
  if (typeof window === 'undefined') return;
  try {
    const activeCards = members
      .filter((m) => {
        const d = daysRemainingIST(m.expiryDate);
        if (d !== null && d < 0) return false;
        if (
          (m.trackingMode === 'Sessions' || m.trackingMode === 'Both') &&
          m.sessionsTotal > 0 &&
          getSessionsLeft(m) <= 0
        ) {
          return false;
        }
        return true;
      })
      .map((m) => buildActiveMemberDigitalCard(m, plans));
    window.localStorage.setItem(DIGITAL_CARD_CACHE_KEY, JSON.stringify(activeCards));
  } catch {
    // Ignore storage errors
  }
}

export function lookupCachedDigitalCardById(memberId: string): PublicDigitalCard | null {
  if (typeof window === 'undefined') return null;
  const target = memberId.trim().toLowerCase();
  if (!target) return null;
  try {
    const raw = window.localStorage.getItem(DIGITAL_CARD_CACHE_KEY);
    if (!raw) return null;
    const list = JSON.parse(raw) as PublicDigitalCard[];
    if (!Array.isArray(list)) return null;
    const match = list.find((c) => c?.id?.trim().toLowerCase() === target);
    if (!match) return null;
    const daysLeft = daysRemainingIST(match.expiryDate);
    if (daysLeft !== null && daysLeft < 0) return null;
    if (
      (match.trackingMode === 'Sessions' || match.trackingMode === 'Both') &&
      match.sessionsTotal > 0 &&
      Math.max(0, match.sessionsTotal - match.sessionsUsed) <= 0
    ) {
      return null;
    }
    return {
      ...match,
      daysRemaining: daysLeft,
      sessionsRemaining: Math.max(0, match.sessionsTotal - match.sessionsUsed),
    };
  } catch {
    return null;
  }
}

export function buildDigitalCardShareMessage(
  card: PublicDigitalCard,
  shareUrl?: string
): string {
  const validityText = card.expiryDate
    ? `valid until ${formatDisplayDate(card.expiryDate)}`
    : 'currently active';
  const url = shareUrl ?? buildShareableDigitalCardUrl(card);
  return [
    `Hi ${card.name}, here is your digital membership card for ${BRAND_COMMUNICATION_NAME}!`,
    '',
    `Membership: ${card.membershipName} (${card.id}) · ${validityText}`,
    `Check your live status & remaining benefits here:`,
    url,
    '',
    `— ${BRAND_COMMUNICATION_NAME}`,
  ].join('\n');
}

export function buildFollowUpEmailLink(
  recipientEmail: string,
  expiredList: Array<{
    id: string;
    name: string;
    phone: string;
    lastPlanName: string;
    expiredOn: string;
    reason: string;
  }>,
  expiryTemplate: string,
  plans: PlanConfig[] = DEFAULT_PLANS
): string {
  const subject =
    expiredList.length === 1
      ? `Membership Expired Follow-up: ${expiredList[0].name} (${expiredList[0].id})`
      : `Membership Expired Follow-up: ${expiredList.length} Members`;

  const blocks = expiredList.map((m, idx) => {
    const formattedPhone = formatPhoneWithPlus91(m.phone) || 'Missing +91 phone';
    const waDigits = normalizePhoneForWhatsApp(m.phone);
    const displayPlan = resolveDisplayPlanName(m.lastPlanName, undefined, plans);
    const waMsg = buildExpiredFollowUpMessage(m, expiryTemplate, plans);
    const waLink = waDigits
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(waMsg)}`
      : '';

    return [
      `${idx + 1}. ${m.name} (ID: ${m.id})`,
      `   Phone: ${formattedPhone}`,
      `   Membership: ${displayPlan} | Expired: ${formatDisplayDate(m.expiredOn)} | Reason: ${m.reason}`,
      `   WhatsApp Follow-up Message:`,
      `   "${waMsg}"`,
      waLink ? `   Quick WhatsApp Link: ${waLink}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  });

  const body = [
    'Hello,',
    '',
    'The following membership(s) have moved to the Expired Members sheet and are ready for follow-up:',
    '',
    ...blocks,
    '',
    `Sent from ${BRAND_COMMUNICATION_NAME}`,
  ].join('\n');

  return `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}

export function generateMemberId(active: ActiveMember[], expired: ExpiredMember[]): string {
  const existingNums = [...active, ...expired]
    .map((m) => {
      const num = parseInt(m.id.replace(/[^0-9]/g, ''), 10);
      return Number.isNaN(num) ? 0 : num;
    })
    .filter((n) => n > 0);
  const next = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 101;
  return `SG-${next}`;
}

function quoteSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

async function sheetsFetch<T>(
  url: string,
  token: string,
  init?: RequestInit,
  context?: { spreadsheetId?: string; step?: string }
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (init?.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    ...init,
    headers,
  });

  if (res.status === 401) {
    throw new SheetsAuthError();
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    let msg = `Google Sheets API error (${res.status})`;
    try {
      const parsed = JSON.parse(body) as { error?: { message?: string } };
      if (parsed?.error?.message) msg = parsed.error.message;
    } catch {
      // ignore non-json
    }
    if (res.status === 400 && msg.toLowerCase().includes('not supported for this document')) {
      throw new Error(
        'This Google Drive file is not a native Google Sheet (for example, an uploaded Excel .xlsx file). Open it in Google Drive, choose "File → Save as Google Sheets", and paste the new Google Sheet link.'
      );
    }
    if (res.status === 400 && msg.toLowerCase().includes('invalid argument')) {
      const targetId = context?.spreadsheetId ?? '';
      const stepLabel = context?.step ? ` while ${context.step}` : '';
      if (targetId && isLikelyExcelDriveId(targetId)) {
        throw new Error(
          `Google Sheets rejected file ID "${targetId}" (${targetId.length} chars)${stepLabel}: ${msg}. This looks like an uploaded Excel (.xlsx) Drive file rather than a native Google Sheet (which has a ~44-character ID). Open it in Google Drive, choose "File → Save as Google Sheets", paste the new link below, and update VITE_DEFAULT_SPREADSHEET_ID in Vercel.`
        );
      }
      throw new Error(
        `Google Sheets rejected the request as invalid${stepLabel} (${msg}). Verify that VITE_DEFAULT_SPREADSHEET_ID is only the native Google Sheet ID (not a full URL or .xlsx file), and try clicking "Switch" to reconnect.`
      );
    }
    if (res.status === 403) {
      throw new Error(
        'Your signed-in Google account does not have permission to open this spreadsheet. Sign in with tejas09.ravi@gmail.com, or share the sheet as Editor with your current Google account.'
      );
    }
    if (res.status === 404) {
      throw new Error('Google Sheet not found. Verify the link or ID and try again.');
    }
    throw new Error(msg);
  }

  return res.json() as Promise<T>;
}

function encodeDurationSpec(value: number, unit: DurationUnit): string {
  return `${value} ${unit}`;
}

function parseDurationSpec(
  raw: string | undefined,
  fallback: PlanConfig
): { durationValue: number; durationUnit: DurationUnit } {
  if (!raw) {
    return { durationValue: fallback.durationValue, durationUnit: fallback.durationUnit };
  }
  const trimmed = raw.trim().toLowerCase();
  const match = trimmed.match(/^(\d+)\s*(month|months|mo|day|days|d)?$/);
  if (match) {
    const val = Math.max(0, Number(match[1]) || 0);
    const unitToken = match[2] ?? 'days';
    const unit: DurationUnit = unitToken.startsWith('mo') ? 'months' : 'days';
    return { durationValue: val, durationUnit: unit };
  }
  const numOnly = Number(trimmed);
  if (!Number.isNaN(numOnly)) {
    return { durationValue: Math.max(0, numOnly), durationUnit: 'days' };
  }
  return { durationValue: fallback.durationValue, durationUnit: fallback.durationUnit };
}

function plansToRows(
  plans: PlanConfig[],
  whatsappTemplate: string,
  expiryTemplate: string,
  followupEmail: string
): (string | number)[][] {
  const rows: (string | number)[][] = plans.map((plan) => [
    plan.slot,
    plan.name,
    plan.trackingMode,
    plan.defaultSessions,
    encodeDurationSpec(plan.durationValue, plan.durationUnit),
    plan.whatsappNote,
  ]);
  rows.push(['TEMPLATE', whatsappTemplate, '', '', '', '']);
  rows.push(['EXPIRY_TEMPLATE', expiryTemplate, '', '', '', '']);
  rows.push(['FOLLOWUP_EMAIL', followupEmail, '', '', '', '']);
  return rows;
}

function findMatchingTab(titles: string[], keyword: string, exactPreferred: string): string {
  const exact = titles.find((t) => t.toLowerCase() === exactPreferred.toLowerCase());
  if (exact) return exact;
  const partial = titles.find((t) => t.toLowerCase().includes(keyword.toLowerCase()));
  return partial ?? '';
}

function inferPlanSlotFromName(planName: string): PlanSlot {
  const lower = planName.toLowerCase();
  if (
    lower.includes('standard') ||
    lower.includes('plan 2') ||
    lower.includes('3 month') ||
    lower.includes('3-month') ||
    lower.includes('quarterly')
  ) {
    return 'Plan 2';
  }
  if (
    lower.includes('plus') ||
    lower.includes('plan 3') ||
    lower.includes('6 month') ||
    lower.includes('6-month') ||
    lower.includes('half')
  ) {
    return 'Plan 3';
  }
  if (
    lower.includes('premier') ||
    lower.includes('plan 4') ||
    lower.includes('365') ||
    lower.includes('12 month') ||
    lower.includes('year') ||
    lower.includes('annual')
  ) {
    return 'Plan 4';
  }
  return 'Plan 1';
}

function inferTrackingMode(slot: PlanSlot, rawMode: string): TrackingMode {
  if (rawMode === 'Sessions' || rawMode === 'Duration' || rawMode === 'Both') {
    return rawMode;
  }
  const matched = DEFAULT_PLANS.find((p) => p.slot === slot);
  return matched?.trackingMode ?? 'Duration';
}

const DEFAULT_ACTIVE_COL_MAP: Record<string, number> = {
  id: 0,
  name: 1,
  phone: 2,
  planSlot: 3,
  planName: 4,
  trackingMode: 5,
  sessionsUsed: 6,
  sessionsTotal: 7,
  startDate: 8,
  expiryDate: 9,
  lastSessionDate: 10,
  notes: 11,
};

const DEFAULT_EXPIRED_COL_MAP: Record<string, number> = {
  id: 0,
  name: 1,
  phone: 2,
  lastPlanName: 3,
  sessionsCompleted: 4,
  startDate: 5,
  expiredOn: 6,
  reason: 7,
  notes: 8,
};

function columnLetter(index: number): string {
  let n = index + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters || 'A';
}

function looksLikeHeaderRow(row: unknown[] | undefined): boolean {
  if (!row || row.length === 0) return false;
  const joined = row.map((c) => cleanCell(c).toLowerCase()).join(' ');
  return (
    joined.includes('name') ||
    joined.includes('phone') ||
    joined.includes('whatsapp') ||
    joined.includes('mobile') ||
    /\bmob\b/.test(joined) ||
    /\bph\b/.test(joined) ||
    joined.includes('plan') ||
    joined.includes('member id') ||
    joined.includes('expiry') ||
    joined.includes('expired')
  );
}

function findHeaderRowIndex(rows: unknown[][]): number {
  const limit = Math.min(5, rows.length);
  for (let i = 0; i < limit; i++) {
    if (looksLikeHeaderRow(rows[i])) return i;
  }
  return -1;
}

function findPhoneColumnIndex(headers: string[]): number | undefined {
  const findCol = (matcher: (h: string) => boolean): number | undefined => {
    const idx = headers.findIndex(matcher);
    return idx >= 0 ? idx : undefined;
  };

  return (
    findCol(
      (h) =>
        !h.includes('note') &&
        (h.includes('whatsapp') || h === 'wa' || h.includes('wa no') || h.includes('wa num') || h.includes('w/a'))
    ) ??
    findCol((h) => !h.includes('note') && (h.includes('phone') || h.includes('mobile'))) ??
    findCol(
      (h) =>
        !h.includes('note') &&
        (/\bmob\b/.test(h) ||
          /\bph\b/.test(h) ||
          h.startsWith('ph.') ||
          h.startsWith('ph ') ||
          /\btel\b/.test(h) ||
          h.includes('telephone') ||
          h.includes('cell'))
    ) ??
    findCol(
      (h) =>
        !h.includes('note') &&
        !h.includes('person') &&
        !h.includes('name') &&
        !h.includes('id') &&
        h.includes('contact')
    ) ??
    findCol(
      (h) =>
        !h.includes('note') &&
        !h.includes('id') &&
        !h.includes('member') &&
        !h.includes('session') &&
        !h.includes('hour') &&
        !h.includes('slot') &&
        !h.includes('row') &&
        !h.includes('serial') &&
        !h.includes('s.no') &&
        (h === 'number' || h.endsWith(' number') || h.endsWith(' no') || h.endsWith(' no.'))
    )
  );
}

function inferPhoneColumnFromSampleRows(
  rows: unknown[][],
  usedIndices: Set<number>,
  maxCols: number
): number | undefined {
  const sample = rows.slice(0, 15);
  for (let col = 0; col < maxCols; col++) {
    if (usedIndices.has(col)) continue;
    let phoneLikeCount = 0;
    for (const row of sample) {
      const val = cleanCell(row?.[col]);
      if (!val) continue;
      const digits = val.replace(/[^0-9]/g, '');
      if (digits.length >= 10 && digits.length <= 14 && !val.includes('-20')) {
        phoneLikeCount += 1;
      }
    }
    if (phoneLikeCount > 0) return col;
  }
  return undefined;
}

function resolveActiveColumnMap(
  headerRow: unknown[] | undefined,
  sampleDataRows: unknown[][] = []
): {
  colMap: Record<string, number>;
  colCount: number;
  hasHeaderRow: boolean;
} {
  if (!looksLikeHeaderRow(headerRow)) {
    return {
      colMap: { ...DEFAULT_ACTIVE_COL_MAP },
      colCount: 12,
      hasHeaderRow: Boolean(headerRow && headerRow.length === 0),
    };
  }

  const headers = (headerRow ?? []).map((h) => cleanCell(h).toLowerCase());
  const findCol = (matcher: (h: string) => boolean): number | undefined => {
    const idx = headers.findIndex(matcher);
    return idx >= 0 ? idx : undefined;
  };

  const detected: Partial<Record<string, number>> = {
    id: findCol((h) => h === 'id' || h.includes('member id') || h.includes('membership id')),
    name: findCol((h) => h === 'name' || h.includes('full name') || h.includes('member name')),
    phone: findPhoneColumnIndex(headers),
    planSlot: findCol((h) => h.includes('slot')),
    planName: findCol(
      (h) =>
        h === 'plan' ||
        h.includes('plan name') ||
        h.includes('membership plan') ||
        (h.includes('plan') && !h.includes('slot'))
    ),
    trackingMode: findCol((h) => h.includes('tracking') || h === 'mode'),
    sessionsUsed: findCol(
      (h) => h.includes('sessions used') || h.includes('hours used') || h === 'used'
    ),
    sessionsTotal: findCol(
      (h) =>
        h.includes('sessions total') ||
        h.includes('total sessions') ||
        h.includes('total hours') ||
        h === 'total'
    ),
    startDate: findCol((h) => h.includes('start')),
    expiryDate: findCol((h) => h.includes('expir') || h.includes('end date')),
    lastSessionDate: findCol((h) => h.includes('last session') || h.includes('last visit')),
    notes: findCol((h) => h.includes('note') || h.includes('remark')),
  };

  const usedIndices = new Set(
    Object.values(detected).filter((v): v is number => typeof v === 'number')
  );

  if (typeof detected.phone !== 'number' && sampleDataRows.length > 0) {
    const inferred = inferPhoneColumnFromSampleRows(sampleDataRows, usedIndices, headers.length);
    if (typeof inferred === 'number') {
      detected.phone = inferred;
      usedIndices.add(inferred);
    }
  }

  const colMap: Record<string, number> = {};
  const keys = Object.keys(DEFAULT_ACTIVE_COL_MAP);
  let nextFallback = headers.length;

  for (const key of keys) {
    const found = detected[key];
    if (typeof found === 'number') {
      colMap[key] = found;
    } else {
      const defIdx = DEFAULT_ACTIVE_COL_MAP[key];
      if (!usedIndices.has(defIdx)) {
        colMap[key] = defIdx;
        usedIndices.add(defIdx);
      } else {
        colMap[key] = nextFallback++;
      }
    }
  }

  const maxIdx = Math.max(headers.length - 1, ...Object.values(colMap), 11);
  return { colMap, colCount: maxIdx + 1, hasHeaderRow: true };
}

function resolveExpiredColumnMap(
  headerRow: unknown[] | undefined,
  sampleDataRows: unknown[][] = []
): {
  colMap: Record<string, number>;
  colCount: number;
  hasHeaderRow: boolean;
} {
  if (!looksLikeHeaderRow(headerRow)) {
    return {
      colMap: { ...DEFAULT_EXPIRED_COL_MAP },
      colCount: 9,
      hasHeaderRow: Boolean(headerRow && headerRow.length === 0),
    };
  }

  const headers = (headerRow ?? []).map((h) => cleanCell(h).toLowerCase());
  const findCol = (matcher: (h: string) => boolean): number | undefined => {
    const idx = headers.findIndex(matcher);
    return idx >= 0 ? idx : undefined;
  };

  const detected: Partial<Record<string, number>> = {
    id: findCol((h) => h === 'id' || h.includes('member id') || h.includes('membership id')),
    name: findCol((h) => h === 'name' || h.includes('full name') || h.includes('member name')),
    phone: findPhoneColumnIndex(headers),
    lastPlanName: findCol((h) => h.includes('plan')),
    sessionsCompleted: findCol(
      (h) => h.includes('completed') || h.includes('sessions') || h.includes('hours')
    ),
    startDate: findCol((h) => h.includes('start')),
    expiredOn: findCol((h) => h.includes('expired') || h.includes('end date')),
    reason: findCol((h) => h.includes('reason')),
    notes: findCol((h) => h.includes('note') || h.includes('remark')),
  };

  const usedIndices = new Set(
    Object.values(detected).filter((v): v is number => typeof v === 'number')
  );

  if (typeof detected.phone !== 'number' && sampleDataRows.length > 0) {
    const inferred = inferPhoneColumnFromSampleRows(sampleDataRows, usedIndices, headers.length);
    if (typeof inferred === 'number') {
      detected.phone = inferred;
      usedIndices.add(inferred);
    }
  }

  const colMap: Record<string, number> = {};
  const keys = Object.keys(DEFAULT_EXPIRED_COL_MAP);
  let nextFallback = headers.length;

  for (const key of keys) {
    const found = detected[key];
    if (typeof found === 'number') {
      colMap[key] = found;
    } else {
      const defIdx = DEFAULT_EXPIRED_COL_MAP[key];
      if (!usedIndices.has(defIdx)) {
        colMap[key] = defIdx;
        usedIndices.add(defIdx);
      } else {
        colMap[key] = nextFallback++;
      }
    }
  }

  const maxIdx = Math.max(headers.length - 1, ...Object.values(colMap), 8);
  return { colMap, colCount: maxIdx + 1, hasHeaderRow: true };
}

const DEFAULT_BIRTHDAY_COL_MAP: Record<string, number> = {
  id: 0,
  name: 1,
  phone: 2,
  kidsCount: 3,
  adultsCount: 4,
  decoration: 5,
  birthdayDate: 6,
  preferredTimeSlot: 7,
  additionalInfo: 8,
  status: 9,
  createdAt: 10,
};

function normalizeDecorationOption(raw: string): DecorationOption {
  const lower = raw.trim().toLowerCase();
  if (lower.includes('3') && lower.includes('arch')) return '3 Arch';
  if (lower.includes('custom')) return 'Custom';
  return 'Basic Arch';
}

function normalizeBirthdayStatus(raw: string): BirthdayStatus {
  const lower = raw.trim().toLowerCase();
  if (lower.includes('completed') || lower.includes('booked') || lower.includes('confirm')) {
    return 'Completed Booking';
  }
  return 'Enquiry';
}

function resolveBirthdayColumnMap(
  headerRow: unknown[] | undefined,
  sampleDataRows: unknown[][] = []
): {
  colMap: Record<string, number>;
  colCount: number;
  hasHeaderRow: boolean;
} {
  if (!looksLikeHeaderRow(headerRow)) {
    return {
      colMap: { ...DEFAULT_BIRTHDAY_COL_MAP },
      colCount: 11,
      hasHeaderRow: Boolean(headerRow && headerRow.length === 0),
    };
  }

  const headers = (headerRow ?? []).map((h) => cleanCell(h).toLowerCase());
  const findCol = (matcher: (h: string) => boolean): number | undefined => {
    const idx = headers.findIndex(matcher);
    return idx >= 0 ? idx : undefined;
  };

  const detected: Partial<Record<string, number>> = {
    id: findCol((h) => h === 'id' || h.includes('enquiry id') || h.includes('booking id')),
    name: findCol((h) => h === 'name' || h.includes('full name') || h.includes('contact')),
    phone: findPhoneColumnIndex(headers),
    kidsCount: findCol((h) => h.includes('kid') || h.includes('child')),
    adultsCount: findCol((h) => h.includes('adult') || h.includes('parent')),
    decoration: findCol((h) => h.includes('decor') || h.includes('arch')),
    birthdayDate: findCol((h) => h.includes('birthday') || h.includes('party date') || h === 'date'),
    preferredTimeSlot: findCol((h) => h.includes('time') || h.includes('slot')),
    additionalInfo: findCol((h) => h.includes('additional') || h.includes('info') || h.includes('note')),
    status: findCol((h) => h.includes('status') || h.includes('stage')),
    createdAt: findCol((h) => h.includes('created') || h.includes('added')),
  };

  const usedIndices = new Set(
    Object.values(detected).filter((v): v is number => typeof v === 'number')
  );

  if (typeof detected.phone !== 'number' && sampleDataRows.length > 0) {
    const inferred = inferPhoneColumnFromSampleRows(sampleDataRows, usedIndices, headers.length);
    if (typeof inferred === 'number') {
      detected.phone = inferred;
      usedIndices.add(inferred);
    }
  }

  const colMap: Record<string, number> = {};
  const keys = Object.keys(DEFAULT_BIRTHDAY_COL_MAP);
  let nextFallback = headers.length;

  for (const key of keys) {
    const found = detected[key];
    if (typeof found === 'number') {
      colMap[key] = found;
    } else {
      const defIdx = DEFAULT_BIRTHDAY_COL_MAP[key];
      if (!usedIndices.has(defIdx)) {
        colMap[key] = defIdx;
        usedIndices.add(defIdx);
      } else {
        colMap[key] = nextFallback++;
      }
    }
  }

  const maxIdx = Math.max(headers.length - 1, ...Object.values(colMap), 10);
  return { colMap, colCount: maxIdx + 1, hasHeaderRow: true };
}

export async function loadWorkbookData(
  token: string,
  spreadsheetId: string
): Promise<LedgerPayload> {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  if (!cleanId) {
    throw new Error('Invalid Google Sheet ID. Please paste a valid Google Sheet link or ID.');
  }
  const safeId = encodeURIComponent(cleanId);
  type SpreadsheetMetaResponse = {
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  };

  let spreadsheet: SpreadsheetMetaResponse;
  try {
    spreadsheet = await sheetsFetch<SpreadsheetMetaResponse>(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`,
      token,
      undefined,
      { spreadsheetId: cleanId, step: 'loading spreadsheet info' }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('invalid argument') && !msg.includes('excel')) {
      // Retry without field mask in case Sheets rejected the fields parameter
      spreadsheet = await sheetsFetch<SpreadsheetMetaResponse>(
        `https://sheets.googleapis.com/v4/spreadsheets/${safeId}`,
        token,
        undefined,
        { spreadsheetId: cleanId, step: 'loading spreadsheet info' }
      );
    } else {
      throw err;
    }
  }

  const existingTitles = (spreadsheet.sheets ?? []).map((s) => s.properties.title);
  const sheetIds: Record<string, number> = {};
  for (const s of spreadsheet.sheets ?? []) {
    sheetIds[s.properties.title] = s.properties.sheetId;
  }

  const activeTitle = findMatchingTab(existingTitles, 'active', 'Active Members');
  const expiredTitle = findMatchingTab(existingTitles, 'expired', 'Expired Members');
  const plansTitle = findMatchingTab(existingTitles, 'plan', 'Plans');
  const logTitle = findMatchingTab(existingTitles, 'log', 'Session Log');
  const birthdayTitle = findMatchingTab(existingTitles, 'birthday', 'Birthday Enquiries');
  const customerTitle = findMatchingTab(existingTitles, 'customer', 'Customer Information');

  const missingTabs: string[] = [];
  if (!activeTitle) missingTabs.push('Active Members');
  if (!expiredTitle) missingTabs.push('Expired Members');
  if (!plansTitle) missingTabs.push('Plans');
  if (!logTitle) missingTabs.push('Session Log');
  if (!birthdayTitle) missingTabs.push('Birthday Enquiries');
  if (!customerTitle) missingTabs.push('Customer Information');

  const tabsToFetch: Array<{
    key: 'active' | 'expired' | 'plans' | 'log' | 'birthday' | 'customer';
    range: string;
  }> = [];
  if (activeTitle) tabsToFetch.push({ key: 'active', range: quoteSheetTitle(activeTitle) });
  if (expiredTitle) tabsToFetch.push({ key: 'expired', range: quoteSheetTitle(expiredTitle) });
  if (plansTitle) tabsToFetch.push({ key: 'plans', range: `${quoteSheetTitle(plansTitle)}!A2:F` });
  if (logTitle) tabsToFetch.push({ key: 'log', range: `${quoteSheetTitle(logTitle)}!A2:F` });
  if (birthdayTitle) tabsToFetch.push({ key: 'birthday', range: quoteSheetTitle(birthdayTitle) });
  if (customerTitle) tabsToFetch.push({ key: 'customer', range: quoteSheetTitle(customerTitle) });

  const valuesByKey: Record<
    'active' | 'expired' | 'plans' | 'log' | 'birthday' | 'customer',
    unknown[][]
  > = {
    active: [],
    expired: [],
    plans: [],
    log: [],
    birthday: [],
    customer: [],
  };

  if (tabsToFetch.length > 0) {
    const query = tabsToFetch.map((t) => `ranges=${encodeURIComponent(t.range)}`).join('&');
    try {
      const batchData = await sheetsFetch<{
        valueRanges: Array<{ values?: unknown[][] }>;
      }>(
        `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values:batchGet?${query}`,
        token,
        undefined,
        { spreadsheetId: cleanId, step: 'reading sheet tabs' }
      );

      tabsToFetch.forEach((tab, idx) => {
        valuesByKey[tab.key] = batchData.valueRanges[idx]?.values ?? [];
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('invalid argument') && !msg.includes('excel')) {
        // Fallback: fetch each tab independently so a single odd range doesn't block all tabs
        await Promise.all(
          tabsToFetch.map(async (tab) => {
            const safeRange = encodeURIComponent(tab.range);
            const singleData = await sheetsFetch<{ values?: unknown[][] }>(
              `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${safeRange}`,
              token,
              undefined,
              { spreadsheetId: cleanId, step: `reading tab ${tab.range}` }
            );
            valuesByKey[tab.key] = singleData.values ?? [];
          })
        );
      } else {
        throw err;
      }
    }
  }

  let whatsappTemplate = DEFAULT_WHATSAPP_TEMPLATE;
  let expiryTemplate = DEFAULT_EXPIRY_WHATSAPP_TEMPLATE;
  let followupEmail = DEFAULT_FOLLOWUP_EMAIL;

  const planRows = valuesByKey.plans;
  const parsedPlans: PlanConfig[] = DEFAULT_PLANS.map((fallback) => {
    const match = planRows.find((r) => cleanCell(r[0]) === fallback.slot);
    if (!match) return fallback;
    const mode = cleanCell(match[2]) as TrackingMode;
    const parsedDuration = parseDurationSpec(cleanCell(match[4]), fallback);
    const rawName = cleanCell(match[1]);
    return {
      slot: fallback.slot,
      name: isGenericPlanLabel(rawName) ? fallback.name : rawName,
      trackingMode: ['Sessions', 'Duration', 'Both'].includes(mode)
        ? mode
        : fallback.trackingMode,
      defaultSessions: Number(cleanCell(match[3]) || fallback.defaultSessions) || 0,
      durationValue: parsedDuration.durationValue,
      durationUnit: parsedDuration.durationUnit,
      whatsappNote: cleanCell(match[5]),
    };
  });

  const templateRow = planRows.find((r) => cleanCell(r[0]) === 'TEMPLATE');
  if (cleanCell(templateRow?.[1])) whatsappTemplate = cleanCell(templateRow?.[1]);

  const expiryTemplateRow = planRows.find((r) => cleanCell(r[0]) === 'EXPIRY_TEMPLATE');
  if (cleanCell(expiryTemplateRow?.[1])) expiryTemplate = cleanCell(expiryTemplateRow?.[1]);

  const followupEmailRow = planRows.find((r) => cleanCell(r[0]) === 'FOLLOWUP_EMAIL');
  if (cleanCell(followupEmailRow?.[1])) followupEmail = cleanCell(followupEmailRow?.[1]);

  const magicShowSentRow = planRows.find((r) => cleanCell(r[0]) === 'MAGIC_SHOW_SENT');
  const magicShowSentDigits: string[] | null = magicShowSentRow
    ? Array.from(
        new Set(
          cleanCell(magicShowSentRow[1])
            .split(',')
            .map((s) => extractIndianLocalDigits(s))
            .filter((d) => d.length === 10)
        )
      )
    : null;

  const activeHeaderIdx = findHeaderRowIndex(valuesByKey.active);
  const activeHeaderRow = activeHeaderIdx >= 0 ? valuesByKey.active[activeHeaderIdx] : undefined;
  const activeStartIdx = activeHeaderIdx >= 0 ? activeHeaderIdx + 1 : 0;
  const activeLayout = resolveActiveColumnMap(
    activeHeaderRow,
    valuesByKey.active.slice(activeStartIdx)
  );

  const activeMembers: ActiveMember[] = valuesByKey.active
    .slice(activeStartIdx)
    .map((row, sliceIdx) => {
      const c = activeLayout.colMap;
      const id = cleanCell(row[c.id]);
      const name = cleanCell(row[c.name]);
      if (!id && !name) return null;
      const slotRaw = cleanCell(row[c.planSlot]);
      const planNameRaw = cleanCell(row[c.planName]);
      const slot = (['Plan 1', 'Plan 2', 'Plan 3', 'Plan 4'].includes(slotRaw)
        ? slotRaw
        : inferPlanSlotFromName(planNameRaw)) as PlanSlot;
      const trackingMode = inferTrackingMode(slot, cleanCell(row[c.trackingMode]));
      const fallbackPlan = parsedPlans.find((p) => p.slot === slot) ?? DEFAULT_PLANS.find((p) => p.slot === slot);

      return {
        rowNumber: sliceIdx + activeStartIdx + 1,
        id: id || `SG-${sliceIdx + 101}`,
        name,
        phone: formatPhoneWithPlus91(row[c.phone]),
        planSlot: slot,
        planName: resolveDisplayPlanName(planNameRaw, slot, parsedPlans),
        trackingMode,
        sessionsUsed: Number(cleanCell(row[c.sessionsUsed]) || 0) || 0,
        sessionsTotal:
          Number(cleanCell(row[c.sessionsTotal]) || fallbackPlan?.defaultSessions || 0) || 0,
        startDate: normalizeDateISO(row[c.startDate]),
        expiryDate: normalizeDateISO(row[c.expiryDate]),
        lastSessionDate: normalizeDateISO(row[c.lastSessionDate]),
        notes: cleanCell(row[c.notes]),
      } satisfies ActiveMember;
    })
    .filter((item): item is ActiveMember => item !== null);

  const expiredHeaderIdx = findHeaderRowIndex(valuesByKey.expired);
  const expiredHeaderRow = expiredHeaderIdx >= 0 ? valuesByKey.expired[expiredHeaderIdx] : undefined;
  const expiredStartIdx = expiredHeaderIdx >= 0 ? expiredHeaderIdx + 1 : 0;
  const expiredLayout = resolveExpiredColumnMap(
    expiredHeaderRow,
    valuesByKey.expired.slice(expiredStartIdx)
  );

  const expiredMembers: ExpiredMember[] = valuesByKey.expired
    .slice(expiredStartIdx)
    .map((row, sliceIdx) => {
      const c = expiredLayout.colMap;
      const id = cleanCell(row[c.id]);
      const name = cleanCell(row[c.name]);
      if (!id && !name) return null;
      const rawLastPlan = cleanCell(row[c.lastPlanName]);
      return {
        rowNumber: sliceIdx + expiredStartIdx + 1,
        id: id || `SG-${sliceIdx + 101}`,
        name,
        phone: formatPhoneWithPlus91(row[c.phone]),
        lastPlanName: resolveDisplayPlanName(rawLastPlan, inferPlanSlotFromName(rawLastPlan), parsedPlans),
        sessionsCompleted: Number(cleanCell(row[c.sessionsCompleted]) || 0) || 0,
        startDate: normalizeDateISO(row[c.startDate]),
        expiredOn: normalizeDateISO(row[c.expiredOn]),
        reason: cleanCell(row[c.reason]) || 'Expired',
        notes: cleanCell(row[c.notes]),
      } satisfies ExpiredMember;
    })
    .filter((item): item is ExpiredMember => item !== null);

  const recentLogs: SessionLogEntry[] = valuesByKey.log
    .filter((r) => cleanCell(r[0]) || cleanCell(r[2]))
    .slice(-25)
    .reverse()
    .map((r) => {
      const rawLogPlan = cleanCell(r[3]);
      return {
        timestamp: cleanCell(r[0]),
        memberId: cleanCell(r[1]),
        memberName: cleanCell(r[2]),
        planName: rawLogPlan ? resolveDisplayPlanName(rawLogPlan, undefined, parsedPlans) : '',
        change: cleanCell(r[4]),
        staffEmail: cleanCell(r[5]) || 'Staff',
      };
    });

  const birthdayHeaderIdx = findHeaderRowIndex(valuesByKey.birthday);
  const birthdayHeaderRow =
    birthdayHeaderIdx >= 0 ? valuesByKey.birthday[birthdayHeaderIdx] : undefined;
  const birthdayStartIdx = birthdayHeaderIdx >= 0 ? birthdayHeaderIdx + 1 : 0;
  const birthdayLayout = resolveBirthdayColumnMap(
    birthdayHeaderRow,
    valuesByKey.birthday.slice(birthdayStartIdx)
  );

  const birthdayEnquiries: BirthdayEnquiry[] = valuesByKey.birthday
    .slice(birthdayStartIdx)
    .map((row, sliceIdx) => {
      const c = birthdayLayout.colMap;
      const id = cleanCell(row[c.id]);
      const name = cleanCell(row[c.name]);
      if (!id && !name) return null;
      return {
        rowNumber: sliceIdx + birthdayStartIdx + 1,
        id: id || `BD-${sliceIdx + 101}`,
        name,
        phone: formatPhoneWithPlus91(row[c.phone]),
        kidsCount: Math.max(0, Number(cleanCell(row[c.kidsCount]) || 0) || 0),
        adultsCount: Math.max(0, Number(cleanCell(row[c.adultsCount]) || 0) || 0),
        decoration: normalizeDecorationOption(cleanCell(row[c.decoration])),
        birthdayDate: normalizeDateISO(row[c.birthdayDate]),
        preferredTimeSlot: cleanCell(row[c.preferredTimeSlot]),
        additionalInfo: cleanCell(row[c.additionalInfo]),
        status: normalizeBirthdayStatus(cleanCell(row[c.status])),
        createdAt: normalizeDateISO(row[c.createdAt]) || todayISO(),
      } satisfies BirthdayEnquiry;
    })
    .filter((item): item is BirthdayEnquiry => item !== null);

  // Parse and deduplicate Customer Information rows by normalized 10-digit phone number
  const customerRowsRaw = valuesByKey.customer;
  let customerHeaderIdx = -1;
  if (customerRowsRaw.length > 0) {
    const firstCells = customerRowsRaw[0].map((v) => cleanCell(v).toLowerCase());
    if (
      firstCells.some(
        (c) =>
          c.includes('name') ||
          c.includes('phone') ||
          c.includes('contact') ||
          c.includes('mobile') ||
          c.includes('number')
      )
    ) {
      customerHeaderIdx = 0;
    }
  }
  const customerHeaders =
    customerHeaderIdx >= 0
      ? customerRowsRaw[customerHeaderIdx].map((v) =>
          cleanCell(v).toLowerCase().replace(/[^a-z0-9]/g, '')
        )
      : [];
  const customerColMap: Record<string, number> = { ...DEFAULT_CUSTOMER_COL_MAP };
  if (customerHeaders.length > 0) {
    const nameIdx = customerHeaders.findIndex((h) => h.includes('name'));
    const phoneIdx = customerHeaders.findIndex(
      (h) =>
        h.includes('contact') ||
        h.includes('phone') ||
        h.includes('mobile') ||
        h.includes('number') ||
        h.includes('whatsapp') ||
        h.includes('tel')
    );
    if (nameIdx >= 0) customerColMap.name = nameIdx;
    if (phoneIdx >= 0) customerColMap.phone = phoneIdx;
    if (customerColMap.name === customerColMap.phone) {
      customerColMap.name = 0;
      customerColMap.phone = 1;
    }
  }
  const customerStartIdx = customerHeaderIdx >= 0 ? customerHeaderIdx + 1 : 0;
  const seenCustomerPhones = new Set<string>();
  const customerContacts: CustomerContact[] = [];
  customerRowsRaw.slice(customerStartIdx).forEach((row, sliceIdx) => {
    const name = cleanCell(row[customerColMap.name]);
    const rawPhone = row[customerColMap.phone];
    const localDigits = extractIndianLocalDigits(rawPhone);
    if (!name && !localDigits) return;
    if (localDigits.length === 10) {
      if (seenCustomerPhones.has(localDigits)) return;
      seenCustomerPhones.add(localDigits);
    }
    customerContacts.push({
      rowNumber: customerStartIdx + sliceIdx + 1,
      name: name || 'Unknown',
      phone: formatPhoneWithPlus91(rawPhone) || cleanCell(rawPhone),
    });
  });

  return {
    meta: {
      spreadsheetId: spreadsheet.spreadsheetId,
      title: spreadsheet.properties.title,
      spreadsheetUrl: spreadsheet.spreadsheetUrl,
      missingTabs,
      tabs: {
        activeTitle,
        expiredTitle,
        plansTitle,
        logTitle,
        birthdayTitle,
        customerTitle,
        sheetIds,
        activeColMap: activeLayout.colMap,
        activeColumnCount: activeLayout.colCount,
        expiredColMap: expiredLayout.colMap,
        expiredColumnCount: expiredLayout.colCount,
        birthdayColMap: birthdayLayout.colMap,
        birthdayColumnCount: birthdayLayout.colCount,
        customerColMap,
        customerColumnCount: Math.max(2, customerHeaders.length),
      },
    },
    activeMembers,
    expiredMembers,
    birthdayEnquiries,
    customerContacts,
    plans: parsedPlans,
    whatsappTemplate,
    expiryTemplate,
    followupEmail,
    magicShowSentDigits,
    recentLogs,
  };
}

export async function initializeMissingTabs(
  token: string,
  meta: WorkbookMeta
): Promise<void> {
  if (meta.missingTabs.length === 0) return;
  const safeId = encodeURIComponent(meta.spreadsheetId);

  const addRes = await sheetsFetch<{
    replies: Array<{ addSheet?: { properties: { sheetId: number; title: string } } }>;
  }>(`https://sheets.googleapis.com/v4/spreadsheets/${safeId}:batchUpdate`, token, {
    method: 'POST',
    body: JSON.stringify({
      requests: meta.missingTabs.map((title) => ({
        addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } },
      })),
    }),
  });

  const headerPayloads: Array<{ range: string; values: (string | number)[][] }> = [];
  for (const reply of addRes.replies) {
    const title = reply.addSheet?.properties?.title;
    if (!title) continue;
    if (title === 'Active Members') {
      headerPayloads.push({ range: "'Active Members'!A1:L1", values: [ACTIVE_HEADERS] });
    } else if (title === 'Expired Members') {
      headerPayloads.push({ range: "'Expired Members'!A1:I1", values: [EXPIRED_HEADERS] });
    } else if (title === 'Plans') {
      headerPayloads.push({
        range: "'Plans'!A1:F8",
        values: [
          PLANS_HEADERS,
          ...plansToRows(
            DEFAULT_PLANS,
            DEFAULT_WHATSAPP_TEMPLATE,
            DEFAULT_EXPIRY_WHATSAPP_TEMPLATE,
            DEFAULT_FOLLOWUP_EMAIL
          ),
        ],
      });
    } else if (title === 'Session Log') {
      headerPayloads.push({ range: "'Session Log'!A1:F1", values: [LOG_HEADERS] });
    } else if (title === 'Birthday Enquiries') {
      headerPayloads.push({ range: "'Birthday Enquiries'!A1:K1", values: [BIRTHDAY_HEADERS] });
    } else if (title === 'Customer Information') {
      headerPayloads.push({ range: "'Customer Information'!A1:B1", values: [CUSTOMER_HEADERS] });
    }
  }

  if (headerPayloads.length > 0) {
    await sheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values:batchUpdate`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ valueInputOption: 'RAW', data: headerPayloads }),
      }
    );
  }
}

export async function createMembershipWorkbook(
  token: string,
  title: string
): Promise<WorkbookMeta> {
  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', token, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: title.trim() || 'Slide & Glide Membership Ledger' },
      sheets: [
        { properties: { title: 'Active Members', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Expired Members', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Plans', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Session Log', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Birthday Enquiries', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Customer Information', gridProperties: { frozenRowCount: 1 } } },
      ],
    }),
  });

  const safeId = encodeURIComponent(created.spreadsheetId);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: [
          { range: "'Active Members'!A1:L1", values: [ACTIVE_HEADERS] },
          { range: "'Expired Members'!A1:I1", values: [EXPIRED_HEADERS] },
          {
            range: "'Plans'!A1:F8",
            values: [
              PLANS_HEADERS,
              ...plansToRows(
                DEFAULT_PLANS,
                DEFAULT_WHATSAPP_TEMPLATE,
                DEFAULT_EXPIRY_WHATSAPP_TEMPLATE,
                DEFAULT_FOLLOWUP_EMAIL
              ),
            ],
          },
          { range: "'Session Log'!A1:F1", values: [LOG_HEADERS] },
          { range: "'Birthday Enquiries'!A1:K1", values: [BIRTHDAY_HEADERS] },
          { range: "'Customer Information'!A1:B1", values: [CUSTOMER_HEADERS] },
        ],
      }),
    }
  );

  const sheetIds: Record<string, number> = {};
  for (const s of created.sheets) {
    sheetIds[s.properties.title] = s.properties.sheetId;
  }

  return {
    spreadsheetId: created.spreadsheetId,
    title: created.properties.title,
    spreadsheetUrl: created.spreadsheetUrl,
    missingTabs: [],
    tabs: {
      activeTitle: 'Active Members',
      expiredTitle: 'Expired Members',
      plansTitle: 'Plans',
      logTitle: 'Session Log',
      birthdayTitle: 'Birthday Enquiries',
      customerTitle: 'Customer Information',
      sheetIds,
    },
  };
}

function requireTab(tabName: string, label: string): string {
  if (!tabName) {
    throw new Error(
      `The "${label}" tab has not been created in this Google Sheet yet. Click "Initialize Required Tabs" above first.`
    );
  }
  return tabName;
}

function buildActiveRowValues(
  member: Omit<ActiveMember, 'rowNumber'>,
  meta: WorkbookMeta,
  existingRow?: unknown[]
): (string | number)[] {
  const c = meta.tabs.activeColMap ?? DEFAULT_ACTIVE_COL_MAP;
  const colCount = Math.max(meta.tabs.activeColumnCount ?? 12, 12, existingRow?.length ?? 0);
  const row: (string | number)[] = Array.from({ length: colCount }, (_, i) => {
    const val = existingRow?.[i];
    if (typeof val === 'number') return val;
    if (typeof val === 'string') return NULL_TOKENS.has(val.trim().toLowerCase()) ? '' : val;
    return '';
  });
  row[c.id] = member.id;
  row[c.name] = member.name;
  row[c.phone] = formatPhoneWithPlus91(member.phone);
  row[c.planSlot] = member.planSlot;
  row[c.planName] = member.planName;
  row[c.trackingMode] = member.trackingMode;
  row[c.sessionsUsed] = member.sessionsUsed;
  row[c.sessionsTotal] = member.sessionsTotal;
  row[c.startDate] = member.startDate;
  row[c.expiryDate] = member.expiryDate;
  row[c.lastSessionDate] = member.lastSessionDate;
  row[c.notes] = member.notes;
  return row;
}

function buildExpiredRowValues(
  member: Omit<ExpiredMember, 'rowNumber'>,
  meta: WorkbookMeta,
  existingRow?: unknown[]
): (string | number)[] {
  const c = meta.tabs.expiredColMap ?? DEFAULT_EXPIRED_COL_MAP;
  const colCount = Math.max(meta.tabs.expiredColumnCount ?? 9, 9, existingRow?.length ?? 0);
  const row: (string | number)[] = Array.from({ length: colCount }, (_, i) => {
    const val = existingRow?.[i];
    if (typeof val === 'number') return val;
    if (typeof val === 'string') return NULL_TOKENS.has(val.trim().toLowerCase()) ? '' : val;
    return '';
  });
  row[c.id] = member.id;
  row[c.name] = member.name;
  row[c.phone] = formatPhoneWithPlus91(member.phone);
  row[c.lastPlanName] = member.lastPlanName;
  row[c.sessionsCompleted] = member.sessionsCompleted;
  row[c.startDate] = member.startDate;
  row[c.expiredOn] = member.expiredOn;
  row[c.reason] = member.reason;
  row[c.notes] = member.notes;
  return row;
}

async function getNextWritableRow(
  token: string,
  spreadsheetId: string,
  tabTitle: string,
  defaultHeaders: string[],
  kind: 'active' | 'expired' | 'birthday'
): Promise<{
  nextRowNumber: number;
  colMap: Record<string, number>;
  colCount: number;
}> {
  const safeId = encodeURIComponent(spreadsheetId);
  const readRange = encodeURIComponent(quoteSheetTitle(tabTitle));
  const data = await sheetsFetch<{ values?: unknown[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${readRange}`,
    token
  );
  const rows = data.values ?? [];

  if (rows.length === 0) {
    const lastHeaderCol = columnLetter(defaultHeaders.length - 1);
    const headerRange = encodeURIComponent(`'${tabTitle}'!A1:${lastHeaderCol}1`);
    await sheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${headerRange}?valueInputOption=RAW`,
      token,
      {
        method: 'PUT',
        body: JSON.stringify({ values: [defaultHeaders] }),
      }
    );
    return {
      nextRowNumber: 2,
      colMap:
        kind === 'active'
          ? { ...DEFAULT_ACTIVE_COL_MAP }
          : kind === 'expired'
          ? { ...DEFAULT_EXPIRED_COL_MAP }
          : { ...DEFAULT_BIRTHDAY_COL_MAP },
      colCount: defaultHeaders.length,
    };
  }

  const headerIdx = findHeaderRowIndex(rows);
  const headerRow = headerIdx >= 0 ? rows[headerIdx] : undefined;
  const startIdx = headerIdx >= 0 ? headerIdx + 1 : 0;
  const layout =
    kind === 'active'
      ? resolveActiveColumnMap(headerRow, rows.slice(startIdx))
      : kind === 'expired'
      ? resolveExpiredColumnMap(headerRow, rows.slice(startIdx))
      : resolveBirthdayColumnMap(headerRow, rows.slice(startIdx));

  let lastNonEmptyRow1Based = headerIdx >= 0 ? headerIdx + 1 : 0;
  for (let i = 0; i < rows.length; i++) {
    const hasContent = (rows[i] ?? []).some((cell) => cleanCell(cell) !== '');
    if (hasContent) {
      lastNonEmptyRow1Based = i + 1;
    }
  }

  return {
    nextRowNumber: Math.max(headerIdx >= 0 ? headerIdx + 2 : 1, lastNonEmptyRow1Based + 1),
    colMap: layout.colMap,
    colCount: layout.colCount,
  };
}

function buildBirthdayRowValues(
  enquiry: Omit<BirthdayEnquiry, 'rowNumber'>,
  meta: WorkbookMeta,
  existingRow?: unknown[]
): (string | number)[] {
  const c = meta.tabs.birthdayColMap ?? DEFAULT_BIRTHDAY_COL_MAP;
  const colCount = Math.max(meta.tabs.birthdayColumnCount ?? 11, 11, existingRow?.length ?? 0);
  const row: (string | number)[] = Array.from({ length: colCount }, (_, i) => {
    const val = existingRow?.[i];
    if (typeof val === 'number') return val;
    if (typeof val === 'string') return NULL_TOKENS.has(val.trim().toLowerCase()) ? '' : val;
    return '';
  });
  row[c.id] = enquiry.id;
  row[c.name] = enquiry.name;
  row[c.phone] = formatPhoneWithPlus91(enquiry.phone);
  row[c.kidsCount] = enquiry.kidsCount;
  row[c.adultsCount] = enquiry.adultsCount;
  row[c.decoration] = enquiry.decoration;
  row[c.birthdayDate] = enquiry.birthdayDate;
  row[c.preferredTimeSlot] = enquiry.preferredTimeSlot;
  row[c.additionalInfo] = enquiry.additionalInfo;
  row[c.status] = enquiry.status;
  row[c.createdAt] = enquiry.createdAt || todayISO();
  return row;
}

export async function addBirthdayEnquiry(
  token: string,
  meta: WorkbookMeta,
  enquiry: Omit<BirthdayEnquiry, 'rowNumber'>
): Promise<BirthdayEnquiry> {
  const birthdayTab = requireTab(meta.tabs.birthdayTitle, 'Birthday Enquiries');
  const safeId = encodeURIComponent(meta.spreadsheetId);
  const target = await getNextWritableRow(
    token,
    meta.spreadsheetId,
    birthdayTab,
    BIRTHDAY_HEADERS,
    'birthday'
  );
  const liveMeta: WorkbookMeta = {
    ...meta,
    tabs: {
      ...meta.tabs,
      birthdayColMap: target.colMap,
      birthdayColumnCount: target.colCount,
    },
  };
  const rowValues = buildBirthdayRowValues(enquiry, liveMeta);
  const lastCol = columnLetter(rowValues.length - 1);
  const range = encodeURIComponent(
    `'${birthdayTab}'!A${target.nextRowNumber}:${lastCol}${target.nextRowNumber}`
  );
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${range}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );
  await tryAutoSyncCustomer(token, meta, enquiry.name, enquiry.phone);
  return {
    ...enquiry,
    phone: formatPhoneWithPlus91(enquiry.phone),
    rowNumber: target.nextRowNumber,
  };
}

export async function updateBirthdayEnquiry(
  token: string,
  meta: WorkbookMeta,
  enquiry: BirthdayEnquiry
): Promise<void> {
  const birthdayTab = requireTab(meta.tabs.birthdayTitle, 'Birthday Enquiries');
  const safeId = encodeURIComponent(meta.spreadsheetId);
  const colCount = Math.max(meta.tabs.birthdayColumnCount ?? 11, 11);
  const lastCol = columnLetter(colCount - 1);
  const range = encodeURIComponent(
    `'${birthdayTab}'!A${enquiry.rowNumber}:${lastCol}${enquiry.rowNumber}`
  );

  let existingRow: unknown[] | undefined;
  if (colCount > 11) {
    const current = await sheetsFetch<{ values?: unknown[][] }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${range}`,
      token
    );
    existingRow = current.values?.[0];
  }

  const rowValues = buildBirthdayRowValues(enquiry, meta, existingRow);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${range}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );
  await tryAutoSyncCustomer(token, meta, enquiry.name, enquiry.phone);
}

export async function addActiveMember(
  token: string,
  meta: WorkbookMeta,
  member: Omit<ActiveMember, 'rowNumber'>
): Promise<void> {
  const activeTab = requireTab(meta.tabs.activeTitle, 'Active Members');
  const safeId = encodeURIComponent(meta.spreadsheetId);
  const target = await getNextWritableRow(
    token,
    meta.spreadsheetId,
    activeTab,
    ACTIVE_HEADERS,
    'active'
  );
  const liveMeta: WorkbookMeta = {
    ...meta,
    tabs: {
      ...meta.tabs,
      activeColMap: target.colMap,
      activeColumnCount: target.colCount,
    },
  };
  const rowValues = buildActiveRowValues(member, liveMeta);
  const lastCol = columnLetter(rowValues.length - 1);
  const range = encodeURIComponent(
    `'${activeTab}'!A${target.nextRowNumber}:${lastCol}${target.nextRowNumber}`
  );
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${range}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );
  await tryAutoSyncCustomer(token, meta, member.name, member.phone);
}

export async function updateActiveMember(
  token: string,
  meta: WorkbookMeta,
  member: ActiveMember
): Promise<void> {
  const activeTab = requireTab(meta.tabs.activeTitle, 'Active Members');
  const safeId = encodeURIComponent(meta.spreadsheetId);
  const colCount = Math.max(meta.tabs.activeColumnCount ?? 12, 12);
  const lastCol = columnLetter(colCount - 1);
  const range = encodeURIComponent(`'${activeTab}'!A${member.rowNumber}:${lastCol}${member.rowNumber}`);

  let existingRow: unknown[] | undefined;
  if (colCount > 12) {
    const current = await sheetsFetch<{ values?: unknown[][] }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${range}`,
      token
    );
    existingRow = current.values?.[0];
  }

  const rowValues = buildActiveRowValues(member, meta, existingRow);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${range}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );
  await tryAutoSyncCustomer(token, meta, member.name, member.phone);
}

export async function updateExpiredMember(
  token: string,
  meta: WorkbookMeta,
  member: ExpiredMember
): Promise<void> {
  const expiredTab = requireTab(meta.tabs.expiredTitle, 'Expired Members');
  const safeId = encodeURIComponent(meta.spreadsheetId);
  const colCount = Math.max(meta.tabs.expiredColumnCount ?? 9, 9);
  const lastCol = columnLetter(colCount - 1);
  const range = encodeURIComponent(`'${expiredTab}'!A${member.rowNumber}:${lastCol}${member.rowNumber}`);

  let existingRow: unknown[] | undefined;
  if (colCount > 9) {
    const current = await sheetsFetch<{ values?: unknown[][] }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${range}`,
      token
    );
    existingRow = current.values?.[0];
  }

  const rowValues = buildExpiredRowValues(member, meta, existingRow);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${range}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );
}

export async function logMemberSession(
  token: string,
  meta: WorkbookMeta,
  member: ActiveMember,
  staffEmail: string,
  sessionsToLog: number
): Promise<ActiveMember> {
  const nextUsed = Math.round((member.sessionsUsed + sessionsToLog) * 100) / 100;
  const updatedMember: ActiveMember = {
    ...member,
    sessionsUsed: nextUsed,
    lastSessionDate: todayISO(),
  };

  await updateActiveMember(token, meta, updatedMember);

  if (meta.tabs.logTitle) {
    const beforeLeft = Math.max(
      0,
      Math.round((member.sessionsTotal - member.sessionsUsed) * 100) / 100
    );
    const afterLeft = Math.max(
      0,
      Math.round((updatedMember.sessionsTotal - updatedMember.sessionsUsed) * 100) / 100
    );
    const changeSummary =
      member.trackingMode === 'Duration'
        ? `Logged ${sessionsToLog} hr${sessionsToLog === 1 ? '' : 's'} (total ${updatedMember.sessionsUsed} hrs)`
        : `Used ${sessionsToLog} hr${sessionsToLog === 1 ? '' : 's'} (${beforeLeft} -> ${afterLeft} hrs left)`;

    const safeId = encodeURIComponent(meta.spreadsheetId);
    const logRange = encodeURIComponent(`'${meta.tabs.logTitle}'!A:F`);
    await sheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${logRange}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          values: [
            [
              new Date().toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              }),
              member.id,
              member.name,
              member.planName,
              changeSummary,
              staffEmail || 'Staff',
            ],
          ],
        }),
      }
    );
  }

  return updatedMember;
}

export async function moveMembersToExpired(
  token: string,
  meta: WorkbookMeta,
  items: Array<{ member: ActiveMember; reason: string }>
): Promise<ExpiredMember[]> {
  if (items.length === 0) return [];
  const activeTab = requireTab(meta.tabs.activeTitle, 'Active Members');
  const expiredTab = requireTab(meta.tabs.expiredTitle, 'Expired Members');
  const activeSheetId = meta.tabs.sheetIds[activeTab];
  if (typeof activeSheetId !== 'number') {
    throw new Error('Could not locate Active Members sheet ID.');
  }

  const today = todayISO();
  const safeId = encodeURIComponent(meta.spreadsheetId);
  const target = await getNextWritableRow(
    token,
    meta.spreadsheetId,
    expiredTab,
    EXPIRED_HEADERS,
    'expired'
  );
  const liveMeta: WorkbookMeta = {
    ...meta,
    tabs: {
      ...meta.tabs,
      expiredColMap: target.colMap,
      expiredColumnCount: target.colCount,
    },
  };

  const expiredRows = items.map(({ member, reason }) =>
    buildExpiredRowValues(
      {
        id: member.id,
        name: member.name,
        phone: member.phone,
        lastPlanName: member.planName,
        sessionsCompleted: member.sessionsUsed,
        startDate: member.startDate,
        expiredOn: today,
        reason,
        notes: member.notes,
      },
      liveMeta
    )
  );
  const startRow = target.nextRowNumber;
  const endRow = startRow + expiredRows.length - 1;
  const lastCol = columnLetter((expiredRows[0]?.length ?? 9) - 1);
  const expiredRange = encodeURIComponent(`'${expiredTab}'!A${startRow}:${lastCol}${endRow}`);

  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${expiredRange}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: expiredRows,
      }),
    }
  );

  const sortedDesc = [...items].sort((a, b) => b.member.rowNumber - a.member.rowNumber);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: sortedDesc.map(({ member }) => ({
          deleteDimension: {
            range: {
              sheetId: activeSheetId,
              dimension: 'ROWS',
              startIndex: member.rowNumber - 1,
              endIndex: member.rowNumber,
            },
          },
        })),
      }),
    }
  );

  return items.map(({ member, reason }, i) => ({
    rowNumber: startRow + i,
    id: member.id,
    name: member.name,
    phone: formatPhoneWithPlus91(member.phone),
    lastPlanName: member.planName,
    sessionsCompleted: member.sessionsUsed,
    startDate: member.startDate,
    expiredOn: today,
    reason,
    notes: member.notes,
  }));
}

export async function renewExpiredMember(
  token: string,
  meta: WorkbookMeta,
  expiredMember: ExpiredMember,
  newMember: Omit<ActiveMember, 'rowNumber'>
): Promise<void> {
  const expiredTab = requireTab(meta.tabs.expiredTitle, 'Expired Members');
  const expiredSheetId = meta.tabs.sheetIds[expiredTab];
  if (typeof expiredSheetId !== 'number') {
    throw new Error('Could not locate Expired Members sheet ID.');
  }

  await addActiveMember(token, meta, newMember);

  const safeId = encodeURIComponent(meta.spreadsheetId);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId: expiredSheetId,
                dimension: 'ROWS',
                startIndex: expiredMember.rowNumber - 1,
                endIndex: expiredMember.rowNumber,
              },
            },
          },
        ],
      }),
    }
  );
}

export async function savePlansAndTemplate(
  token: string,
  meta: WorkbookMeta,
  plans: PlanConfig[],
  whatsappTemplate: string,
  expiryTemplate: string,
  followupEmail: string
): Promise<void> {
  const plansTab = requireTab(meta.tabs.plansTitle, 'Plans');
  const safeId = encodeURIComponent(meta.spreadsheetId);
  const range = encodeURIComponent(`'${plansTab}'!A2:F8`);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${range}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: plansToRows(plans, whatsappTemplate, expiryTemplate, followupEmail),
      }),
    }
  );
}

/**
 * Ensures the Customer Information tab exists in the spreadsheet and reads
 * its live rows & header column map so duplicate detection is always exact.
 */
async function loadOrEnsureCustomerTab(
  token: string,
  meta: WorkbookMeta,
  createIfMissing: boolean
): Promise<{
  tabTitle: string;
  colMap: Record<string, number>;
  nextRowNumber: number;
  existingByDigits: Map<string, string>;
} | null> {
  let tabTitle = meta.tabs.customerTitle;
  const safeId = encodeURIComponent(meta.spreadsheetId);

  if (!tabTitle) {
    if (!createIfMissing) return null;
    await sheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}:batchUpdate`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              addSheet: {
                properties: {
                  title: 'Customer Information',
                  gridProperties: { frozenRowCount: 1 },
                },
              },
            },
          ],
        }),
      }
    );
    tabTitle = 'Customer Information';
    const headerRange = encodeURIComponent(`${quoteSheetTitle(tabTitle)}!A1:B1`);
    await sheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${headerRange}?valueInputOption=RAW`,
      token,
      {
        method: 'PUT',
        body: JSON.stringify({ values: [CUSTOMER_HEADERS] }),
      }
    );
    return {
      tabTitle,
      colMap: { ...DEFAULT_CUSTOMER_COL_MAP },
      nextRowNumber: 2,
      existingByDigits: new Map(),
    };
  }

  const readRange = encodeURIComponent(quoteSheetTitle(tabTitle));
  const data = await sheetsFetch<{ values?: unknown[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${readRange}`,
    token
  );
  const rows = data.values ?? [];

  if (rows.length === 0) {
    const headerRange = encodeURIComponent(`${quoteSheetTitle(tabTitle)}!A1:B1`);
    await sheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${headerRange}?valueInputOption=RAW`,
      token,
      {
        method: 'PUT',
        body: JSON.stringify({ values: [CUSTOMER_HEADERS] }),
      }
    );
    return {
      tabTitle,
      colMap: { ...DEFAULT_CUSTOMER_COL_MAP },
      nextRowNumber: 2,
      existingByDigits: new Map(),
    };
  }

  const firstCells = rows[0].map((v) => cleanCell(v).toLowerCase());
  const hasHeader = firstCells.some(
    (c) =>
      c.includes('name') ||
      c.includes('phone') ||
      c.includes('contact') ||
      c.includes('mobile') ||
      c.includes('number')
  );
  const colMap: Record<string, number> = { ...DEFAULT_CUSTOMER_COL_MAP };
  if (hasHeader) {
    const normalized = firstCells.map((c) => c.replace(/[^a-z0-9]/g, ''));
    const nameIdx = normalized.findIndex((h) => h.includes('name'));
    const phoneIdx = normalized.findIndex(
      (h) =>
        h.includes('contact') ||
        h.includes('phone') ||
        h.includes('mobile') ||
        h.includes('number') ||
        h.includes('whatsapp') ||
        h.includes('tel')
    );
    if (nameIdx >= 0) colMap.name = nameIdx;
    if (phoneIdx >= 0) colMap.phone = phoneIdx;
    if (colMap.name === colMap.phone) {
      colMap.name = 0;
      colMap.phone = 1;
    }
  }

  const existingByDigits = new Map<string, string>();
  const startIdx = hasHeader ? 1 : 0;
  let lastNonEmptyRow = hasHeader ? 1 : 0;
  for (let i = startIdx; i < rows.length; i++) {
    const r = rows[i] ?? [];
    const name = cleanCell(r[colMap.name]);
    const phoneRaw = r[colMap.phone];
    const digits = extractIndianLocalDigits(phoneRaw);
    if (name || digits) {
      lastNonEmptyRow = i + 1;
    }
    if (digits.length === 10 && !existingByDigits.has(digits)) {
      existingByDigits.set(digits, name || 'Customer');
    }
  }

  return {
    tabTitle,
    colMap,
    nextRowNumber: Math.max(2, lastNonEmptyRow + 1),
    existingByDigits,
  };
}

/**
 * Best-effort auto-sync helper called after member/birthday writes.
 * Never throws so primary ledger saves always succeed even before the tab is initialized.
 */
async function tryAutoSyncCustomer(
  token: string,
  meta: WorkbookMeta,
  name: string,
  phone: string
): Promise<void> {
  const digits = extractIndianLocalDigits(phone);
  const cleanName = cleanCell(name);
  if (!cleanName || digits.length !== 10 || !meta.tabs.customerTitle) return;
  try {
    await addCustomerContact(token, meta, cleanName, phone, false);
  } catch {
    // Do not interrupt member/birthday saves if customer sync fails
  }
}

export async function addCustomerContact(
  token: string,
  meta: WorkbookMeta,
  name: string,
  phone: string,
  createTabIfMissing = true
): Promise<{ added: boolean; existingName?: string }> {
  const cleanName = cleanCell(name);
  const digits = extractIndianLocalDigits(phone);
  if (!cleanName) throw new Error('Customer name is required.');
  if (digits.length !== 10) {
    throw new Error('Please enter a valid 10-digit Indian mobile number.');
  }

  const info = await loadOrEnsureCustomerTab(token, meta, createTabIfMissing);
  if (!info) return { added: false };

  const existing = info.existingByDigits.get(digits);
  if (existing) {
    return { added: false, existingName: existing };
  }

  const rowValues: string[] = ['', ''];
  rowValues[info.colMap.name] = cleanName;
  rowValues[info.colMap.phone] = formatPhoneWithPlus91(digits);
  const lastCol = columnLetter(Math.max(1, info.colMap.name, info.colMap.phone));
  const safeId = encodeURIComponent(meta.spreadsheetId);
  const range = encodeURIComponent(
    `${quoteSheetTitle(info.tabTitle)}!A${info.nextRowNumber}:${lastCol}${info.nextRowNumber}`
  );
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${range}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [rowValues] }),
    }
  );
  return { added: true };
}

export async function syncCustomersToSheet(
  token: string,
  meta: WorkbookMeta,
  entries: Array<{ name: string; phone: string }>
): Promise<{ addedCount: number; skippedDuplicates: number; skippedInvalid: number }> {
  const info = await loadOrEnsureCustomerTab(token, meta, true);
  if (!info) {
    throw new Error('Could not access or create the Customer Information tab.');
  }

  const seen = new Set(info.existingByDigits.keys());
  const rowsToWrite: string[][] = [];
  let skippedDuplicates = 0;
  let skippedInvalid = 0;

  for (const entry of entries) {
    const cleanName = cleanCell(entry.name);
    const digits = extractIndianLocalDigits(entry.phone);
    if (!cleanName || digits.length !== 10) {
      skippedInvalid += 1;
      continue;
    }
    if (seen.has(digits)) {
      skippedDuplicates += 1;
      continue;
    }
    seen.add(digits);
    const row: string[] = ['', ''];
    row[info.colMap.name] = cleanName;
    row[info.colMap.phone] = formatPhoneWithPlus91(digits);
    rowsToWrite.push(row);
  }

  if (rowsToWrite.length === 0) {
    return { addedCount: 0, skippedDuplicates, skippedInvalid };
  }

  const startRow = info.nextRowNumber;
  const endRow = startRow + rowsToWrite.length - 1;
  const lastCol = columnLetter(Math.max(1, info.colMap.name, info.colMap.phone));
  const safeId = encodeURIComponent(meta.spreadsheetId);
  const range = encodeURIComponent(
    `${quoteSheetTitle(info.tabTitle)}!A${startRow}:${lastCol}${endRow}`
  );
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${range}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: rowsToWrite }),
    }
  );

  return {
    addedCount: rowsToWrite.length,
    skippedDuplicates,
    skippedInvalid,
  };
}

export async function saveMagicShowSentStatus(
  token: string,
  meta: WorkbookMeta,
  sentDigits: string[]
): Promise<string[]> {
  const plansTab = requireTab(meta.tabs.plansTitle, 'Plans');
  const safeId = encodeURIComponent(meta.spreadsheetId);
  const uniqueDigits = Array.from(
    new Set(sentDigits.map((d) => extractIndianLocalDigits(d)).filter((d) => d.length === 10))
  );

  // Locate an existing MAGIC_SHOW_SENT row in Plans!A2:A so we never overwrite A2:F8
  const colARange = encodeURIComponent(`${quoteSheetTitle(plansTab)}!A2:A`);
  const existing = await sheetsFetch<{ values?: unknown[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${colARange}`,
    token
  );
  const rows = existing.values ?? [];
  const existingIdx = rows.findIndex((r) => cleanCell(r?.[0]) === 'MAGIC_SHOW_SENT');
  const targetRow = existingIdx >= 0 ? existingIdx + 2 : Math.max(9, rows.length + 2);

  const writeRange = encodeURIComponent(
    `${quoteSheetTitle(plansTab)}!A${targetRow}:B${targetRow}`
  );
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${writeRange}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [['MAGIC_SHOW_SENT', uniqueDigits.join(',')]],
      }),
    }
  );

  return uniqueDigits;
}
