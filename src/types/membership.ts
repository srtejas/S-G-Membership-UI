export type TrackingMode = 'Sessions' | 'Duration' | 'Both';

export type PlanSlot = 'Plan 1' | 'Plan 2' | 'Plan 3' | 'Plan 4';

export type DurationUnit = 'months' | 'days';

export interface PlanConfig {
  slot: PlanSlot;
  name: string;
  trackingMode: TrackingMode;
  defaultSessions: number;
  durationValue: number;
  durationUnit: DurationUnit;
  whatsappNote: string;
}

export interface ActiveMember {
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

export interface ExpiredMember {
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

export interface SessionLogEntry {
  timestamp: string;
  memberId: string;
  memberName: string;
  planName: string;
  change: string;
  staffEmail: string;
}

export type DecorationOption = 'Basic Arch' | '3 Arch' | 'Custom';

export type BirthdayStatus = 'Enquiry' | 'Completed Booking';

export interface BirthdayEnquiry {
  rowNumber: number;
  id: string;
  name: string;
  phone: string;
  kidsCount: number;
  adultsCount: number;
  decoration: DecorationOption;
  birthdayDate: string;
  preferredTimeSlot: string;
  additionalInfo: string;
  status: BirthdayStatus;
  createdAt: string;
}

export interface CustomerContact {
  rowNumber: number;
  name: string;
  phone: string;
}

export interface WorkbookMeta {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  missingTabs: string[];
  tabs: {
    activeTitle: string;
    expiredTitle: string;
    plansTitle: string;
    logTitle: string;
    birthdayTitle: string;
    customerTitle: string;
    sheetIds: Record<string, number>;
    activeColMap?: Record<string, number>;
    activeColumnCount?: number;
    expiredColMap?: Record<string, number>;
    expiredColumnCount?: number;
    birthdayColMap?: Record<string, number>;
    birthdayColumnCount?: number;
    customerColMap?: Record<string, number>;
    customerColumnCount?: number;
  };
}

export interface LedgerPayload {
  meta: WorkbookMeta;
  activeMembers: ActiveMember[];
  expiredMembers: ExpiredMember[];
  birthdayEnquiries: BirthdayEnquiry[];
  customerContacts: CustomerContact[];
  plans: PlanConfig[];
  whatsappTemplate: string;
  expiryTemplate: string;
  followupEmail: string;
  magicShowSentDigits: string[] | null;
  recentLogs: SessionLogEntry[];
}

export interface ConfirmRequest {
  title: string;
  description: string;
  details: string[];
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => Promise<void>;
}

export type MemberHealthStatus = 'Active' | 'Low Balance' | 'Ready to Expire';

export interface PublicDigitalCard {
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
