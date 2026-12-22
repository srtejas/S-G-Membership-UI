import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

type TrackingMode = 'Sessions' | 'Duration' | 'Both';
type PlanSlot = 'Plan 1' | 'Plan 2' | 'Plan 3' | 'Plan 4';

interface ServiceAccountCreds {
  client_email: string;
  private_key: string;
}

interface ParsedPlan {
  slot: PlanSlot;
  name: string;
  trackingMode: TrackingMode;
  defaultSessions: number;
  whatsappNote: string;
}

interface PublicDigitalCard {
  id: string;
  name: string;
  membershipName: string;
  trackingMode: TrackingMode;
  sessionsUsed: number;
  sessionsTotal: number;
  sessionsRemaining: number;
  startDate: string;
  expiryDate: string;
  daysRemaining: number | null;
  lastSessionDate: string;
  venue: string;
  benefitsNote: string;
  maskedPhone: string;
  cardUrl: string;
}

const BRAND_VENUE = 'Slide & Glide - Kids Play & Party Area, Nagarbhavi';

const DEFAULT_PLANS: ParsedPlan[] = [
  {
    slot: 'Plan 1',
    name: 'Lite',
    trackingMode: 'Duration',
    defaultSessions: 0,
    whatsappNote: 'Unlimited sessions with your Lite membership until your validity end date.',
  },
  {
    slot: 'Plan 2',
    name: 'Standard',
    trackingMode: 'Both',
    defaultSessions: 10,
    whatsappNote:
      'Standard membership ends after 10 sessions or on your end date, whichever comes first.',
  },
  {
    slot: 'Plan 3',
    name: 'Plus',
    trackingMode: 'Both',
    defaultSessions: 20,
    whatsappNote:
      'Plus membership ends after 20 sessions or on your end date, whichever comes first.',
  },
  {
    slot: 'Plan 4',
    name: 'Premier',
    trackingMode: 'Duration',
    defaultSessions: 0,
    whatsappNote: 'Unlimited plays with your Premier membership until your validity end date.',
  },
];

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

let cachedToken: { token: string; expiresAt: number } | null = null;

function cleanCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  if (!str || NULL_TOKENS.has(str.toLowerCase())) return '';
  return str;
}

