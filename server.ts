import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';

type TrackingMode = 'Sessions' | 'Duration' | 'Both';
type PlanSlot = 'Plan 1' | 'Plan 2' | 'Plan 3' | 'Plan 4';
type DurationUnit = 'months' | 'days';

interface PlanConfig {
  slot: PlanSlot;
  name: string;
  trackingMode: TrackingMode;
  defaultSessions: number;
  durationValue: number;
  durationUnit: DurationUnit;
  whatsappNote: string;
}

interface ActiveMember {
  rowNumber: number;
  id: string;
  name: string;
  phone: string;
  planSlot: PlanSlot;
  planName: string;
  trackingMode: TrackingMode;
  sessionsUsed: number;
  sessionsTotal: number;
  startDate: string;
  expiryDate: string;
  lastSessionDate: string;
  notes: string;
}

interface ExpiredMember {
  rowNumber: number;
  id: string;
  name: string;
  phone: string;
  lastPlanName: string;
  sessionsCompleted: number;
  startDate: string;
  expiredOn: string;
  reason: string;
  notes: string;
}

interface SessionLogEntry {
  timestamp: string;
  memberId: string;
  memberName: string;
  planName: string;
  change: string;
  staffEmail: string;
}

interface WorkbookMeta {
  storageMode: 'google-sheets' | 'shared-server';
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  tabs: {
    activeTitle: string;
    expiredTitle: string;
    plansTitle: string;
    logTitle: string;
    sheetIds: Record<string, number>;
  };
}

interface LedgerPayload {
  meta: WorkbookMeta;
  activeMembers: ActiveMember[];
  expiredMembers: ExpiredMember[];
  plans: PlanConfig[];
  whatsappTemplate: string;
  expiryTemplate: string;
  followupEmail: string;
  recentLogs: SessionLogEntry[];
}

const DEFAULT_PLANS: PlanConfig[] = [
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

const DEFAULT_WHATSAPP_TEMPLATE =
  'Hi {name}, thank you for visiting Slide & Glide - Kids Play & Party Area, Nagarbhavi today! Here is your {plan} membership update: {balance_summary}. See you at your next session!';
const DEFAULT_EXPIRY_WHATSAPP_TEMPLATE =
  'Hi {name}, your {plan} membership (ID: {id}) at Slide & Glide - Kids Play & Party Area, Nagarbhavi ended on {expiry_date}. We would love to have you back—reply here to renew your membership!';
const DEFAULT_FOLLOWUP_EMAIL = 'tejas09.ravi@gmail.com';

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

function cleanCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  if (!str || NULL_TOKENS.has(str.toLowerCase())) return '';
  return str;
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
  return digits.slice(0, 10);
}

