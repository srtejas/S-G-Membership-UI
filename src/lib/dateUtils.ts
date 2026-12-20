import { ActiveMember, MemberHealthStatus, PlanConfig } from '../types/membership';

export function todayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISO(baseDateISO: string, days: number): string {
  if (!baseDateISO) return '';
  const parsed = new Date(`${baseDateISO}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return '';
  parsed.setDate(parsed.getDate() + Math.max(0, days));
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addMonthsISO(baseDateISO: string, months: number): string {
  if (!baseDateISO) return '';
  const parsed = new Date(`${baseDateISO}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return '';
  const originalDay = parsed.getDate();
  parsed.setDate(1);
  parsed.setMonth(parsed.getMonth() + Math.max(0, months));
  const lastDayOfTargetMonth = new Date(
    parsed.getFullYear(),
    parsed.getMonth() + 1,
    0
  ).getDate();
  parsed.setDate(Math.min(originalDay, lastDayOfTargetMonth));
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computePlanEndDate(startDateISO: string, plan: PlanConfig): string {
  if (!startDateISO || plan.durationValue <= 0) return '';
  if (plan.durationUnit === 'months') {
    return addMonthsISO(startDateISO, plan.durationValue);
  }
  return addDaysISO(startDateISO, plan.durationValue);
}

export function daysRemaining(expiryISO: string): number | null {
  if (!expiryISO) return null;
  const expiry = new Date(`${expiryISO}T00:00:00`);
  if (Number.isNaN(expiry.getTime())) return null;
  const today = new Date(`${todayISO()}T00:00:00`);
  const diffMs = expiry.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function isPastEndDate(expiryISO: string): boolean {
  const days = daysRemaining(expiryISO);
  return days !== null && days < 0;
}

export function normalizeDateISO(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const str = String(raw).trim();
  if (!str || ['null', 'undefined', 'none', 'na', 'n/a', '-', '—', 'nan'].includes(str.toLowerCase())) {
    return '';
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  // Handle DD/MM/YYYY or DD-MM-YYYY (common in India)
  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const first = Number(dmy[1]);
    const second = Number(dmy[2]);
    const year = Number(dmy[3]);
    // Assume DD/MM/YYYY unless second > 12 (MM/DD/YYYY)
    const day = second > 12 ? second : first;
    const month = second > 12 ? first : second;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return str;
}

export function formatDisplayDate(dateISO: string): string {
  if (!dateISO || dateISO.toLowerCase() === 'null' || dateISO.toLowerCase() === 'undefined') {
    return '—';
  }
  const normalized = normalizeDateISO(dateISO);
  const parsed = new Date(`${normalized}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateISO;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getSessionsLeft(
  member: Pick<ActiveMember, 'sessionsTotal' | 'sessionsUsed'>
): number {
  return Math.max(0, Math.round((member.sessionsTotal - member.sessionsUsed) * 100) / 100);
}

export function getMemberHealthStatus(member: ActiveMember): MemberHealthStatus {
  const sessionsLeft = getSessionsLeft(member);
  const daysLeft = daysRemaining(member.expiryDate);

  const sessionsExhausted =
    (member.trackingMode === 'Sessions' || member.trackingMode === 'Both') &&
    member.sessionsTotal > 0 &&
    sessionsLeft <= 0;

  const dateExpired = daysLeft !== null && daysLeft < 0;

  if (sessionsExhausted || dateExpired) {
    return 'Ready to Expire';
  }

  const lowSessions =
    (member.trackingMode === 'Sessions' || member.trackingMode === 'Both') &&
    member.sessionsTotal > 0 &&
    sessionsLeft <= 2;

  const expiringSoon = daysLeft !== null && daysLeft <= 5;

  if (lowSessions || expiringSoon) {
    return 'Low Balance';
  }

  return 'Active';
}

export function suggestExpiryReason(member: ActiveMember): string {
  const daysLeft = daysRemaining(member.expiryDate);
  const sessionsLeft = getSessionsLeft(member);
  if (daysLeft !== null && daysLeft < 0) {
    return 'End Date Reached';
  }
  if (
    (member.trackingMode === 'Sessions' || member.trackingMode === 'Both') &&
    member.sessionsTotal > 0 &&
    sessionsLeft <= 0
  ) {
    return 'Hours Completed';
  }
  return 'Moved by Staff';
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

export function sanitizePhoneRaw(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const str = String(raw).trim();
  if (!str || NULL_TOKENS.has(str.toLowerCase())) return '';
  return str;
}

/**
 * Extracts the 10-digit Indian mobile number from any stored phone value.
 */
export function extractIndianLocalDigits(phone: unknown): string {
  const clean = sanitizePhoneRaw(phone);
  if (!clean) return '';
  let digits = clean.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0091') && digits.length >= 14) {
    digits = digits.slice(4);
  } else if (digits.startsWith('91') && digits.length >= 12) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

/**
 * Formats a phone number cleanly with mandatory +91 country code.
 * Never returns "null" or "undefined".
 */
export function formatPhoneWithPlus91(phone: unknown): string {
  const local = extractIndianLocalDigits(phone);
  if (!local) return '';
  if (local.length === 10) {
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return `+91 ${local}`;
}

/**
 * Matches a member search query against name, ID, membership name, and phone number.
 * Supports formatted phone queries ("+91 98765 43210") as well as digits-only queries
 * ("9876543210", "09876543210", "919876543210", or last digits like "43210").
 */
export function matchesMemberSearch(
  query: string,
  fields: {
    name?: string;
    id?: string;
    phone?: string;
    planName?: string;
  }
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  const formattedPhone = formatPhoneWithPlus91(fields.phone).toLowerCase();
  if (
    (fields.name ?? '').toLowerCase().includes(q) ||
    (fields.id ?? '').toLowerCase().includes(q) ||
    (fields.planName ?? '').toLowerCase().includes(q) ||
    formattedPhone.includes(q)
  ) {
    return true;
  }

  const queryDigits = q.replace(/[^0-9]/g, '');
  if (queryDigits.length >= 2) {
    const localDigits = extractIndianLocalDigits(fields.phone);
    const fullDigits = localDigits ? `91${localDigits}` : '';
    const rawDigits = sanitizePhoneRaw(fields.phone).replace(/[^0-9]/g, '');
    if (
      (localDigits && localDigits.includes(queryDigits)) ||
      (fullDigits && fullDigits.includes(queryDigits)) ||
      (rawDigits && rawDigits.includes(queryDigits))
    ) {
      return true;
    }
    const normalizedQueryDigits = extractIndianLocalDigits(queryDigits);
    if (
      normalizedQueryDigits.length >= 4 &&
      localDigits &&
      localDigits.includes(normalizedQueryDigits)
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Returns today's YYYY-MM-DD date in Asia/Kolkata (IST) so card validity
 * matches Nagarbhavi, Bengaluru local calendar dates even on UTC servers.
 */
export function todayISTISO(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return todayISO();
  }
}

export function daysRemainingIST(expiryISO: string): number | null {
  const normalized = normalizeDateISO(expiryISO);
  if (!normalized || !/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return null;
  const expiry = new Date(`${normalized}T00:00:00Z`);
  if (Number.isNaN(expiry.getTime())) return null;
  const today = new Date(`${todayISTISO()}T00:00:00Z`);
  return Math.round((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function maskIndianPhone(phone: unknown): string {
  const local = extractIndianLocalDigits(phone);
  if (local.length === 10) {
    return `+91 ••••• ${local.slice(5)}`;
  }
  if (local.length >= 4) {
    return `+91 •••• ${local.slice(-4)}`;
  }
  return '';
}

/**
 * Strictly returns true only for memberships that are active and NOT expired
 * (not past expiry date and still having remaining hours when session-tracked).
 */
export function isMemberCardActive(
  member: Pick<ActiveMember, 'trackingMode' | 'sessionsTotal' | 'sessionsUsed' | 'expiryDate'>
): boolean {
  const daysLeft = daysRemainingIST(member.expiryDate);
  if (daysLeft !== null && daysLeft < 0) return false;
  if (
    (member.trackingMode === 'Sessions' || member.trackingMode === 'Both') &&
    member.sessionsTotal > 0 &&
    getSessionsLeft(member) <= 0
  ) {
    return false;
  }
  return true;
}