function extractSpreadsheetId(raw: string): string {
  const cleaned = raw.trim().replace(/^["'`]+|["'`]+$/g, '').trim();
  const match = cleaned.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  const fileMatch = cleaned.match(/\/file\/d\/([a-zA-Z0-9-_]+)/);
  if (fileMatch?.[1]) return fileMatch[1];
  return /^[a-zA-Z0-9-_]{15,}$/.test(cleaned) ? cleaned : '';
}

function quoteSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

function extractIndianLocalDigits(phone: unknown): string {
  const clean = cleanCell(phone);
  if (!clean) return '';
  let digits = clean.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0091') && digits.length >= 14) {
    digits = digits.slice(4);
  } else if (digits.startsWith('91') && digits.length >= 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function maskIndianPhone(phone: unknown): string {
  const local = extractIndianLocalDigits(phone);
  if (local.length === 10) {
    return `+91 ••••• ${local.slice(5)}`;
  }
  if (local.length >= 4) {
    return `+91 •••• ${local.slice(-4)}`;
  }
  return '';
}

function normalizeDateISO(raw: unknown): string {
  const str = cleanCell(raw);
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const first = Number(dmy[1]);
    const second = Number(dmy[2]);
    const year = Number(dmy[3]);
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

function todayISTISO(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function daysRemainingIST(expiryISO: string): number | null {
  const normalized = normalizeDateISO(expiryISO);
  if (!normalized || !/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return null;
  const expiry = new Date(`${normalized}T00:00:00Z`);
  if (Number.isNaN(expiry.getTime())) return null;
  const today = new Date(`${todayISTISO()}T00:00:00Z`);
  return Math.round((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function isGenericPlanLabel(value: string): boolean {
  const t = value.trim().toLowerCase();
  if (!t) return true;
  return (
    /^plan\s*[1-4]$/.test(t) ||
    /^month(ly)?(\s+plan)?$/.test(t) ||
    /^1\s*month(\s+plan)?$/.test(t) ||
    t === 'plan'
  );
}

function resolveDisplayMembershipName(
  rawName: string,
  slot: PlanSlot | undefined,
  plans: ParsedPlan[]
): string {
  const cleaned = rawName.trim();
  if (cleaned && !isGenericPlanLabel(cleaned)) {
    const bySlotMatch = plans.find((p) => p.slot.toLowerCase() === cleaned.toLowerCase());
    if (bySlotMatch && !isGenericPlanLabel(bySlotMatch.name)) {
      return bySlotMatch.name;
    }
    return cleaned;
  }

  if (slot) {
    const matched = plans.find((p) => p.slot === slot);
    if (matched && !isGenericPlanLabel(matched.name)) {
      return matched.name;
    }
    const fallback = DEFAULT_PLANS.find((p) => p.slot === slot);
    if (fallback) return fallback.name;
  }

  return 'Lite';
}

function normalizeBenefitsNote(text: string, membershipName: string): string {
  return text
    .replace(/\bPlan\s*1\b/gi, 'Lite')
    .replace(/\bPlan\s*2\b/gi, 'Standard')
    .replace(/\bPlan\s*3\b/gi, 'Plus')
    .replace(/\bPlan\s*4\b/gi, 'Premier')
    .replace(/\b1\s*month\s+plan\b/gi, `${membershipName} membership`)
    .replace(/\bmonthly\s+plan\b/gi, `${membershipName} membership`)
    .replace(/\bplan\b/gi, 'membership')
    .replace(/Slide\s*&\s*Glide(?!\s*-\s*Kids\s+Play)/gi, BRAND_VENUE)
    .trim();
}

const DEFAULT_SPREADSHEET_ID = '1TN5fmIe-fw4O920s9I8uM-HOdvfEdyeOoND-bFX2iGc';

type SheetsConfigResult =
  | {
      ok: true;
      spreadsheetId: string;
      creds: ServiceAccountCreds;
    }
  | {
      ok: false;
      error: string;
    };

function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
      (trimmed.startsWith('`') && trimmed.endsWith('`')))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function tryParseCredsObject(raw: string): Partial<ServiceAccountCreds> | null {
  const candidates: string[] = [];
  const base = raw.trim();
  const unquoted = stripWrappingQuotes(base);
  candidates.push(base);
  if (unquoted !== base) candidates.push(unquoted);

  // Handle literal newlines pasted inside a JSON private_key field
  candidates.push(unquoted.replace(/\r?\n/g, '\\n'));
  // Handle escaped quotes from shell/dashboard wrapping (e.g. {\"type\":...})
  if (unquoted.includes('\\"')) {
    candidates.push(unquoted.replace(/\\"/g, '"'));
  }

  // Handle base64-encoded service account JSON
  if (!unquoted.startsWith('{') && /^[A-Za-z0-9+/=\s_-]+$/.test(unquoted) && unquoted.length > 40) {
    try {
      const normalizedB64 = unquoted.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
      const decoded = Buffer.from(normalizedB64, 'base64').toString('utf8').trim();
      if (decoded.startsWith('{')) candidates.push(decoded);
    } catch {
      // ignore base64 decode errors
    }
  }

  for (const candidate of candidates) {
    try {
      let parsed: unknown = JSON.parse(candidate);
      if (typeof parsed === 'string') {
        parsed = JSON.parse(parsed);
      }
      if (parsed && typeof parsed === 'object') {
        return parsed as Partial<ServiceAccountCreds>;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

function getGoogleSheetsConfigStatus(): SheetsConfigResult {
  const rawId = process.env.GOOGLE_SPREADSHEET_ID?.trim() || DEFAULT_SPREADSHEET_ID;
  const spreadsheetId = extractSpreadsheetId(rawId);
  if (!spreadsheetId) {
    return {
      ok: false,
      error:
        'GOOGLE_SPREADSHEET_ID is invalid. Paste only the native Google Sheet ID (no extra text or quotes) and redeploy.',
    };
  }

  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim() ?? '';
  if (!rawJson) {
    return {
      ok: false,
      error:
        'Live digital card lookup is not configured yet: GOOGLE_SERVICE_ACCOUNT_JSON is missing on this deployment. Add it in Vercel Environment Variables and redeploy.',
    };
  }

  const parsed = tryParseCredsObject(rawJson);
  if (!parsed) {
    return {
      ok: false,
      error:
        'GOOGLE_SERVICE_ACCOUNT_JSON is set, but could not be parsed as valid JSON. Paste the full raw JSON file contents (without surrounding quotes) in Vercel and redeploy.',
    };
  }

  const clientEmail = typeof parsed.client_email === 'string' ? parsed.client_email.trim() : '';
  const privateKeyRaw = typeof parsed.private_key === 'string' ? parsed.private_key : '';
  if (!clientEmail || !privateKeyRaw.trim()) {
    return {
      ok: false,
      error:
        'GOOGLE_SERVICE_ACCOUNT_JSON is missing client_email or private_key. Paste the complete Google Cloud service account key JSON and redeploy.',
    };
  }

  const normalizedKey = privateKeyRaw
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n')
    .trim();

  if (!normalizedKey.includes('BEGIN PRIVATE KEY')) {
    return {
      ok: false,
      error:
        'GOOGLE_SERVICE_ACCOUNT_JSON private_key is malformed (missing BEGIN PRIVATE KEY header). Copy the key JSON again and redeploy.',
    };
  }

  return {
    ok: true,
    spreadsheetId,
    creds: {
      client_email: clientEmail,
      private_key: normalizedKey,
    },
  };
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getServiceAccountToken(creds: ServiceAccountCreds): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt - 120_000) {
    return cachedToken.token;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: creds.client_email,
      scope: 'https://www.googleapis.com/auth/spreadsheets.readonly',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );

  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  const signature = base64UrlEncode(signer.sign(creds.private_key));
  const assertion = `${signingInput}.${signature}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });

  if (!res.ok) {
    throw new Error(`Unable to authenticate with Google Sheets (${res.status}).`);
  }

  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new Error('Google Sheets token response was missing access_token.');
  }

  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return cachedToken.token;
}

async function sheetsGetJson<T>(url: string, token: string): Promise<T> {
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Google Sheets read failed (${res.status}).`);
  }
  return res.json() as Promise<T>;
}

function findTabTitle(titles: string[], preferred: string, fallbackIndex: number): string {
  const exact = titles.find((t) => t.toLowerCase() === preferred.toLowerCase());
  if (exact) return exact;
  const keyword = preferred.split(' ')[0].toLowerCase();
  const partial = titles.find((t) => t.toLowerCase().includes(keyword));
  if (partial) return partial;
  return titles[fallbackIndex] ?? preferred;
}

function resolveActiveColumnMap(headers: string[]): Record<string, number> {
  const normalized = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const find = (patterns: RegExp[], fallback: number): number => {
    const idx = normalized.findIndex((h) => h && patterns.some((p) => p.test(h)));
    return idx >= 0 ? idx : fallback;
  };

  return {
    id: find([/memberid/, /^id$/, /cardid/, /passid/], 0),
    name: find([/fullname/, /membername/, /childname/, /kidname/, /^name$/], 1),
    phone: find([/whatsapp/, /^wa/, /phone/, /mobile/, /mob/, /^ph/, /tel/, /contact/], 2),
    planSlot: find([/planslot/, /slot/, /tier/], 3),
    planName: find([/planname/, /membership/, /^plan$/, /package/], 4),
    trackingMode: find([/tracking/, /^mode$/, /type/], 5),
    sessionsUsed: find([/sessionsused/, /hoursused/, /^used$/, /completed/], 6),
    sessionsTotal: find([/sessionstotal/, /hourstotal/, /^total$/, /included/, /allotted/], 7),
    startDate: find([/startdate/, /joined/, /issued/, /^start$/, /^from$/], 8),
    expiryDate: find([/expiry/, /enddate/, /validtill/, /validuntil/, /^end$/, /^expires/], 9),
    lastSessionDate: find([/lastsession/, /lastvisit/, /lastplayed/, /lastcheckin/], 10),
  };
}

function inferPhoneColumnFromRows(rows: unknown[][], defaultIdx: number): number {
  const maxCols = rows.reduce((max, r) => Math.max(max, r.length), 0);
  if (maxCols === 0) return defaultIdx;
  const sample = rows.slice(0, 25);

  const countPhoneHits = (colIdx: number): number => {
    let hits = 0;
    for (const r of sample) {
      const digits = extractIndianLocalDigits(r[colIdx]);
      if (digits.length === 10 && /^[6-9]/.test(digits)) hits += 1;
    }
    return hits;
  };

  const defaultHits = countPhoneHits(defaultIdx);
  if (defaultHits > 0) return defaultIdx;

  let bestCol = defaultIdx;
  let bestHits = 0;
  for (let c = 0; c < maxCols; c++) {
    const hits = countPhoneHits(c);
    if (hits > bestHits) {
      bestHits = hits;
      bestCol = c;
    }
  }
  return bestHits > 0 ? bestCol : defaultIdx;
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(payload));
}

function buildSafeBaseOrigin(req: IncomingMessage): string {
  const protoHeader = String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim();
  const hostHeader = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '')
    .split(',')[0]
    .trim();
  if (!hostHeader) return '';
  // Allow only simple hostnames/ports to avoid header injection.
  if (!/^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(hostHeader)) return '';
  const proto = protoHeader === 'https' || protoHeader === 'http' ? protoHeader : 'https';
  return `${proto}://${hostHeader}`;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, {
      configured: true,
      error: 'Method not allowed. Use GET.',
      cards: [],
    });
    return;
  }

  const parsedUrl = new URL(req.url ?? '/api/cards', 'http://localhost');
  const rawId = (parsedUrl.searchParams.get('id') ?? '').trim();
  const rawPhone = (parsedUrl.searchParams.get('phone') ?? '').trim();

  if (rawId.length > 40) {
    sendJson(res, 400, {
      configured: true,
      error: 'Membership ID must be 40 characters or fewer.',
      cards: [],
    });
    return;
  }

  if (rawPhone.length > 25) {
    sendJson(res, 400, {
      configured: true,
      error: 'Phone number must be 25 characters or fewer.',
      cards: [],
    });
    return;
  }

  const queryId = rawId.toLowerCase();
  const queryPhoneDigits = rawPhone ? extractIndianLocalDigits(rawPhone) : '';

  if (!queryId && !rawPhone) {
    sendJson(res, 400, {
      configured: true,
      error: 'Please provide a membership ID (?id=...) or 10-digit phone number (?phone=...).',
      cards: [],
    });
    return;
  }

  if (rawPhone && queryPhoneDigits.length !== 10) {
    sendJson(res, 400, {
      configured: true,
      error: 'Please enter a valid 10-digit Indian mobile number.',
      cards: [],
    });
    return;
  }

  const cfg = getGoogleSheetsConfigStatus();
  if (!cfg.ok) {
    sendJson(res, 503, {
      configured: false,
      error: cfg.error,
      cards: [],
    });
    return;
  }

  try {
    const token = await getServiceAccountToken(cfg.creds);
    const spreadsheet = await sheetsGetJson<{
      sheets: Array<{ properties: { title: string } }>;
    }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        cfg.spreadsheetId
      )}?fields=sheets.properties.title`,
      token
    );

    const titles = spreadsheet.sheets.map((s) => s.properties.title);
    const activeTitle = findTabTitle(titles, 'Active Members', 0);
    const plansTitle = findTabTitle(titles, 'Plans', 2);

    const ranges = [`${quoteSheetTitle(activeTitle)}`, `${quoteSheetTitle(plansTitle)}!A2:F`]
      .map((r) => `ranges=${encodeURIComponent(r)}`)
      .join('&');

    const batchData = await sheetsGetJson<{
      valueRanges: Array<{ values?: unknown[][] }>;
    }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        cfg.spreadsheetId
      )}/values:batchGet?${ranges}`,
      token
    );

    const activeAllRows = batchData.valueRanges[0]?.values ?? [];
    const planRows = batchData.valueRanges[1]?.values ?? [];

    const plans: ParsedPlan[] = DEFAULT_PLANS.map((fallback, idx) => {
      const row = planRows[idx];
      if (!row) return fallback;
      const rawName = cleanCell(row[1]);
      const rawMode = cleanCell(row[2]);
      const trackingMode: TrackingMode =
        rawMode === 'Sessions' || rawMode === 'Duration' || rawMode === 'Both'
          ? rawMode
          : fallback.trackingMode;
      const name = rawName && !isGenericPlanLabel(rawName) ? rawName : fallback.name;
      const defaultSessions = Number(row[3] ?? fallback.defaultSessions);
      const rawNote = cleanCell(row[5]);
      return {
        slot: fallback.slot,
        name,
        trackingMode,
        defaultSessions: Number.isFinite(defaultSessions)
          ? Math.max(0, defaultSessions)
          : fallback.defaultSessions,
        whatsappNote: rawNote || fallback.whatsappNote,
      };
    });

    const headerRow = (activeAllRows[0] ?? []).map((cell) => cleanCell(cell));
    const dataRows = activeAllRows.slice(1);
    const colMap = resolveActiveColumnMap(headerRow);
    const phoneColIdx = inferPhoneColumnFromRows(dataRows, colMap.phone);
    const origin = buildSafeBaseOrigin(req);

    const matchedCards: PublicDigitalCard[] = [];

    for (const row of dataRows) {
      const memberId = cleanCell(row[colMap.id]);
      const memberName = cleanCell(row[colMap.name]);
      if (!memberId && !memberName) continue;

      const rawMemberPhone = row[phoneColIdx];
      const memberPhoneDigits = extractIndianLocalDigits(rawMemberPhone);

      const idMatches = queryId ? memberId.toLowerCase() === queryId : true;
      const phoneMatches = queryPhoneDigits ? memberPhoneDigits === queryPhoneDigits : true;
      if (!idMatches || !phoneMatches) continue;

      const slotRaw = cleanCell(row[colMap.planSlot]);
      const slot: PlanSlot =
        slotRaw === 'Plan 1' ||
        slotRaw === 'Plan 2' ||
        slotRaw === 'Plan 3' ||
        slotRaw === 'Plan 4'
          ? slotRaw
          : 'Plan 1';

      const trackingRaw = cleanCell(row[colMap.trackingMode]);
      const matchedPlan =
        plans.find((p) => p.slot === slot) ??
        DEFAULT_PLANS.find((p) => p.slot === slot) ??
        DEFAULT_PLANS[0];

      const trackingMode: TrackingMode =
        trackingRaw === 'Sessions' || trackingRaw === 'Duration' || trackingRaw === 'Both'
          ? trackingRaw
          : matchedPlan.trackingMode;

      const sessionsUsed = Math.max(0, Number(cleanCell(row[colMap.sessionsUsed])) || 0);
      const sessionsTotal = Math.max(0, Number(cleanCell(row[colMap.sessionsTotal])) || 0);
      const sessionsRemaining = Math.max(0, sessionsTotal - sessionsUsed);

      const startDate = normalizeDateISO(row[colMap.startDate]);
      const expiryDate = normalizeDateISO(row[colMap.expiryDate]);
      const lastSessionDate = normalizeDateISO(row[colMap.lastSessionDate]);
      const daysRemaining = daysRemainingIST(expiryDate);

      // Strictly include ONLY active, non-expired memberships.
      if (daysRemaining !== null && daysRemaining < 0) continue;
      if (
        (trackingMode === 'Sessions' || trackingMode === 'Both') &&
        sessionsTotal > 0 &&
        sessionsRemaining <= 0
      ) {
        continue;
      }

      const membershipName = resolveDisplayMembershipName(
        cleanCell(row[colMap.planName]),
        slot,
        plans
      );

      const rawNote = matchedPlan.whatsappNote?.trim() ?? '';
      const benefitsNote = rawNote
        ? normalizeBenefitsNote(rawNote, membershipName)
        : trackingMode === 'Duration'
        ? `Unlimited sessions with your ${membershipName} membership until your validity end date.`
        : `${sessionsTotal} sessions included with your ${membershipName} membership.`;

      const cardPath = memberId ? `/card?id=${encodeURIComponent(memberId)}` : '/card';

      matchedCards.push({
        id: memberId,
        name: memberName,
        membershipName,
        trackingMode,
        sessionsUsed,
        sessionsTotal,
        sessionsRemaining,
        startDate,
        expiryDate,
        daysRemaining,
        lastSessionDate,
        venue: BRAND_VENUE,
        benefitsNote,
        maskedPhone: maskIndianPhone(rawMemberPhone),
        cardUrl: origin ? `${origin}${cardPath}` : cardPath,
      });
    }

    sendJson(res, 200, {
      configured: true,
      count: matchedCards.length,
      cards: matchedCards,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    let safeError = 'Unable to load membership card details right now. Please try again shortly.';
    if (msg.includes('(403)') || msg.toLowerCase().includes('permission')) {
      safeError =
        'Google Sheets denied access (403). Staff: share the connected Google Sheet as Viewer with the service account email.';
    } else if (msg.includes('(404)') || msg.toLowerCase().includes('not found')) {
      safeError =
        'Connected Google Sheet was not found (404). Staff: verify GOOGLE_SPREADSHEET_ID in Vercel and redeploy.';
    } else if (msg.toLowerCase().includes('authenticate')) {
      safeError =
        'Unable to authenticate with Google using GOOGLE_SERVICE_ACCOUNT_JSON. Staff: verify the key is active and redeploy.';
    }
    sendJson(res, 500, {
      configured: true,
      error: safeError,
      cards: [],
    });
  }
}