function formatPhoneWithPlus91(phone: unknown): string {
  const local = extractIndianLocalDigits(phone);
  if (!local) return '';
  if (local.length === 10) {
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return `+91 ${local}`;
}

function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function extractSpreadsheetId(raw: string): string {
  const cleaned = raw.trim().replace(/^["'`]+|["'`]+$/g, '').trim();
  const match = cleaned.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  const fileMatch = cleaned.match(/\/file\/d\/([a-zA-Z0-9-_]+)/);
  if (fileMatch?.[1]) return fileMatch[1];
  return cleaned;
}

// =========================================================================
// Google Service Account JWT Auth (In-memory token cache)
// =========================================================================

interface ServiceAccountCreds {
  client_email: string;
  private_key: string;
}

let cachedToken: { token: string; expiresAt: number } | null = null;

const DEFAULT_SPREADSHEET_ID = '1TN5fmIe-fw4O920s9I8uM-HOdvfEdyeOoND-bFX2iGc';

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
  candidates.push(unquoted.replace(/\r?\n/g, '\\n'));
  if (unquoted.includes('\\"')) {
    candidates.push(unquoted.replace(/\\"/g, '"'));
  }
  if (!unquoted.startsWith('{') && /^[A-Za-z0-9+/=\s_-]+$/.test(unquoted) && unquoted.length > 40) {
    try {
      const normalizedB64 = unquoted.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
      const decoded = Buffer.from(normalizedB64, 'base64').toString('utf8').trim();
      if (decoded.startsWith('{')) candidates.push(decoded);
    } catch {
      // ignore
    }
  }
  for (const candidate of candidates) {
    try {
      let parsed: unknown = JSON.parse(candidate);
      if (typeof parsed === 'string') parsed = JSON.parse(parsed);
      if (parsed && typeof parsed === 'object') return parsed as Partial<ServiceAccountCreds>;
    } catch {
      // try next candidate
    }
  }
  return null;
}

function getGoogleSheetsConfig(): {
  spreadsheetId: string;
  creds: ServiceAccountCreds;
} | null {
  const rawId = process.env.GOOGLE_SPREADSHEET_ID?.trim() || DEFAULT_SPREADSHEET_ID;
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim() ?? '';
  if (!rawId || !rawJson) return null;

  const spreadsheetId = extractSpreadsheetId(rawId);
  if (!spreadsheetId) return null;

  const parsed = tryParseCredsObject(rawJson);
  if (!parsed) return null;

  const clientEmail = typeof parsed.client_email === 'string' ? parsed.client_email.trim() : '';
  const privateKeyRaw = typeof parsed.private_key === 'string' ? parsed.private_key : '';
  if (!clientEmail || !privateKeyRaw.trim()) return null;

  const normalizedKey = privateKeyRaw
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n')
    .trim();
  if (!normalizedKey.includes('BEGIN PRIVATE KEY')) return null;

  return {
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
      scope: 'https://www.googleapis.com/auth/spreadsheets',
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
    const errText = await res.text().catch(() => '');
    throw new Error(`Service account token exchange failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in?: number };
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return cachedToken.token;
}

async function sheetsFetch<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    let msg = `Google Sheets API error (${res.status})`;
    try {
      const parsed = JSON.parse(body);
      if (parsed?.error?.message) msg = parsed.error.message;
    } catch {
      // ignore non-json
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

function findMatchingTabTitle(titles: string[], preferred: string, fallbackIndex: number): string {
  const exact = titles.find((t) => t.toLowerCase() === preferred.toLowerCase());
  if (exact) return exact;
  const keyword = preferred.split(' ')[0].toLowerCase();
  const partial = titles.find((t) => t.toLowerCase().includes(keyword));
  if (partial) return partial;
  return titles[fallbackIndex] ?? preferred;
}

async function loadGoogleSheetLedger(
  spreadsheetId: string,
  creds: ServiceAccountCreds
): Promise<LedgerPayload> {
  const token = await getServiceAccountToken(creds);
  const spreadsheet = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`,
    token
  );

  const existingTitles = spreadsheet.sheets.map((s) => s.properties.title);
  const sheetIds: Record<string, number> = {};
  for (const s of spreadsheet.sheets) {
    sheetIds[s.properties.title] = s.properties.sheetId;
  }

  const missingTabs: string[] = [];
  if (!existingTitles.some((t) => t.toLowerCase().includes('active'))) missingTabs.push('Active Members');
  if (!existingTitles.some((t) => t.toLowerCase().includes('expired'))) missingTabs.push('Expired Members');
  if (!existingTitles.some((t) => t.toLowerCase().includes('plan'))) missingTabs.push('Plans');
  if (!existingTitles.some((t) => t.toLowerCase().includes('log'))) missingTabs.push('Session Log');

  if (missingTabs.length > 0) {
    const addRes = await sheetsFetch<{
      replies: Array<{ addSheet?: { properties: { sheetId: number; title: string } } }>;
    }>(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`, token, {
      method: 'POST',
      body: JSON.stringify({
        requests: missingTabs.map((title) => ({
          addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } },
        })),
      }),
    });

    const headerPayloads: Array<{ range: string; values: (string | number)[][] }> = [];
    for (const reply of addRes.replies) {
      const props = reply.addSheet?.properties;
      if (!props) continue;
      existingTitles.push(props.title);
      sheetIds[props.title] = props.sheetId;
      if (props.title === 'Active Members') {
        headerPayloads.push({ range: "'Active Members'!A1:L1", values: [ACTIVE_HEADERS] });
      } else if (props.title === 'Expired Members') {
        headerPayloads.push({ range: "'Expired Members'!A1:I1", values: [EXPIRED_HEADERS] });
      } else if (props.title === 'Plans') {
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
      } else if (props.title === 'Session Log') {
        headerPayloads.push({ range: "'Session Log'!A1:F1", values: [LOG_HEADERS] });
      }
    }

    if (headerPayloads.length > 0) {
      await sheetsFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
        token,
        {
          method: 'POST',
          body: JSON.stringify({ valueInputOption: 'RAW', data: headerPayloads }),
        }
      );
    }
  }

  const activeTitle = findMatchingTabTitle(existingTitles, 'Active Members', 0);
  const expiredTitle = findMatchingTabTitle(existingTitles, 'Expired Members', 1);
  const plansTitle = findMatchingTabTitle(existingTitles, 'Plans', 2);
  const logTitle = findMatchingTabTitle(existingTitles, 'Session Log', 3);

  const ranges = [
    `'${activeTitle}'!A2:L`,
    `'${expiredTitle}'!A2:I`,
    `'${plansTitle}'!A2:F`,
    `'${logTitle}'!A2:F`,
  ]
    .map((r) => `ranges=${encodeURIComponent(r)}`)
    .join('&');

  const batchData = await sheetsFetch<{
    valueRanges: Array<{ values?: unknown[][] }>;
  }>(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchGet?${ranges}`, token);

  const activeRows = batchData.valueRanges[0]?.values ?? [];
  const expiredRows = batchData.valueRanges[1]?.values ?? [];
  const planRows = batchData.valueRanges[2]?.values ?? [];
  const logRows = batchData.valueRanges[3]?.values ?? [];

  const activeMembers: ActiveMember[] = activeRows
    .map((row, index) => {
      const id = cleanCell(row[0]);
      const name = cleanCell(row[1]);
      if (!id && !name) return null;
      const trackingRaw = cleanCell(row[5]) as TrackingMode;
      const slotRaw = cleanCell(row[3]);
      const slot = (['Plan 1', 'Plan 2', 'Plan 3', 'Plan 4'].includes(slotRaw)
        ? slotRaw
        : 'Plan 1') as PlanSlot;

      return {
        rowNumber: index + 2,
        id: id || `SG-${index + 101}`,
        name,
        phone: formatPhoneWithPlus91(row[2]),
        planSlot: slot,
        planName: cleanCell(row[4]) || slot,
        trackingMode: ['Sessions', 'Duration', 'Both'].includes(trackingRaw)
          ? trackingRaw
          : 'Duration',
        sessionsUsed: Number(row[6] ?? 0) || 0,
        sessionsTotal: Number(row[7] ?? 0) || 0,
        startDate: cleanCell(row[8]),
        expiryDate: cleanCell(row[9]),
        lastSessionDate: cleanCell(row[10]),
        notes: cleanCell(row[11]),
      } satisfies ActiveMember;
    })
    .filter((item): item is ActiveMember => item !== null);

  const expiredMembers: ExpiredMember[] = expiredRows
    .map((row, index) => {
      const id = cleanCell(row[0]);
      const name = cleanCell(row[1]);
      if (!id && !name) return null;
      return {
        rowNumber: index + 2,
        id: id || `SG-${index + 101}`,
        name,
        phone: formatPhoneWithPlus91(row[2]),
        lastPlanName: cleanCell(row[3]),
        sessionsCompleted: Number(row[4] ?? 0) || 0,
        startDate: cleanCell(row[5]),
        expiredOn: cleanCell(row[6]),
        reason: cleanCell(row[7]) || 'Expired',
        notes: cleanCell(row[8]),
      } satisfies ExpiredMember;
    })
    .filter((item): item is ExpiredMember => item !== null);

  let whatsappTemplate = DEFAULT_WHATSAPP_TEMPLATE;
  let expiryTemplate = DEFAULT_EXPIRY_WHATSAPP_TEMPLATE;
  let followupEmail = DEFAULT_FOLLOWUP_EMAIL;

  const parsedPlans: PlanConfig[] = DEFAULT_PLANS.map((fallback) => {
    const match = planRows.find((r) => cleanCell(r[0]) === fallback.slot);
    if (!match) return fallback;
    const mode = cleanCell(match[2]) as TrackingMode;
    const parsedDuration = parseDurationSpec(cleanCell(match[4]), fallback);
    return {
      slot: fallback.slot,
      name: cleanCell(match[1]) || fallback.name,
      trackingMode: ['Sessions', 'Duration', 'Both'].includes(mode)
        ? mode
        : fallback.trackingMode,
      defaultSessions: Number(match[3] ?? fallback.defaultSessions) || 0,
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

  const recentLogs: SessionLogEntry[] = logRows
    .filter((r) => cleanCell(r[0]) || cleanCell(r[2]))
    .slice(-25)
    .reverse()
    .map((r) => ({
      timestamp: cleanCell(r[0]),
      memberId: cleanCell(r[1]),
      memberName: cleanCell(r[2]),
      planName: cleanCell(r[3]),
      change: cleanCell(r[4]),
      staffEmail: cleanCell(r[5]) || 'Staff',
    }));

  return {
    meta: {
      storageMode: 'google-sheets',
      spreadsheetId: spreadsheet.spreadsheetId,
      title: spreadsheet.properties.title,
      spreadsheetUrl: spreadsheet.spreadsheetUrl,
      tabs: {
        activeTitle,
        expiredTitle,
        plansTitle,
        logTitle,
        sheetIds,
      },
    },
    activeMembers,
    expiredMembers,
    plans: parsedPlans,
    whatsappTemplate,
    expiryTemplate,
    followupEmail,
    recentLogs,
  };
}

// =========================================================================
// Shared Server Ledger Fallback (when Google Service Account isn't set yet)
// =========================================================================

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LEDGER_FILE = path.resolve(DATA_DIR, 'ledger.json');

function createInitialLocalLedger(): LedgerPayload {
  return {
    meta: {
      storageMode: 'shared-server',
      spreadsheetId: 'shared-server-ledger',
      title: 'Slide & Glide Shared Ledger',
      spreadsheetUrl: '',
      tabs: {
        activeTitle: 'Active Members',
        expiredTitle: 'Expired Members',
        plansTitle: 'Plans',
        logTitle: 'Session Log',
        sheetIds: {
          'Active Members': 0,
          'Expired Members': 1,
          Plans: 2,
          'Session Log': 3,
        },
      },
    },
    activeMembers: [],
    expiredMembers: [],
    plans: DEFAULT_PLANS,
    whatsappTemplate: DEFAULT_WHATSAPP_TEMPLATE,
    expiryTemplate: DEFAULT_EXPIRY_WHATSAPP_TEMPLATE,
    followupEmail: DEFAULT_FOLLOWUP_EMAIL,
    recentLogs: [],
  };
}

function renumberLocalRows(ledger: LedgerPayload): LedgerPayload {
  ledger.activeMembers = ledger.activeMembers.map((m, i) => ({
    ...m,
    rowNumber: i + 2,
    phone: formatPhoneWithPlus91(m.phone),
  }));
  ledger.expiredMembers = ledger.expiredMembers.map((m, i) => ({
    ...m,
    rowNumber: i + 2,
    phone: formatPhoneWithPlus91(m.phone),
  }));
  return ledger;
}

function readLocalLedger(): LedgerPayload {
  if (!LEDGER_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid ledger file path.');
  }
  if (!fs.existsSync(LEDGER_FILE)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const initial = createInitialLocalLedger();
    fs.writeFileSync(LEDGER_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  const raw = fs.readFileSync(LEDGER_FILE, 'utf-8');
  const parsed = JSON.parse(raw) as LedgerPayload;
  return renumberLocalRows(parsed);
}

function writeLocalLedger(ledger: LedgerPayload): void {
  if (!LEDGER_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid ledger file path.');
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const normalized = renumberLocalRows(ledger);
  fs.writeFileSync(LEDGER_FILE, JSON.stringify(normalized, null, 2), 'utf-8');
}

// =========================================================================
// Request Validation Helpers
// =========================================================================

function validateActiveMemberInput(body: unknown): Omit<ActiveMember, 'rowNumber'> {
  if (!body || typeof body !== 'object') {
    throw new Error('Invalid member payload.');
  }
  const b = body as Record<string, unknown>;
  const id = cleanCell(b.id);
  const name = cleanCell(b.name);
  const phone = formatPhoneWithPlus91(b.phone);
  const planSlotRaw = cleanCell(b.planSlot);
  const planSlot = (['Plan 1', 'Plan 2', 'Plan 3', 'Plan 4'].includes(planSlotRaw)
    ? planSlotRaw
    : 'Plan 1') as PlanSlot;
  const planName = cleanCell(b.planName) || planSlot;
  const trackingRaw = cleanCell(b.trackingMode);
  const trackingMode = (['Sessions', 'Duration', 'Both'].includes(trackingRaw)
    ? trackingRaw
    : 'Duration') as TrackingMode;
  const startDate = cleanCell(b.startDate);
  const expiryDate = cleanCell(b.expiryDate);

  if (!id) throw new Error('Member ID is required.');
  if (!name) throw new Error('Full name is required.');
  if (extractIndianLocalDigits(phone).length !== 10) {
    throw new Error('A valid 10-digit +91 WhatsApp phone number is required.');
  }
  if (!startDate || !expiryDate) {
    throw new Error('Start date and End date are required.');
  }

  return {
    id,
    name,
    phone,
    planSlot,
    planName,
    trackingMode,
    sessionsUsed: Math.max(0, Number(b.sessionsUsed ?? 0) || 0),
    sessionsTotal: Math.max(0, Number(b.sessionsTotal ?? 0) || 0),
    startDate,
    expiryDate,
    lastSessionDate: cleanCell(b.lastSessionDate),
    notes: cleanCell(b.notes),
  };
}

// =========================================================================
// Express Application & Routes
// =========================================================================

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const BRAND_VENUE = 'Slide & Glide - Kids Play & Party Area, Nagarbhavi';

  const quoteSheetTitle = (title: string): string => `'${title.replace(/'/g, "''")}'`;

  const normalizeCardDateISO = (raw: unknown): string => {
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
      return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(
        parsed.getDate()
      ).padStart(2, '0')}`;
    }
    return str;
  };

  const todayIST = (): string => {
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
  };

  const daysRemainingISTServer = (expiryISO: string): number | null => {
    const normalized = normalizeCardDateISO(expiryISO);
    if (!normalized || !/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return null;
    const expiry = new Date(`${normalized}T00:00:00Z`);
    if (Number.isNaN(expiry.getTime())) return null;
    const today = new Date(`${todayIST()}T00:00:00Z`);
    return Math.round((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  };

  const maskIndianPhoneServer = (phone: unknown): string => {
    const local = extractIndianLocalDigits(phone);
    if (local.length === 10) return `+91 ••••• ${local.slice(5)}`;
    if (local.length >= 4) return `+91 •••• ${local.slice(-4)}`;
    return '';
  };

  const isGenericPlanLabelServer = (value: string): boolean => {
    const t = value.trim().toLowerCase();
    if (!t) return true;
    return (
      /^plan\s*[1-4]$/.test(t) ||
      /^month(ly)?(\s+plan)?$/.test(t) ||
      /^1\s*month(\s+plan)?$/.test(t) ||
      t === 'plan'
    );
  };

  const resolveDisplayMembershipNameServer = (
    rawName: string,
    slot: PlanSlot | undefined,
    plans: PlanConfig[]
  ): string => {
    const cleaned = rawName.trim();
    if (cleaned && !isGenericPlanLabelServer(cleaned)) {
      const bySlot = plans.find((p) => p.slot.toLowerCase() === cleaned.toLowerCase());
      if (bySlot && !isGenericPlanLabelServer(bySlot.name)) return bySlot.name;
      return cleaned;
    }
    if (slot) {
      const matched = plans.find((p) => p.slot === slot);
      if (matched && !isGenericPlanLabelServer(matched.name)) return matched.name;
      const fallback = DEFAULT_PLANS.find((p) => p.slot === slot);
      if (fallback) return fallback.name;
    }
    return 'Lite';
  };

  const normalizeBenefitsNoteServer = (text: string, membershipName: string): string =>
    text
      .replace(/\bPlan\s*1\b/gi, 'Lite')
      .replace(/\bPlan\s*2\b/gi, 'Standard')
      .replace(/\bPlan\s*3\b/gi, 'Plus')
      .replace(/\bPlan\s*4\b/gi, 'Premier')
      .replace(/\b1\s*month\s+plan\b/gi, `${membershipName} membership`)
      .replace(/\bmonthly\s+plan\b/gi, `${membershipName} membership`)
      .replace(/\bplan\b/gi, 'membership')
      .replace(/Slide\s*&\s*Glide(?!\s*-\s*Kids\s+Play)/gi, BRAND_VENUE)
      .trim();

  const resolveActiveColMapServer = (headers: string[]): Record<string, number> => {
    const norm = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const find = (patterns: RegExp[], fallback: number): number => {
      const idx = norm.findIndex((h) => h && patterns.some((p) => p.test(h)));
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
  };

  const inferPhoneColServer = (rows: unknown[][], defaultIdx: number): number => {
    const maxCols = rows.reduce((max, r) => Math.max(max, r.length), 0);
    if (maxCols === 0) return defaultIdx;
    const sample = rows.slice(0, 25);
    const countHits = (colIdx: number): number => {
      let hits = 0;
      for (const r of sample) {
        const d = extractIndianLocalDigits(r[colIdx]);
        if (d.length === 10 && /^[6-9]/.test(d)) hits += 1;
      }
      return hits;
    };
    if (countHits(defaultIdx) > 0) return defaultIdx;
    let bestCol = defaultIdx;
    let bestHits = 0;
    for (let c = 0; c < maxCols; c++) {
      const h = countHits(c);
      if (h > bestHits) {
        bestHits = h;
        bestCol = c;
      }
    }
    return bestHits > 0 ? bestCol : defaultIdx;
  };

  const buildCardOrigin = (req: Request): string => {
    const protoHeader = String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim();
    const hostHeader = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '')
      .split(',')[0]
      .trim();
    if (!hostHeader || !/^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(hostHeader)) return '';
    const proto = protoHeader === 'https' || protoHeader === 'http' ? protoHeader : req.protocol || 'http';
    return `${proto}://${hostHeader}`;
  };

  const handlePublicCardsLookup = async (
    req: Request,
    res: Response,
    rawIdInput: string,
    rawPhoneInput: string
  ) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const rawId = rawIdInput.trim();
    const rawPhone = rawPhoneInput.trim();

    if (rawId.length > 40) {
      res.status(400).json({
        configured: true,
        error: 'Membership ID must be 40 characters or fewer.',
        cards: [],
      });
      return;
    }

    if (rawPhone.length > 25) {
      res.status(400).json({
        configured: true,
        error: 'Phone number must be 25 characters or fewer.',
        cards: [],
      });
      return;
    }

    const queryId = rawId.toLowerCase();
    const queryPhoneDigits = rawPhone ? extractIndianLocalDigits(rawPhone) : '';

    if (!queryId && !rawPhone) {
      res.status(400).json({
        configured: true,
        error: 'Please provide a membership ID (?id=...) or 10-digit phone number (?phone=...).',
        cards: [],
      });
      return;
    }

    if (rawPhone && queryPhoneDigits.length !== 10) {
      res.status(400).json({
        configured: true,
        error: 'Please enter a valid 10-digit Indian mobile number.',
        cards: [],
      });
      return;
    }

    const origin = buildCardOrigin(req);

    const buildPublicCard = (
      member: Omit<ActiveMember, 'rowNumber' | 'notes'>,
      plans: PlanConfig[]
    ) => {
      const daysRemaining = daysRemainingISTServer(member.expiryDate);
      const sessionsRemaining = Math.max(0, member.sessionsTotal - member.sessionsUsed);
      if (daysRemaining !== null && daysRemaining < 0) return null;
      if (
        (member.trackingMode === 'Sessions' || member.trackingMode === 'Both') &&
        member.sessionsTotal > 0 &&
        sessionsRemaining <= 0
      ) {
        return null;
      }

      const membershipName = resolveDisplayMembershipNameServer(
        member.planName,
        member.planSlot,
        plans
      );
      const matchedPlan =
        plans.find((p) => p.slot === member.planSlot) ??
        DEFAULT_PLANS.find((p) => p.slot === member.planSlot) ??
        DEFAULT_PLANS[0];
      const rawNote = matchedPlan.whatsappNote?.trim() ?? '';
      const benefitsNote = rawNote
        ? normalizeBenefitsNoteServer(rawNote, membershipName)
        : member.trackingMode === 'Duration'
        ? `Unlimited sessions with your ${membershipName} membership until your validity end date.`
        : `${member.sessionsTotal} sessions included with your ${membershipName} membership.`;

      const cardPath = member.id ? `/card?id=${encodeURIComponent(member.id)}` : '/card';

      return {
        id: member.id,
        name: member.name,
        membershipName,
        trackingMode: member.trackingMode,
        sessionsUsed: member.sessionsUsed,
        sessionsTotal: member.sessionsTotal,
        sessionsRemaining,
        startDate: normalizeCardDateISO(member.startDate),
        expiryDate: normalizeCardDateISO(member.expiryDate),
        daysRemaining,
        lastSessionDate: normalizeCardDateISO(member.lastSessionDate),
        venue: BRAND_VENUE,
        benefitsNote,
        maskedPhone: maskIndianPhoneServer(member.phone),
        cardUrl: origin ? `${origin}${cardPath}` : cardPath,
      };
    };

    try {
      const cfg = getGoogleSheetsConfig();
      if (cfg) {
        const token = await getServiceAccountToken(cfg.creds);
        const spreadsheet = await sheetsFetch<{
          sheets: Array<{ properties: { title: string } }>;
        }>(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
            cfg.spreadsheetId
          )}?fields=sheets.properties.title`,
          token
        );

        const titles = spreadsheet.sheets.map((s) => s.properties.title);
        const activeTitle = findMatchingTabTitle(titles, 'Active Members', 0);
        const plansTitle = findMatchingTabTitle(titles, 'Plans', 2);

        const ranges = [`${quoteSheetTitle(activeTitle)}`, `${quoteSheetTitle(plansTitle)}!A2:F`]
          .map((r) => `ranges=${encodeURIComponent(r)}`)
          .join('&');

        const batchData = await sheetsFetch<{
          valueRanges: Array<{ values?: unknown[][] }>;
        }>(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
            cfg.spreadsheetId
          )}/values:batchGet?${ranges}`,
          token
        );

        const activeAllRows = batchData.valueRanges[0]?.values ?? [];
        const planRows = batchData.valueRanges[1]?.values ?? [];

        const parsedPlans: PlanConfig[] = DEFAULT_PLANS.map((fallback, idx) => {
          const row = planRows[idx];
          if (!row) return fallback;
          const rawName = cleanCell(row[1]);
          const rawMode = cleanCell(row[2]);
          const mode: TrackingMode =
            rawMode === 'Sessions' || rawMode === 'Duration' || rawMode === 'Both'
              ? rawMode
              : fallback.trackingMode;
          const defaultSessions = Number(row[3] ?? fallback.defaultSessions);
          return {
            ...fallback,
            name: rawName && !isGenericPlanLabelServer(rawName) ? rawName : fallback.name,
            trackingMode: mode,
            defaultSessions: Number.isFinite(defaultSessions)
              ? Math.max(0, defaultSessions)
              : fallback.defaultSessions,
            whatsappNote: cleanCell(row[5]) || fallback.whatsappNote,
          };
        });

        const headerRow = (activeAllRows[0] ?? []).map((cell) => cleanCell(cell));
        const dataRows = activeAllRows.slice(1);
        const colMap = resolveActiveColMapServer(headerRow);
        const phoneColIdx = inferPhoneColServer(dataRows, colMap.phone);

        const matchedCards = [];
        for (const row of dataRows) {
          const id = cleanCell(row[colMap.id]);
          const name = cleanCell(row[colMap.name]);
          if (!id && !name) continue;
          const rawMemberPhone = row[phoneColIdx];
          const phoneDigits = extractIndianLocalDigits(rawMemberPhone);
          const idMatches = queryId ? id.toLowerCase() === queryId : true;
          const phoneMatches = queryPhoneDigits ? phoneDigits === queryPhoneDigits : true;
          if (!idMatches || !phoneMatches) continue;

          const slotRaw = cleanCell(row[colMap.planSlot]);
          const slot: PlanSlot =
            slotRaw === 'Plan 1' ||
            slotRaw === 'Plan 2' ||
            slotRaw === 'Plan 3' ||
            slotRaw === 'Plan 4'
              ? slotRaw
              : 'Plan 1';
          const matchedPlan = parsedPlans.find((p) => p.slot === slot) ?? DEFAULT_PLANS[0];
          const trackingRaw = cleanCell(row[colMap.trackingMode]);
          const trackingMode: TrackingMode =
            trackingRaw === 'Sessions' || trackingRaw === 'Duration' || trackingRaw === 'Both'
              ? trackingRaw
              : matchedPlan.trackingMode;

          const card = buildPublicCard(
            {
              id,
              name,
              phone: String(rawMemberPhone ?? ''),
              planSlot: slot,
              planName: cleanCell(row[colMap.planName]),
              trackingMode,
              sessionsUsed: Math.max(0, Number(cleanCell(row[colMap.sessionsUsed])) || 0),
              sessionsTotal: Math.max(0, Number(cleanCell(row[colMap.sessionsTotal])) || 0),
              startDate: cleanCell(row[colMap.startDate]),
              expiryDate: cleanCell(row[colMap.expiryDate]),
              lastSessionDate: cleanCell(row[colMap.lastSessionDate]),
            },
            parsedPlans
          );
          if (card) matchedCards.push(card);
        }

        res.status(200).json({
          configured: true,
          count: matchedCards.length,
          cards: matchedCards,
        });
        return;
      }

      const ledger = readLocalLedger();
      if (ledger.activeMembers.length === 0) {
        res.status(503).json({
          configured: false,
          error:
            'Live digital card lookup is not configured yet. Please add GOOGLE_SPREADSHEET_ID and GOOGLE_SERVICE_ACCOUNT_JSON to the server environment.',
          cards: [],
        });
        return;
      }

      const matchedCards = [];
      for (const m of ledger.activeMembers) {
        const phoneDigits = extractIndianLocalDigits(m.phone);
        const idMatches = queryId ? m.id.toLowerCase() === queryId : true;
        const phoneMatches = queryPhoneDigits ? phoneDigits === queryPhoneDigits : true;
        if (!idMatches || !phoneMatches) continue;
        const card = buildPublicCard(m, ledger.plans);
        if (card) matchedCards.push(card);
      }

      res.status(200).json({
        configured: true,
        count: matchedCards.length,
        cards: matchedCards,
      });
    } catch {
      res.status(500).json({
        configured: true,
        error: 'Unable to load membership card details right now. Please try again shortly.',
        cards: [],
      });
    }
  };

  app.get('/api/cards', async (req: Request, res: Response) => {
    const rawId = typeof req.query.id === 'string' ? req.query.id : '';
    const rawPhone = typeof req.query.phone === 'string' ? req.query.phone : '';
    await handlePublicCardsLookup(req, res, rawId, rawPhone);
  });

  app.get('/api/cards/:id', async (req: Request, res: Response) => {
    const rawId = typeof req.params.id === 'string' ? req.params.id : '';
    const rawPhone = typeof req.query.phone === 'string' ? req.query.phone : '';
    await handlePublicCardsLookup(req, res, rawId, rawPhone);
  });

  app.get('/api/ledger', async (_req: Request, res: Response) => {
    try {
      const cfg = getGoogleSheetsConfig();
      if (cfg) {
        const data = await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds);
        res.json(data);
        return;
      }
      res.json(readLocalLedger());
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to load membership ledger.',
      });
    }
  });

  app.post('/api/members', async (req: Request, res: Response) => {
    try {
      const member = validateActiveMemberInput(req.body);
      const cfg = getGoogleSheetsConfig();

      if (cfg) {
        const current = await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds);
        const token = await getServiceAccountToken(cfg.creds);
        const range = encodeURIComponent(`'${current.meta.tabs.activeTitle}'!A:L`);
        await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.spreadsheetId)}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
          token,
          {
            method: 'POST',
            body: JSON.stringify({
              values: [
                [
                  member.id,
                  member.name,
                  member.phone,
                  member.planSlot,
                  member.planName,
                  member.trackingMode,
                  member.sessionsUsed,
                  member.sessionsTotal,
                  member.startDate,
                  member.expiryDate,
                  member.lastSessionDate,
                  member.notes,
                ],
              ],
            }),
          }
        );
        res.json(await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds));
        return;
      }

      const ledger = readLocalLedger();
      ledger.activeMembers.push({ ...member, rowNumber: ledger.activeMembers.length + 2 });
      writeLocalLedger(ledger);
      res.json(readLocalLedger());
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to add active member.',
      });
    }
  });

  app.put('/api/members/:rowNumber', async (req: Request, res: Response) => {
    try {
      const rowNumber = Number(req.params.rowNumber);
      if (!Number.isInteger(rowNumber) || rowNumber < 2) {
        throw new Error('Invalid row number.');
      }
      const member = validateActiveMemberInput(req.body);
      const cfg = getGoogleSheetsConfig();

      if (cfg) {
        const current = await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds);
        const token = await getServiceAccountToken(cfg.creds);
        const range = encodeURIComponent(
          `'${current.meta.tabs.activeTitle}'!A${rowNumber}:L${rowNumber}`
        );
        await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.spreadsheetId)}/values/${range}?valueInputOption=RAW`,
          token,
          {
            method: 'PUT',
            body: JSON.stringify({
              values: [
                [
                  member.id,
                  member.name,
                  member.phone,
                  member.planSlot,
                  member.planName,
                  member.trackingMode,
                  member.sessionsUsed,
                  member.sessionsTotal,
                  member.startDate,
                  member.expiryDate,
                  member.lastSessionDate,
                  member.notes,
                ],
              ],
            }),
          }
        );
        res.json(await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds));
        return;
      }

      const ledger = readLocalLedger();
      const idx = ledger.activeMembers.findIndex((m) => m.rowNumber === rowNumber);
      if (idx === -1) throw new Error('Active member row not found.');
      ledger.activeMembers[idx] = { ...member, rowNumber };
      writeLocalLedger(ledger);
      res.json(readLocalLedger());
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to update active member.',
      });
    }
  });

  app.post('/api/members/log-session', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const rowNumber = Number(body.rowNumber);
      const sessionsToLog = Math.max(0.5, Number(body.sessionsToLog ?? 1) || 1);
      const staffName = cleanCell(body.staffEmail) || 'Staff Desk';

      if (!Number.isInteger(rowNumber) || rowNumber < 2) {
        throw new Error('Invalid member row number.');
      }

      const cfg = getGoogleSheetsConfig();
      if (cfg) {
        const current = await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds);
        const target = current.activeMembers.find((m) => m.rowNumber === rowNumber);
        if (!target) throw new Error('Member row not found in Active Members.');

        const nextUsed = Math.round((target.sessionsUsed + sessionsToLog) * 100) / 100;
        const updatedMember: ActiveMember = {
          ...target,
          sessionsUsed: nextUsed,
          lastSessionDate: todayISO(),
        };

        const token = await getServiceAccountToken(cfg.creds);
        const activeRange = encodeURIComponent(
          `'${current.meta.tabs.activeTitle}'!A${rowNumber}:L${rowNumber}`
        );
        await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.spreadsheetId)}/values/${activeRange}?valueInputOption=RAW`,
          token,
          {
            method: 'PUT',
            body: JSON.stringify({
              values: [
                [
                  updatedMember.id,
                  updatedMember.name,
                  updatedMember.phone,
                  updatedMember.planSlot,
                  updatedMember.planName,
                  updatedMember.trackingMode,
                  updatedMember.sessionsUsed,
                  updatedMember.sessionsTotal,
                  updatedMember.startDate,
                  updatedMember.expiryDate,
                  updatedMember.lastSessionDate,
                  updatedMember.notes,
                ],
              ],
            }),
          }
        );

        const beforeLeft = Math.max(
          0,
          Math.round((target.sessionsTotal - target.sessionsUsed) * 100) / 100
        );
        const afterLeft = Math.max(
          0,
          Math.round((updatedMember.sessionsTotal - updatedMember.sessionsUsed) * 100) / 100
        );
        const changeSummary =
          target.trackingMode === 'Duration'
            ? `Logged ${sessionsToLog} hr${sessionsToLog === 1 ? '' : 's'} (total ${updatedMember.sessionsUsed} hrs)`
            : `Used ${sessionsToLog} hr${sessionsToLog === 1 ? '' : 's'} (${beforeLeft} -> ${afterLeft} hrs left)`;

        const logRange = encodeURIComponent(`'${current.meta.tabs.logTitle}'!A:F`);
        await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.spreadsheetId)}/values/${logRange}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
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
                  target.id,
                  target.name,
                  target.planName,
                  changeSummary,
                  staffName,
                ],
              ],
            }),
          }
        );

        const refreshed = await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds);
        res.json({ ledger: refreshed, updatedMember });
        return;
      }

      const ledger = readLocalLedger();
      const idx = ledger.activeMembers.findIndex((m) => m.rowNumber === rowNumber);
      if (idx === -1) throw new Error('Member not found.');
      const target = ledger.activeMembers[idx];
      const nextUsed = Math.round((target.sessionsUsed + sessionsToLog) * 100) / 100;
      const updatedMember: ActiveMember = {
        ...target,
        sessionsUsed: nextUsed,
        lastSessionDate: todayISO(),
      };
      ledger.activeMembers[idx] = updatedMember;

      const beforeLeft = Math.max(
        0,
        Math.round((target.sessionsTotal - target.sessionsUsed) * 100) / 100
      );
      const afterLeft = Math.max(
        0,
        Math.round((updatedMember.sessionsTotal - updatedMember.sessionsUsed) * 100) / 100
      );
      const changeSummary =
        target.trackingMode === 'Duration'
          ? `Logged ${sessionsToLog} hr${sessionsToLog === 1 ? '' : 's'} (total ${updatedMember.sessionsUsed} hrs)`
          : `Used ${sessionsToLog} hr${sessionsToLog === 1 ? '' : 's'} (${beforeLeft} -> ${afterLeft} hrs left)`;

      ledger.recentLogs.unshift({
        timestamp: new Date().toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        }),
        memberId: target.id,
        memberName: target.name,
        planName: target.planName,
        change: changeSummary,
        staffEmail: staffName,
      });
      ledger.recentLogs = ledger.recentLogs.slice(0, 25);
      writeLocalLedger(ledger);
      res.json({ ledger: readLocalLedger(), updatedMember });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to log session.',
      });
    }
  });

  app.post('/api/members/expire', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        items?: Array<{ rowNumber: number; reason?: string }>;
      };
      const items = Array.isArray(body?.items) ? body.items : [];
      if (items.length === 0) throw new Error('No members selected to expire.');

      const today = todayISO();
      const cfg = getGoogleSheetsConfig();

      if (cfg) {
        const current = await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds);
        const token = await getServiceAccountToken(cfg.creds);
        const activeSheetId = current.meta.tabs.sheetIds[current.meta.tabs.activeTitle];
        if (typeof activeSheetId !== 'number') {
          throw new Error('Could not locate Active Members sheet ID.');
        }

        const matched = items
          .map((it) => {
            const m = current.activeMembers.find((a) => a.rowNumber === Number(it.rowNumber));
            if (!m) return null;
            return { member: m, reason: cleanCell(it.reason) || 'End Date Reached' };
          })
          .filter((x): x is { member: ActiveMember; reason: string } => x !== null);

        if (matched.length === 0) throw new Error('Selected member rows were not found.');

        const rowsToAppend = matched.map(({ member, reason }) => [
          member.id,
          member.name,
          formatPhoneWithPlus91(member.phone),
          member.planName,
          member.sessionsUsed,
          member.startDate,
          today,
          reason,
          member.notes,
        ]);

        const expiredRange = encodeURIComponent(`'${current.meta.tabs.expiredTitle}'!A:I`);
        await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.spreadsheetId)}/values/${expiredRange}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
          token,
          {
            method: 'POST',
            body: JSON.stringify({ values: rowsToAppend }),
          }
        );

        const sortedDesc = [...matched].sort((a, b) => b.member.rowNumber - a.member.rowNumber);
        await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.spreadsheetId)}:batchUpdate`,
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

        const movedMembers: ExpiredMember[] = matched.map(({ member, reason }, i) => ({
          rowNumber: i + 2,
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

        const refreshed = await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds);
        res.json({ ledger: refreshed, movedMembers });
        return;
      }

      const ledger = readLocalLedger();
      const rowSet = new Set(items.map((i) => Number(i.rowNumber)));
      const reasonMap = new Map(
        items.map((i) => [Number(i.rowNumber), cleanCell(i.reason) || 'End Date Reached'])
      );
      const moving = ledger.activeMembers.filter((m) => rowSet.has(m.rowNumber));
      if (moving.length === 0) throw new Error('Selected member rows were not found.');

      const movedMembers: ExpiredMember[] = moving.map((m, idx) => ({
        rowNumber: ledger.expiredMembers.length + idx + 2,
        id: m.id,
        name: m.name,
        phone: formatPhoneWithPlus91(m.phone),
        lastPlanName: m.planName,
        sessionsCompleted: m.sessionsUsed,
        startDate: m.startDate,
        expiredOn: today,
        reason: reasonMap.get(m.rowNumber) ?? 'End Date Reached',
        notes: m.notes,
      }));

      ledger.activeMembers = ledger.activeMembers.filter((m) => !rowSet.has(m.rowNumber));
      ledger.expiredMembers.push(...movedMembers);
      writeLocalLedger(ledger);
      res.json({ ledger: readLocalLedger(), movedMembers });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to move member to expired.',
      });
    }
  });

  app.post('/api/members/renew', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        expiredRowNumber?: number;
        newMember?: unknown;
      };
      const expiredRowNumber = Number(body.expiredRowNumber);
      if (!Number.isInteger(expiredRowNumber) || expiredRowNumber < 2) {
        throw new Error('Invalid expired member row number.');
      }
      const newActive = validateActiveMemberInput(body.newMember);
      const cfg = getGoogleSheetsConfig();

      if (cfg) {
        const current = await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds);
        const token = await getServiceAccountToken(cfg.creds);
        const expiredSheetId = current.meta.tabs.sheetIds[current.meta.tabs.expiredTitle];
        if (typeof expiredSheetId !== 'number') {
          throw new Error('Could not locate Expired Members sheet ID.');
        }

        const activeRange = encodeURIComponent(`'${current.meta.tabs.activeTitle}'!A:L`);
        await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.spreadsheetId)}/values/${activeRange}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
          token,
          {
            method: 'POST',
            body: JSON.stringify({
              values: [
                [
                  newActive.id,
                  newActive.name,
                  newActive.phone,
                  newActive.planSlot,
                  newActive.planName,
                  newActive.trackingMode,
                  newActive.sessionsUsed,
                  newActive.sessionsTotal,
                  newActive.startDate,
                  newActive.expiryDate,
                  newActive.lastSessionDate,
                  newActive.notes,
                ],
              ],
            }),
          }
        );

        await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.spreadsheetId)}:batchUpdate`,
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
                      startIndex: expiredRowNumber - 1,
                      endIndex: expiredRowNumber,
                    },
                  },
                },
              ],
            }),
          }
        );

        res.json(await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds));
        return;
      }

      const ledger = readLocalLedger();
      ledger.expiredMembers = ledger.expiredMembers.filter(
        (m) => m.rowNumber !== expiredRowNumber
      );
      ledger.activeMembers.push({ ...newActive, rowNumber: ledger.activeMembers.length + 2 });
      writeLocalLedger(ledger);
      res.json(readLocalLedger());
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to renew membership.',
      });
    }
  });

  app.put('/api/expired/:rowNumber', async (req: Request, res: Response) => {
    try {
      const rowNumber = Number(req.params.rowNumber);
      if (!Number.isInteger(rowNumber) || rowNumber < 2) {
        throw new Error('Invalid expired row number.');
      }
      const b = req.body as Record<string, unknown>;
      const id = cleanCell(b.id);
      const name = cleanCell(b.name);
      const phone = formatPhoneWithPlus91(b.phone);
      const lastPlanName = cleanCell(b.lastPlanName);
      const startDate = cleanCell(b.startDate);
      const expiredOn = cleanCell(b.expiredOn);

      if (!id) throw new Error('Member ID is required.');
      if (!name) throw new Error('Full name is required.');
      if (extractIndianLocalDigits(phone).length !== 10) {
        throw new Error('A valid 10-digit +91 WhatsApp phone number is required.');
      }
      if (!lastPlanName || !startDate || !expiredOn) {
        throw new Error('Plan, start date, and expired date are required.');
      }

      const updated: ExpiredMember = {
        rowNumber,
        id,
        name,
        phone,
        lastPlanName,
        sessionsCompleted: Math.max(0, Number(b.sessionsCompleted ?? 0) || 0),
        startDate,
        expiredOn,
        reason: cleanCell(b.reason) || 'Expired',
        notes: cleanCell(b.notes),
      };

      const cfg = getGoogleSheetsConfig();
      if (cfg) {
        const current = await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds);
        const token = await getServiceAccountToken(cfg.creds);
        const range = encodeURIComponent(
          `'${current.meta.tabs.expiredTitle}'!A${rowNumber}:I${rowNumber}`
        );
        await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.spreadsheetId)}/values/${range}?valueInputOption=RAW`,
          token,
          {
            method: 'PUT',
            body: JSON.stringify({
              values: [
                [
                  updated.id,
                  updated.name,
                  updated.phone,
                  updated.lastPlanName,
                  updated.sessionsCompleted,
                  updated.startDate,
                  updated.expiredOn,
                  updated.reason,
                  updated.notes,
                ],
              ],
            }),
          }
        );
        res.json(await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds));
        return;
      }

      const ledger = readLocalLedger();
      const idx = ledger.expiredMembers.findIndex((m) => m.rowNumber === rowNumber);
      if (idx === -1) throw new Error('Expired member row not found.');
      ledger.expiredMembers[idx] = updated;
      writeLocalLedger(ledger);
      res.json(readLocalLedger());
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to update expired entry.',
      });
    }
  });

  app.put('/api/plans', async (req: Request, res: Response) => {
    try {
      const b = req.body as {
        plans?: PlanConfig[];
        whatsappTemplate?: string;
        expiryTemplate?: string;
        followupEmail?: string;
      };
      if (!Array.isArray(b.plans) || b.plans.length !== 4) {
        throw new Error('Exactly 4 plan configurations are required.');
      }
      const nextPlans: PlanConfig[] = b.plans.map((p, idx) => ({
        slot: (`Plan ${idx + 1}`) as PlanSlot,
        name: cleanCell(p.name) || DEFAULT_PLANS[idx].name,
        trackingMode: ['Sessions', 'Duration', 'Both'].includes(p.trackingMode)
          ? p.trackingMode
          : DEFAULT_PLANS[idx].trackingMode,
        defaultSessions: Math.max(0, Number(p.defaultSessions) || 0),
        durationValue: Math.max(0, Number(p.durationValue) || 0),
        durationUnit: p.durationUnit === 'months' ? 'months' : 'days',
        whatsappNote: cleanCell(p.whatsappNote),
      }));

      const nextTemplate = cleanCell(b.whatsappTemplate) || DEFAULT_WHATSAPP_TEMPLATE;
      const nextExpiryTemplate =
        cleanCell(b.expiryTemplate) || DEFAULT_EXPIRY_WHATSAPP_TEMPLATE;
      const nextEmail = cleanCell(b.followupEmail) || DEFAULT_FOLLOWUP_EMAIL;

      const cfg = getGoogleSheetsConfig();
      if (cfg) {
        const current = await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds);
        const token = await getServiceAccountToken(cfg.creds);
        const range = encodeURIComponent(`'${current.meta.tabs.plansTitle}'!A2:F8`);
        await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.spreadsheetId)}/values/${range}?valueInputOption=RAW`,
          token,
          {
            method: 'PUT',
            body: JSON.stringify({
              values: plansToRows(nextPlans, nextTemplate, nextExpiryTemplate, nextEmail),
            }),
          }
        );
        res.json(await loadGoogleSheetLedger(cfg.spreadsheetId, cfg.creds));
        return;
      }

      const ledger = readLocalLedger();
      ledger.plans = nextPlans;
      ledger.whatsappTemplate = nextTemplate;
      ledger.expiryTemplate = nextExpiryTemplate;
      ledger.followupEmail = nextEmail;
      writeLocalLedger(ledger);
      res.json(readLocalLedger());
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to save plan settings.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Slide & Glide Membership Desk listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
