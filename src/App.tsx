import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Archive,
  BarChart3,
  BookUser,
  Cake,
  Check,
  CreditCard,
  ExternalLink,
  FileSpreadsheet,
  History,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  ActiveMember,
  BirthdayEnquiry,
  ConfirmRequest,
  CustomerContact,
  ExpiredMember,
  PlanConfig,
  SessionLogEntry,
  WorkbookMeta,
} from './types/membership';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/auth';
import {
  addActiveMember,
  addBirthdayEnquiry,
  addCustomerContact,
  cacheActiveDigitalCards,
  createMembershipWorkbook,
  DEFAULT_EXPIRY_WHATSAPP_TEMPLATE,
  DEFAULT_FOLLOWUP_EMAIL,
  DEFAULT_PLANS,
  DEFAULT_SPREADSHEET_ID,
  DEFAULT_WHATSAPP_TEMPLATE,
  extractSpreadsheetId,
  generateBirthdayId,
  generateMemberId,
  initializeMissingTabs,
  isLikelyExcelDriveId,
  loadWorkbookData,
  logMemberSession,
  moveMembersToExpired,
  renewExpiredMember,
  saveMagicShowSentStatus,
  savePlansAndTemplate,
  SheetsAuthError,
  updateActiveMember,
  updateBirthdayEnquiry,
  updateExpiredMember,
} from './lib/sheets';
import {
  daysRemainingIST,
  extractIndianLocalDigits,
  formatPhoneWithPlus91,
  getMemberHealthStatus,
  isMemberCardActive,
  suggestExpiryReason,
} from './lib/dateUtils';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { ConfirmMutationModal } from './components/ConfirmMutationModal';
import { WorkbookSetupCard } from './components/WorkbookSetupCard';
import { DashboardView } from './components/DashboardView';
import { ActiveMembersTable } from './components/ActiveMembersTable';
import { ExpiredMembersTable } from './components/ExpiredMembersTable';
import { BirthdayBookingsView } from './components/BirthdayBookingsView';
import { BirthdayFormModal, BirthdayFormMode } from './components/BirthdayFormModal';
import { BirthdayWhatsAppModal } from './components/BirthdayWhatsAppModal';
import { MemberFormModal, MemberFormMode } from './components/MemberFormModal';
import { EditExpiredMemberModal } from './components/EditExpiredMemberModal';
import { LogSessionModal } from './components/LogSessionModal';
import { WhatsAppDrawer } from './components/WhatsAppDrawer';
import { FollowUpReminderModal } from './components/FollowUpReminderModal';
import { PlansSettingsView } from './components/PlansSettingsView';
import { SessionLogView } from './components/SessionLogView';
import { DigitalCardsHubView } from './components/DigitalCardsHubView';
import { MemberSearchView } from './components/MemberSearchView';
import { CustomerInfoView } from './components/CustomerInfoView';
import { MagicShowInvitesView } from './components/MagicShowInvitesView';

type ActiveView =
  | 'dashboard'
  | 'customers'
  | 'birthdays'
  | 'magicshow'
  | 'cards'
  | 'plans'
  | 'log';

type DashboardSection = 'overview' | 'search' | 'active' | 'expired';

const ACTIVE_SHEET_STORAGE_KEY = 'sg_active_spreadsheet_id_v2';
const AUTO_EXPIRE_STORAGE_KEY = 'sg_auto_expire_on_sync';
const LOGO_SRC = '/assets/aistudio/Raw_logo_1771e965.png';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);

  const [workbookMeta, setWorkbookMeta] = useState<WorkbookMeta | null>(null);
  const [showWorkbookPicker, setShowWorkbookPicker] = useState(false);
  const [loadingWorkbook, setLoadingWorkbook] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [activeMembers, setActiveMembers] = useState<ActiveMember[]>([]);
  const [expiredMembers, setExpiredMembers] = useState<ExpiredMember[]>([]);
  const [birthdayEnquiries, setBirthdayEnquiries] = useState<BirthdayEnquiry[]>([]);
  const [customerContacts, setCustomerContacts] = useState<CustomerContact[]>([]);
  const [plans, setPlans] = useState<PlanConfig[]>(DEFAULT_PLANS);
  const [whatsappTemplate, setWhatsappTemplate] = useState(DEFAULT_WHATSAPP_TEMPLATE);
  const [expiryTemplate, setExpiryTemplate] = useState(DEFAULT_EXPIRY_WHATSAPP_TEMPLATE);
  const [followupEmail, setFollowupEmail] = useState(DEFAULT_FOLLOWUP_EMAIL);
  const [magicShowSentDigits, setMagicShowSentDigits] = useState<string[] | null>(null);
  const [recentLogs, setRecentLogs] = useState<SessionLogEntry[]>([]);

  const [currentView, setCurrentView] = useState<ActiveView>('dashboard');
  const [dashboardSection, setDashboardSection] = useState<DashboardSection>('overview');
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [memberFormMode, setMemberFormMode] = useState<MemberFormMode | null>(null);
  const [birthdayFormMode, setBirthdayFormMode] = useState<BirthdayFormMode | null>(null);
  const [birthdayWhatsAppState, setBirthdayWhatsAppState] = useState<{
    enquiry: BirthdayEnquiry;
    justAdded: boolean;
  } | null>(null);
  const [editingExpiredMember, setEditingExpiredMember] = useState<ExpiredMember | null>(null);
  const [loggingMember, setLoggingMember] = useState<ActiveMember | null>(null);
  const [whatsappState, setWhatsappState] = useState<{
    member: ActiveMember;
    justLogged: boolean;
  } | null>(null);
  const [followupState, setFollowupState] = useState<{
    members: ExpiredMember[];
    justMoved: boolean;
  } | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const [autoExpireOnSync, setAutoExpireOnSync] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return localStorage.getItem(AUTO_EXPIRE_STORAGE_KEY) !== 'false';
  });
  const [autoMovedMembers, setAutoMovedMembers] = useState<ExpiredMember[]>([]);
  const workbookMetaRef = useRef<WorkbookMeta | null>(null);
  const autoExpireOnSyncRef = useRef(autoExpireOnSync);
  const autoExpiringRef = useRef(false);

  useEffect(() => {
    if (!showAccountMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setShowAccountMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAccountMenu(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showAccountMenu]);

  useEffect(() => {
    workbookMetaRef.current = workbookMeta;
  }, [workbookMeta]);

  useEffect(() => {
    autoExpireOnSyncRef.current = autoExpireOnSync;
  }, [autoExpireOnSync]);

  const handleToggleAutoExpire = useCallback((next: boolean) => {
    setAutoExpireOnSync(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem(AUTO_EXPIRE_STORAGE_KEY, String(next));
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const handleAuthFailure = useCallback((err: unknown) => {
    if (err instanceof SheetsAuthError) {
      clearAccessToken();
      setNeedsAuth(true);
      setAuthError(err.message);
      return true;
    }
    return false;
  }, []);

  const runWithToken = useCallback(
    async <T,>(initialToken: string, op: (token: string) => Promise<T>): Promise<T> => {
      return op(initialToken);
    },
    []
  );

  const loadWorkbook = useCallback(
    async (token: string, spreadsheetId: string, options?: { skipAutoExpire?: boolean }) => {
      setLoadingWorkbook(true);
      setSyncError(null);
      try {
        let data = await runWithToken(token, (freshToken) =>
          loadWorkbookData(freshToken, spreadsheetId)
        );

        // Automatically move members whose expiry date is strictly past today (IST)
        const hasCoreTabs = !data.meta.missingTabs.some(
          (t) => t === 'Active Members' || t === 'Expired Members' || t === 'Session Log'
        );
        if (
          autoExpireOnSyncRef.current &&
          !options?.skipAutoExpire &&
          !autoExpiringRef.current &&
          hasCoreTabs
        ) {
          const pastDateMembers = data.activeMembers.filter((m) => {
            const daysLeft = daysRemainingIST(m.expiryDate);
            return daysLeft !== null && daysLeft < 0;
          });

          if (pastDateMembers.length > 0) {
            autoExpiringRef.current = true;
            try {
              const moved = await runWithToken(token, (freshToken) =>
                moveMembersToExpired(
                  freshToken,
                  data.meta,
                  pastDateMembers.map((member) => ({
                    member,
                    reason: 'End date passed (auto-moved)',
                  }))
                )
              );
              data = await runWithToken(token, (freshToken) =>
                loadWorkbookData(freshToken, data.meta.spreadsheetId)
              );
              if (moved.length > 0) {
                setAutoMovedMembers(moved);
                showToast(
                  `Auto-moved ${moved.length} past-date member${
                    moved.length === 1 ? '' : 's'
                  } to Expired Members`
                );
              }
            } catch (autoErr) {
              if (!handleAuthFailure(autoErr)) {
                showToast('Could not auto-move expired members. You can move them manually.');
              }
            } finally {
              autoExpiringRef.current = false;
            }
          }
        }

        localStorage.setItem(ACTIVE_SHEET_STORAGE_KEY, data.meta.spreadsheetId);
        setWorkbookMeta(data.meta);
        setActiveMembers(data.activeMembers);
        setExpiredMembers(data.expiredMembers);
        setBirthdayEnquiries(data.birthdayEnquiries);
        setCustomerContacts(data.customerContacts);
        setPlans(data.plans);
        setWhatsappTemplate(data.whatsappTemplate);
        setExpiryTemplate(data.expiryTemplate);
        setFollowupEmail(data.followupEmail);
        setMagicShowSentDigits(data.magicShowSentDigits);
        setRecentLogs(data.recentLogs);
        cacheActiveDigitalCards(data.activeMembers, data.plans);
        setShowWorkbookPicker(false);
      } catch (err) {
        if (!handleAuthFailure(err)) {
          setSyncError(err instanceof Error ? err.message : 'Unable to load Google Sheet.');
          setShowWorkbookPicker(true);
        }
        throw err;
      } finally {
        setLoadingWorkbook(false);
      }
    },
    [handleAuthFailure, runWithToken, showToast]
  );

  const getPreferredSpreadsheetId = useCallback(() => {
    if (typeof window !== 'undefined') {
      const urlSheetId = extractSpreadsheetId(
        new URLSearchParams(window.location.search).get('sheet') || ''
      );
      if (urlSheetId) return urlSheetId;
    }
    const saved = extractSpreadsheetId(localStorage.getItem(ACTIVE_SHEET_STORAGE_KEY) || '');
    if (saved && !isLikelyExcelDriveId(saved)) return saved;
    return DEFAULT_SPREADSHEET_ID;
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setNeedsAuth(false);
        setAuthReady(true);
        setAuthError(null);
        if (!workbookMetaRef.current) {
          void loadWorkbook(token, getPreferredSpreadsheetId()).catch(() => undefined);
        }
      },
      (signedOutOrNoTokenUser) => {
        setUser(signedOutOrNoTokenUser);
        setNeedsAuth(true);
        setAuthReady(true);
      }
    );
    return () => unsubscribe();
  }, [getPreferredSpreadsheetId, loadWorkbook]);

  const handleLogin = async (selectAccount = false) => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn({ selectAccount });
      if (result) {
        setUser(result.user);
        setNeedsAuth(false);
        const targetId = workbookMeta?.spreadsheetId || getPreferredSpreadsheetId();
        await loadWorkbook(result.accessToken, targetId).catch(() => undefined);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setNeedsAuth(true);
    setWorkbookMeta(null);
    setActiveMembers([]);
    setExpiredMembers([]);
    setBirthdayEnquiries([]);
    setCustomerContacts([]);
    setMagicShowSentDigits(null);
    setRecentLogs([]);
    setSyncError(null);
  };

  const requireToken = useCallback((): string | null => {
    const token = getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setAuthError('Please sign in with Google to sync changes with Google Sheets.');
      return null;
    }
    return token;
  }, []);

  const handleSaveMagicShowSent = useCallback(
    async (sentDigits: string[]) => {
      const token = requireToken();
      if (!token || !workbookMeta) return;
      try {
        const saved = await runWithToken(token, (freshToken) =>
          saveMagicShowSentStatus(freshToken, workbookMeta, sentDigits)
        );
        setMagicShowSentDigits(saved);
        showToast(
          `Saved ${saved.length} sent invite${saved.length === 1 ? '' : 's'} to Google Sheet`
        );
      } catch (err) {
        if (!handleAuthFailure(err)) {
          showToast(
            err instanceof Error
              ? err.message
              : 'Could not save Magic Show progress to Google Sheet.'
          );
        }
        throw err;
      }
    },
    [handleAuthFailure, requireToken, runWithToken, showToast, workbookMeta]
  );

  const ensureTokenAsync = useCallback(async (): Promise<string | null> => {
    const current = getAccessToken();
    if (current) return current;
    setNeedsAuth(true);
    setAuthError('Please sign in with Google to sync changes with Google Sheets.');
    return null;
  }, []);

  const handleRefreshSync = async () => {
    const token = await ensureTokenAsync();
    if (!token) return;
    const targetId = workbookMeta?.spreadsheetId || getPreferredSpreadsheetId();
    try {
      await loadWorkbook(token, targetId);
      showToast('Synced latest rows from Google Sheets');
    } catch {
      // handled in loadWorkbook
    }
  };

  const handleRequestInitializeTabs = () => {
    const token = requireToken();
    if (!token || !workbookMeta || workbookMeta.missingTabs.length === 0) return;

    setConfirmRequest({
      title: 'Initialize Slide & Glide tabs in this Google Sheet?',
      description: `This will add the missing tab(s) to "${workbookMeta.title}" and populate column headers.`,
      details: [
        `Target sheet: ${workbookMeta.title}`,
        `Tabs to add: ${workbookMeta.missingTabs.join(', ')}`,
        ...(workbookMeta.missingTabs.includes('Plans')
          ? ['Plans populated: Lite (1 mo), Standard (10 / 3 mo), Plus (20 / 6 mo), Premier (365 days)']
          : []),
      ],
      confirmLabel: 'Initialize Tabs',
      onConfirm: async () => {
        try {
          await runWithToken(token, async (freshToken) => {
            await initializeMissingTabs(freshToken, workbookMeta);
            await loadWorkbook(freshToken, workbookMeta.spreadsheetId);
          });
          showToast('Initialized Slide & Glide tabs in Google Sheet');
        } catch (err) {
          handleAuthFailure(err);
          throw err;
        }
      },
    });
  };

  const handleRequestCreateWorkbook = (customTitle: string) => {
    const token = requireToken();
    if (!token) return;
    setConfirmRequest({
      title: 'Create new Google Sheet workbook?',
      description:
        'This creates a new spreadsheet in your Google account with six formatted tabs ready for staff tracking.',
      details: [
        `Spreadsheet name: ${customTitle}`,
        'Tabs: Active Members, Expired Members, Plans, Session Log, Birthday Enquiries, Customer Information',
        'Memberships configured: Lite (1 mo), Standard (10 / 3 mo), Plus (20 / 6 mo), Premier (365 days)',
      ],
      confirmLabel: 'Create Google Sheet',
      onConfirm: async () => {
        try {
          await runWithToken(token, async (freshToken) => {
            const meta = await createMembershipWorkbook(freshToken, customTitle);
            await loadWorkbook(freshToken, meta.spreadsheetId);
          });
          showToast('Created Membership Ledger in Google Sheets');
        } catch (err) {
          handleAuthFailure(err);
          throw err;
        }
      },
    });
  };

  const handleConnectSpreadsheetId = async (spreadsheetId: string) => {
    const token = await ensureTokenAsync();
    if (!token) return;
    await loadWorkbook(token, spreadsheetId);
    showToast('Connected to Google Sheet');
  };

  const handleConfirmLogSession = async (
    member: ActiveMember,
    sessionsUsedCount: number
  ) => {
    const token = await ensureTokenAsync();
    if (!token || !workbookMeta) {
      throw new Error('Google Sheets session not available. Please sign in again.');
    }

    try {
      const updated = await runWithToken(token, async (freshToken) => {
        const res = await logMemberSession(
          freshToken,
          workbookMeta,
          member,
          user?.email ?? 'Staff',
          sessionsUsedCount
        );
        await loadWorkbook(freshToken, workbookMeta.spreadsheetId);
        return res;
      });
      setLoggingMember(null);
      setWhatsappState({ member: updated, justLogged: true });
      showToast(
        `Logged ${sessionsUsedCount} hr${sessionsUsedCount === 1 ? '' : 's'} for ${member.name}`
      );
    } catch (err) {
      handleAuthFailure(err);
      throw err;
    }
  };

  const handleMoveToExpiredRequest = (member: ActiveMember) => {
    const token = requireToken();
    if (!token || !workbookMeta) return;
    const reason = suggestExpiryReason(member);

    setConfirmRequest({
      title: `Move ${member.name} to Expired Members?`,
      description:
        'This appends the member to Expired Members, removes them from Active Members, and prepares the follow-up reminder for ' +
        followupEmail +
        '.',
      details: [
        `Member: ${member.name} (${member.id})`,
        `Plan: ${member.planName} (${member.sessionsUsed} hrs completed)`,
        `Reason recorded: ${reason}`,
        `Prepares follow-up reminder with WhatsApp template for ${followupEmail}`,
      ],
      confirmLabel: 'Move to Expired',
      tone: 'danger',
      onConfirm: async () => {
        try {
          const moved = await runWithToken(token, async (freshToken) => {
            const res = await moveMembersToExpired(freshToken, workbookMeta, [
              { member, reason },
            ]);
            await loadWorkbook(freshToken, workbookMeta.spreadsheetId);
            return res;
          });
          setWhatsappState(null);
          setFollowupState({ members: moved, justMoved: true });
          showToast(`Moved ${member.name} to Expired Members`);
        } catch (err) {
          handleAuthFailure(err);
          throw err;
        }
      },
    });
  };

  const handleMoveAllOverdueRequest = (overdueList: ActiveMember[]) => {
    const token = requireToken();
    if (!token || !workbookMeta || overdueList.length === 0) return;

    setConfirmRequest({
      title: `Move ${overdueList.length} expired member${
        overdueList.length === 1 ? '' : 's'
      } to Expired Members?`,
      description:
        'All selected members will be moved to the Expired Members sheet and a follow-up reminder will be prepared for ' +
        followupEmail +
        '.',
      details: overdueList.map(
        (m) => `${m.name} (${m.id}) · ${m.planName} · Ended ${m.expiryDate}`
      ),
      confirmLabel: 'Move & Prepare Reminder',
      tone: 'danger',
      onConfirm: async () => {
        try {
          const moved = await runWithToken(token, async (freshToken) => {
            const res = await moveMembersToExpired(
              freshToken,
              workbookMeta,
              overdueList.map((member) => ({
                member,
                reason: suggestExpiryReason(member),
              }))
            );
            await loadWorkbook(freshToken, workbookMeta.spreadsheetId);
            return res;
          });
          setFollowupState({ members: moved, justMoved: true });
          showToast(
            `Moved ${moved.length} member${moved.length === 1 ? '' : 's'} to Expired`
          );
        } catch (err) {
          handleAuthFailure(err);
          throw err;
        }
      },
    });
  };

  const handleMemberFormSubmit = (payload: {
    kind: 'add' | 'edit' | 'renew';
    rowNumber?: number;
    expiredMember?: ExpiredMember;
    data: Omit<ActiveMember, 'rowNumber'>;
  }) => {
    const token = requireToken();
    if (!token || !workbookMeta) return;

    if (payload.kind === 'add') {
      setConfirmRequest({
        title: `Add ${payload.data.name} to Active Members?`,
        description: 'This appends a new member row to your Active Members Google Sheet tab.',
        details: [
          `Member ID: ${payload.data.id}`,
          `WhatsApp: ${payload.data.phone}`,
          `Plan: ${payload.data.planName} (${payload.data.startDate} to ${payload.data.expiryDate})`,
        ],
        confirmLabel: 'Add Member',
        onConfirm: async () => {
          try {
            await runWithToken(token, async (freshToken) => {
              await addActiveMember(freshToken, workbookMeta, payload.data);
              await loadWorkbook(freshToken, workbookMeta.spreadsheetId);
            });
            setMemberFormMode(null);
            showToast(`Added ${payload.data.name} to Active Members`);
          } catch (err) {
            handleAuthFailure(err);
            throw err;
          }
        },
      });
    } else if (payload.kind === 'edit' && payload.rowNumber) {
      const rowNum = payload.rowNumber;
      setConfirmRequest({
        title: `Save changes for ${payload.data.name}?`,
        description: `This updates row ${rowNum} in the Active Members Google Sheet tab.`,
        details: [
          `Member ID: ${payload.data.id} · Phone: ${payload.data.phone}`,
          `Plan: ${payload.data.planName} (${payload.data.startDate} to ${payload.data.expiryDate})`,
          payload.data.trackingMode !== 'Duration'
            ? `Hours used: ${payload.data.sessionsUsed} of ${payload.data.sessionsTotal} hrs`
            : `Tracking: ${payload.data.trackingMode}`,
        ],
        confirmLabel: 'Save Changes',
        onConfirm: async () => {
          try {
            await runWithToken(token, async (freshToken) => {
              await updateActiveMember(freshToken, workbookMeta, {
                ...payload.data,
                rowNumber: rowNum,
              });
              await loadWorkbook(freshToken, workbookMeta.spreadsheetId);
            });
            setMemberFormMode(null);
            showToast(`Updated ${payload.data.name}`);
          } catch (err) {
            handleAuthFailure(err);
            throw err;
          }
        },
      });
    } else if (payload.kind === 'renew' && payload.expiredMember) {
      const expiredTarget = payload.expiredMember;
      setConfirmRequest({
        title: `Renew ${payload.data.name} onto ${payload.data.planName}?`,
        description:
          'This adds the renewed membership to Active Members and removes the old row from Expired Members.',
        details: [
          `New plan: ${payload.data.planName}`,
          `Dates: ${payload.data.startDate} to ${payload.data.expiryDate}`,
          `Removes row ${expiredTarget.rowNumber} from Expired Members`,
        ],
        confirmLabel: 'Renew Membership',
        onConfirm: async () => {
          try {
            await runWithToken(token, async (freshToken) => {
              await renewExpiredMember(
                freshToken,
                workbookMeta,
                expiredTarget,
                payload.data
              );
              await loadWorkbook(freshToken, workbookMeta.spreadsheetId);
            });
            setMemberFormMode(null);
            setCurrentView('dashboard');
            setDashboardSection('active');
            showToast(`Renewed ${payload.data.name}`);
          } catch (err) {
            handleAuthFailure(err);
            throw err;
          }
        },
      });
    }
  };

  const handleEditExpiredSubmit = (updated: ExpiredMember) => {
    const token = requireToken();
    if (!token || !workbookMeta) return;

    setConfirmRequest({
      title: `Save expired entry for ${updated.name}?`,
      description: `This updates row ${updated.rowNumber} in the Expired Members Google Sheet tab.`,
      details: [
        `Member ID: ${updated.id} · Phone: ${updated.phone}`,
        `Plan: ${updated.lastPlanName} (${updated.startDate} to ${updated.expiredOn})`,
        `Reason: ${updated.reason}`,
      ],
      confirmLabel: 'Save Changes',
      onConfirm: async () => {
        try {
          await runWithToken(token, async (freshToken) => {
            await updateExpiredMember(freshToken, workbookMeta, updated);
            await loadWorkbook(freshToken, workbookMeta.spreadsheetId);
          });
          setEditingExpiredMember(null);
          showToast(`Updated expired entry for ${updated.name}`);
        } catch (err) {
          handleAuthFailure(err);
          throw err;
        }
      },
    });
  };

  const handleSavePlansRequest = (
    nextPlans: PlanConfig[],
    nextTemplate: string,
    nextExpiryTemplate: string,
    nextFollowupEmail: string
  ) => {
    const token = requireToken();
    if (!token || !workbookMeta) return;

    setConfirmRequest({
      title: 'Save plan configurations & WhatsApp templates?',
      description:
        'This updates the Plans tab in your Google Sheet so all staff workstations use the updated 4 plans and templates.',
      details: [
        ...nextPlans.map(
          (p) =>
            `${p.slot}: ${p.name} (${p.durationValue} ${p.durationUnit}${
              p.trackingMode !== 'Duration' ? `, ${p.defaultSessions} hrs` : ''
            })`
        ),
        `Follow-up reminder recipient: ${nextFollowupEmail}`,
      ],
      confirmLabel: 'Save to Google Sheets',
      onConfirm: async () => {
        try {
          await runWithToken(token, async (freshToken) => {
            await savePlansAndTemplate(
              freshToken,
              workbookMeta,
              nextPlans,
              nextTemplate,
              nextExpiryTemplate,
              nextFollowupEmail
            );
            await loadWorkbook(freshToken, workbookMeta.spreadsheetId);
          });
          showToast('Saved plans and WhatsApp templates');
        } catch (err) {
          handleAuthFailure(err);
          throw err;
        }
      },
    });
  };

  const handleBirthdayFormSubmit = (payload: {
    kind: 'add' | 'edit';
    rowNumber?: number;
    data: Omit<BirthdayEnquiry, 'rowNumber'>;
  }) => {
    const token = requireToken();
    if (!token || !workbookMeta) return;

    if (payload.kind === 'add') {
      setConfirmRequest({
        title: `Save birthday enquiry for ${payload.data.name}?`,
        description:
          'This appends the birthday enquiry to the Birthday Enquiries tab in your Google Sheet and opens the standard WhatsApp reply.',
        details: [
          `ID: ${payload.data.id} · Phone: ${payload.data.phone}`,
          `Date: ${payload.data.birthdayDate}${
            payload.data.preferredTimeSlot ? ` · ${payload.data.preferredTimeSlot}` : ''
          }`,
          `Guests: ${payload.data.kidsCount} kids, ${payload.data.adultsCount} adults · ${payload.data.decoration}`,
          `Status: ${payload.data.status}`,
        ],
        confirmLabel: 'Save Enquiry',
        onConfirm: async () => {
          try {
            const saved = await runWithToken(token, async (freshToken) => {
              const created = await addBirthdayEnquiry(freshToken, workbookMeta, payload.data);
              await loadWorkbook(freshToken, workbookMeta.spreadsheetId);
              return created;
            });
            setBirthdayFormMode(null);
            setBirthdayWhatsAppState({ enquiry: saved, justAdded: true });
            showToast(`Saved birthday enquiry for ${payload.data.name}`);
          } catch (err) {
            handleAuthFailure(err);
            throw err;
          }
        },
      });
    } else if (payload.kind === 'edit' && payload.rowNumber) {
      const rowNum = payload.rowNumber;
      setConfirmRequest({
        title: `Save changes for ${payload.data.name}?`,
        description: `This updates row ${rowNum} in the Birthday Enquiries tab of your Google Sheet.`,
        details: [
          `ID: ${payload.data.id} · Phone: ${payload.data.phone}`,
          `Date: ${payload.data.birthdayDate}${
            payload.data.preferredTimeSlot ? ` · ${payload.data.preferredTimeSlot}` : ''
          }`,
          `Guests: ${payload.data.kidsCount} kids, ${payload.data.adultsCount} adults · ${payload.data.decoration}`,
          `Status: ${payload.data.status}`,
        ],
        confirmLabel: 'Save Changes',
        onConfirm: async () => {
          try {
            await runWithToken(token, async (freshToken) => {
              await updateBirthdayEnquiry(freshToken, workbookMeta, {
                ...payload.data,
                rowNumber: rowNum,
              });
              await loadWorkbook(freshToken, workbookMeta.spreadsheetId);
            });
            setBirthdayFormMode(null);
            showToast(`Updated birthday record for ${payload.data.name}`);
          } catch (err) {
            handleAuthFailure(err);
            throw err;
          }
        },
      });
    }
  };

  const handleToggleBirthdayStatus = (enquiry: BirthdayEnquiry) => {
    const token = requireToken();
    if (!token || !workbookMeta) return;
    const nextStatus =
      enquiry.status === 'Completed Booking' ? 'Enquiry' : 'Completed Booking';

    setConfirmRequest({
      title:
        nextStatus === 'Completed Booking'
          ? `Mark ${enquiry.name} as Completed Booking?`
          : `Reopen ${enquiry.name} as Enquiry?`,
      description: `This updates the status in row ${enquiry.rowNumber} of the Birthday Enquiries tab.`,
      details: [
        `ID: ${enquiry.id} · Phone: ${enquiry.phone}`,
        `Birthday Date: ${enquiry.birthdayDate} · ${enquiry.decoration}`,
        `Status change: ${enquiry.status} → ${nextStatus}`,
      ],
      confirmLabel:
        nextStatus === 'Completed Booking' ? 'Mark Completed Booking' : 'Reopen Enquiry',
      onConfirm: async () => {
        try {
          await runWithToken(token, async (freshToken) => {
            await updateBirthdayEnquiry(freshToken, workbookMeta, {
              ...enquiry,
              status: nextStatus,
            });
            await loadWorkbook(freshToken, workbookMeta.spreadsheetId);
          });
          showToast(`Updated ${enquiry.name} to ${nextStatus}`);
        } catch (err) {
          handleAuthFailure(err);
          throw err;
        }
      },
    });
  };

  const openBirthdayCount = useMemo(
    () => birthdayEnquiries.filter((e) => e.status === 'Enquiry').length,
    [birthdayEnquiries]
  );

  const attentionCount = useMemo(
    () => activeMembers.filter((m) => getMemberHealthStatus(m) !== 'Active').length,
    [activeMembers]
  );

  const expiredActionCount = useMemo(
    () => activeMembers.filter((m) => getMemberHealthStatus(m) === 'Ready to Expire').length,
    [activeMembers]
  );

  const activeCardCount = useMemo(
    () => activeMembers.filter((m) => isMemberCardActive(m)).length,
    [activeMembers]
  );

  const handleAddCustomer = (name: string, phone: string) => {
    const token = requireToken();
    if (!token || !workbookMeta) return;
    const digits = extractIndianLocalDigits(phone);
    const formattedPhone = formatPhoneWithPlus91(digits);
    const existing = customerContacts.find(
      (c) => extractIndianLocalDigits(c.phone) === digits
    );
    if (existing) {
      showToast(`Duplicate skipped — ${formattedPhone} is already saved under ${existing.name}`);
      return;
    }

    const creatingTab = workbookMeta.missingTabs.includes('Customer Information');
    setConfirmRequest({
      title: `Save ${name} to Customer Information?`,
      description: creatingTab
        ? 'This creates the "Customer Information" tab (Name & Contact Number) and adds this contact.'
        : 'This appends a unique Name and Contact Number row to the Customer Information tab.',
      details: [
        `Name: ${name}`,
        `Contact Number: ${formattedPhone}`,
        'Duplicates are checked live against the sheet before saving',
      ],
      confirmLabel: creatingTab ? 'Create Tab & Save' : 'Save Customer',
      onConfirm: async () => {
        try {
          const result = await runWithToken(token, async (freshToken) => {
            const res = await addCustomerContact(
              freshToken,
              workbookMeta,
              name,
              formattedPhone,
              true
            );
            await loadWorkbook(freshToken, workbookMeta.spreadsheetId, {
              skipAutoExpire: true,
            });
            return res;
          });
          if (result.added) {
            showToast(`Saved ${name} to Customer Information`);
          } else {
            showToast(
              `Duplicate skipped — already saved under ${result.existingName || 'another contact'}`
            );
          }
        } catch (err) {
          handleAuthFailure(err);
          throw err;
        }
      },
    });
  };

  const viewTitle =
    currentView === 'dashboard'
      ? 'Dashboard'
      : currentView === 'customers'
      ? 'Customer Information'
      : currentView === 'birthdays'
      ? 'Birthday Enquiries'
      : currentView === 'magicshow'
      ? 'Magic Show Invites'
      : currentView === 'cards'
      ? 'Digital Cards'
      : currentView === 'plans'
      ? 'Plans & WhatsApp'
      : 'Session Log';

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FCFAFD] px-4">
        <p className="text-sm text-[#736A8A]">Initializing Slide &amp; Glide Ledger...</p>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <div className="flex min-h-screen flex-col justify-between bg-[#FCFAFD] px-6 py-8">
        <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-[#EC1C7A] via-[#8B5CF6] to-[#14B8A6]" />

        <main className="mx-auto my-auto w-full max-w-md rounded-2xl border border-[#E6DFEF] bg-white p-8">
          <div className="flex justify-center">
            {!logoError ? (
              <img
                src={LOGO_SRC}
                alt="Slide & Glide — Jump, Play & Celebrate!"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="h-40 w-auto object-contain"
              />
            ) : (
              <div className="rounded-xl bg-gradient-to-r from-[#EC1C7A] via-[#8B5CF6] to-[#14B8A6] px-5 py-3 text-white">
                <span className="font-display text-xl font-bold">Slide &amp; Glide</span>
              </div>
            )}
          </div>

          <h1 className="mt-4 text-center font-display text-2xl font-semibold tracking-tight text-[#1E1B7A] [text-wrap:balance]">
            Staff Membership Desk
          </h1>
          <p className="mt-2 text-center text-sm leading-relaxed text-[#554D6B]">
            Sign in with Google to connect to the membership ledger, log sessions, and share
            post-session cards on WhatsApp.
          </p>

          {user?.email && (
            <div className="mt-3 text-center text-xs text-[#736A8A]">
              <p>Signed in as {user.email} — click below to connect to Google Sheets.</p>
              <button
                type="button"
                onClick={() => void handleLogin(true)}
                disabled={isLoggingIn}
                className="mt-1 font-medium text-[#DB2777] hover:underline disabled:opacity-50"
              >
                Use a different Google account
              </button>
            </div>
          )}

          {authError && (
            <div className="mt-4 rounded-lg border border-[#DC2626]/25 bg-[#DC2626]/5 px-3.5 py-2.5 text-xs text-[#DC2626]">
              {authError}
            </div>
          )}

          <div className="mt-5">
            <GoogleSignInButton
              onClick={() => void handleLogin(false)}
              disabled={isLoggingIn}
              label={isLoggingIn ? 'Connecting to Google...' : 'Sign in with Google'}
            />
          </div>
        </main>

        <footer className="mx-auto w-full max-w-5xl text-center text-xs text-[#736A8A]">
          <span>Slide &amp; Glide · Jump, Play &amp; Celebrate!</span>
          <span className="mx-2 text-[#D4CBE0]" aria-hidden="true">
            ·
          </span>
          <a
            href="/privacy"
            className="font-medium text-[#554D6B] hover:text-[#1E1B7A] hover:underline"
          >
            Privacy Policy
          </a>
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FCFAFD] text-[#1F1A38] lg:flex">
      {/* Left Workspace Sidebar */}
      <aside className="flex flex-col border-b border-[#E6DFEF] bg-[#F6F2FA] px-4 py-3 lg:min-h-screen lg:w-[252px] lg:shrink-0 lg:border-b-0 lg:border-r lg:py-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div ref={accountMenuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setShowAccountMenu((prev) => !prev)}
                aria-label="Google Sheet and account menu"
                aria-expanded={showAccountMenu}
                aria-haspopup="true"
                className={`relative inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                  showAccountMenu
                    ? 'border-[#8B5CF6]/50 bg-white text-[#1E1B7A] shadow-xs'
                    : 'border-[#E6DFEF] bg-white text-[#554D6B] hover:border-[#8B5CF6]/40 hover:text-[#1E1B7A]'
                }`}
              >
                {showAccountMenu ? (
                  <X className="h-4.5 w-4.5" />
                ) : (
                  <Menu className="h-4.5 w-4.5" />
                )}
                {workbookMeta && !showAccountMenu && (
                  <span
                    className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#14B8A6]"
                    aria-hidden="true"
                  />
                )}
              </button>

              {showAccountMenu && (
                <div
                  role="menu"
                  aria-label="Google Sheet and account details"
                  className="absolute left-0 top-12 z-40 w-72 max-w-[calc(100vw-2rem)] space-y-3 rounded-xl border border-[#E6DFEF] bg-white p-4 shadow-lg"
                >
                  {workbookMeta && (
                    <div className="space-y-2 border-b border-[#E6DFEF] pb-3">
                      <div>
                        <p className="text-xs font-medium text-[#736A8A]">
                          Connected Google Sheet
                        </p>
                        <p
                          className="mt-0.5 truncate text-xs font-medium text-[#1F1A38]"
                          title={workbookMeta.title}
                        >
                          {workbookMeta.title}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <a
                          href={workbookMeta.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setShowAccountMenu(false)}
                          className="inline-flex items-center gap-1 font-medium text-[#0F766E] hover:underline"
                        >
                          <span>Open Sheet</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <span className="text-[#D4CBE0]" aria-hidden="true">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setShowWorkbookPicker((prev) => !prev);
                            setShowAccountMenu(false);
                          }}
                          className="font-medium text-[#554D6B] hover:text-[#1E1B7A]"
                        >
                          {showWorkbookPicker ? 'Back to Ledger' : 'Switch'}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const url = `${window.location.origin}/?sheet=${encodeURIComponent(
                            workbookMeta.spreadsheetId
                          )}`;
                          void navigator.clipboard
                            ?.writeText(url)
                            .then(() =>
                              showToast('Copied multi-device app link with this Sheet ID')
                            )
                            .catch(() =>
                              showToast(`Sheet ID: ${workbookMeta.spreadsheetId}`)
                            );
                          setShowAccountMenu(false);
                        }}
                        className="text-[11px] font-medium text-[#6D28D9] hover:underline"
                      >
                        Copy link for another device
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="truncate text-xs text-[#554D6B]"
                      title={user?.email ?? ''}
                    >
                      {user?.email ?? 'Staff account'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAccountMenu(false);
                        void handleSignOut();
                      }}
                      title="Sign out or switch Google account"
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#554D6B] transition-colors hover:bg-[#F6F2FA] hover:text-[#1E1B7A] whitespace-nowrap shrink-0"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign out</span>
                    </button>
                  </div>

                  <div className="pt-0.5">
                    <a
                      href="/privacy"
                      onClick={() => setShowAccountMenu(false)}
                      className="text-[11px] font-medium text-[#736A8A] hover:text-[#1E1B7A] hover:underline"
                    >
                      Privacy Policy
                    </a>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-1 items-center justify-center rounded-xl border border-[#E6DFEF] bg-white px-3 py-2 lg:py-3">
              {!logoError ? (
                <img
                  src={LOGO_SRC}
                  alt="Slide & Glide"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="h-12 w-auto object-contain lg:h-20"
                />
              ) : (
                <span className="font-display text-lg font-bold tracking-tight text-[#1E1B7A] whitespace-nowrap">
                  Slide &amp; Glide
                </span>
              )}
            </div>
          </div>

          {workbookMeta && !showWorkbookPicker && (
            <nav className="mt-3 flex flex-row gap-1 overflow-x-auto lg:mt-5 lg:flex-col" aria-label="Primary">
              <button
                type="button"
                onClick={() => setCurrentView('dashboard')}
                className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  currentView === 'dashboard'
                    ? 'bg-white text-[#1E1B7A] shadow-xs'
                    : 'text-[#554D6B] hover:bg-white/70 hover:text-[#1E1B7A]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <BarChart3
                    className={`h-4 w-4 ${
                      currentView === 'dashboard' ? 'text-[#DB2777]' : 'text-[#736A8A]'
                    }`}
                  />
                  <span>Dashboard</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCurrentView('customers')}
                className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  currentView === 'customers'
                    ? 'bg-white text-[#1E1B7A] shadow-xs'
                    : 'text-[#554D6B] hover:bg-white/70 hover:text-[#1E1B7A]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <BookUser
                    className={`h-4 w-4 ${
                      currentView === 'customers' ? 'text-[#DB2777]' : 'text-[#736A8A]'
                    }`}
                  />
                  <span>Customers</span>
                </span>
                <span className="ml-3 font-mono text-xs text-[#736A8A] tabular-nums">
                  {customerContacts.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCurrentView('birthdays')}
                className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  currentView === 'birthdays'
                    ? 'bg-white text-[#1E1B7A] shadow-xs'
                    : 'text-[#554D6B] hover:bg-white/70 hover:text-[#1E1B7A]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Cake
                    className={`h-4 w-4 ${
                      currentView === 'birthdays' ? 'text-[#DB2777]' : 'text-[#736A8A]'
                    }`}
                  />
                  <span>Birthdays</span>
                </span>
                <span className="ml-3 font-mono text-xs text-[#736A8A] tabular-nums">
                  {openBirthdayCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCurrentView('magicshow')}
                className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  currentView === 'magicshow'
                    ? 'bg-white text-[#1E1B7A] shadow-xs'
                    : 'text-[#554D6B] hover:bg-white/70 hover:text-[#1E1B7A]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Sparkles
                    className={`h-4 w-4 ${
                      currentView === 'magicshow' ? 'text-[#DB2777]' : 'text-[#736A8A]'
                    }`}
                  />
                  <span>Magic Show</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCurrentView('cards')}
                className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  currentView === 'cards'
                    ? 'bg-white text-[#1E1B7A] shadow-xs'
                    : 'text-[#554D6B] hover:bg-white/70 hover:text-[#1E1B7A]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <CreditCard
                    className={`h-4 w-4 ${
                      currentView === 'cards' ? 'text-[#DB2777]' : 'text-[#736A8A]'
                    }`}
                  />
                  <span>Digital Cards</span>
                </span>
                <span className="ml-3 font-mono text-xs text-[#0F766E] tabular-nums">
                  {activeCardCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCurrentView('plans')}
                className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  currentView === 'plans'
                    ? 'bg-white text-[#1E1B7A] shadow-xs'
                    : 'text-[#554D6B] hover:bg-white/70 hover:text-[#1E1B7A]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <SlidersHorizontal
                    className={`h-4 w-4 ${
                      currentView === 'plans' ? 'text-[#DB2777]' : 'text-[#736A8A]'
                    }`}
                  />
                  <span>Plans &amp; WhatsApp</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCurrentView('log')}
                className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  currentView === 'log'
                    ? 'bg-white text-[#1E1B7A] shadow-xs'
                    : 'text-[#554D6B] hover:bg-white/70 hover:text-[#1E1B7A]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <History
                    className={`h-4 w-4 ${
                      currentView === 'log' ? 'text-[#DB2777]' : 'text-[#736A8A]'
                    }`}
                  />
                  <span>Session Log</span>
                </span>
              </button>
            </nav>
          )}
        </div>
      </aside>

      {/* Main Content Canvas */}
      <div className="flex-1 min-w-0">
        {/* Top Brand Color Accent Strip */}
        <div className="h-1 w-full bg-gradient-to-r from-[#EC1C7A] via-[#8B5CF6] to-[#14B8A6]" />

        {/* Top Workspace Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6DFEF] bg-white px-6 py-4">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium text-[#736A8A]">Slide &amp; Glide</span>
            <span className="text-[#D4CBE0]" aria-hidden="true">
              /
            </span>
            <h1 className="font-display font-semibold text-[#1E1B7A] whitespace-nowrap">
              {!workbookMeta || showWorkbookPicker ? 'Connect Google Sheet' : viewTitle}
            </h1>
          </div>

          {workbookMeta && !showWorkbookPicker && (
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleRefreshSync}
                disabled={loadingWorkbook}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3 py-1.5 text-xs font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingWorkbook ? 'animate-spin' : ''}`} />
                <span>Sync Sheet</span>
              </button>

              {currentView !== 'customers' && (
                <button
                  type="button"
                  onClick={() =>
                    setMemberFormMode({
                      kind: 'add',
                      suggestedId: generateMemberId(activeMembers, expiredMembers),
                    })
                  }
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#DB2777] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Member</span>
                </button>
              )}
            </div>
          )}
        </header>

        <main className="mx-auto max-w-[1200px] px-6 py-6">
          {syncError && (
            <div className="mb-5 flex flex-col gap-3 rounded-xl border border-[#DC2626]/30 bg-[#DC2626]/5 px-4 py-3 text-sm text-[#DC2626] sm:flex-row sm:items-center sm:justify-between">
              <span>{syncError}</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-md border border-[#DC2626]/30 bg-white px-3 py-1 text-xs font-medium text-[#1F1A38] hover:bg-[#FCFAFD] whitespace-nowrap shrink-0"
                >
                  Switch Google Account
                </button>
                <button
                  type="button"
                  onClick={handleRefreshSync}
                  className="rounded-md border border-[#DC2626]/30 bg-white px-3 py-1 text-xs font-medium text-[#DC2626] hover:bg-[#FCFAFD] whitespace-nowrap shrink-0"
                >
                  Retry
                </button>
              </div>
            </div>
          )}

          {autoMovedMembers.length > 0 && !showWorkbookPicker && (
            <div className="mb-5 flex flex-col justify-between gap-3 rounded-xl border border-[#0F766E]/30 bg-[#0F766E]/[0.06] px-5 py-3.5 sm:flex-row sm:items-center">
              <div className="text-xs text-[#1F1A38]">
                <span className="font-semibold text-[#0F766E]">
                  Auto-moved {autoMovedMembers.length} past-date member
                  {autoMovedMembers.length === 1 ? '' : 's'} to Expired Members:
                </span>{' '}
                <span>{autoMovedMembers.map((m) => m.name).join(', ')}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setFollowupState({ members: autoMovedMembers, justMoved: true });
                    setAutoMovedMembers([]);
                  }}
                  className="rounded-md bg-[#0F766E] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0D625C] whitespace-nowrap"
                >
                  Send Follow-Up Reminders
                </button>
                <button
                  type="button"
                  onClick={() => setAutoMovedMembers([])}
                  className="rounded-md border border-[#E6DFEF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#554D6B] hover:text-[#1F1A38] whitespace-nowrap"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {workbookMeta && !showWorkbookPicker && workbookMeta.missingTabs.length > 0 && (
            <div className="mb-5 flex flex-col justify-between gap-3 rounded-xl border border-[#B45309]/35 bg-[#B45309]/[0.06] px-5 py-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#B45309]">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    Missing tabs in &ldquo;{workbookMeta.title}&rdquo;:{' '}
                    {workbookMeta.missingTabs.join(', ')}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#554D6B]">
                  Initialize these tabs so Active Members, Expired Members, Plans, Session Log,
                  Birthday Enquiries, and Customer Information sync cleanly inside this spreadsheet.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRequestInitializeTabs}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#DB2777] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Initialize Required Tabs</span>
              </button>
            </div>
          )}

          {loadingWorkbook && !workbookMeta ? (
            <div className="rounded-xl border border-[#E6DFEF] bg-white px-6 py-14 text-center">
              <p className="text-sm font-medium text-[#1E1B7A]">
                Connecting to Google Sheet...
              </p>
              <p className="mt-1 font-mono text-xs text-[#736A8A]">{DEFAULT_SPREADSHEET_ID}</p>
            </div>
          ) : !workbookMeta || showWorkbookPicker ? (
            <WorkbookSetupCard
              currentSpreadsheetId={workbookMeta?.spreadsheetId}
              signedInEmail={user?.email}
              onCreateWorkbook={handleRequestCreateWorkbook}
              onConnectSpreadsheetId={handleConnectSpreadsheetId}
              onSwitchGoogleAccount={handleSignOut}
            />
          ) : (
            <div className="space-y-6">
              {currentView !== 'dashboard' &&
                currentView !== 'birthdays' &&
                currentView !== 'customers' &&
                currentView !== 'magicshow' &&
                currentView !== 'cards' && (
                <div className="grid grid-cols-2 divide-y divide-[#E6DFEF] overflow-hidden rounded-xl border border-[#E6DFEF] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                  <div className="px-5 py-4">
                    <p className="text-xs font-medium text-[#736A8A]">Active Members</p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-[#1E1B7A] tabular-nums">
                      {activeMembers.length}
                    </p>
                  </div>
                  <div className="px-5 py-4">
                    <p className="text-xs font-medium text-[#736A8A]">Needs Attention</p>
                    <p
                      className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                        expiredActionCount > 0
                          ? 'text-[#DC2626]'
                          : attentionCount > 0
                          ? 'text-[#B45309]'
                          : 'text-[#1F1A38]'
                      }`}
                    >
                      {attentionCount}
                    </p>
                  </div>
                  <div className="px-5 py-4">
                    <p className="text-xs font-medium text-[#736A8A]">Expired Members</p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-[#1F1A38] tabular-nums">
                      {expiredMembers.length}
                    </p>
                  </div>
                  <div className="px-5 py-4">
                    <p className="text-xs font-medium text-[#736A8A]">Configured Plans</p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-[#6D28D9] tabular-nums">
                      {plans.length}
                    </p>
                  </div>
                </div>
              )}

              {currentView === 'dashboard' && (
                <div className="space-y-6">
                  {/* Inner Dashboard Navigation: Overview, Member Search, Active & Expired */}
                  <div
                    className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E6DFEF] bg-white p-1.5"
                    role="tablist"
                    aria-label="Dashboard sections"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={dashboardSection === 'overview'}
                      onClick={() => setDashboardSection('overview')}
                      className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        dashboardSection === 'overview'
                          ? 'bg-[#1E1B7A] text-white'
                          : 'text-[#554D6B] hover:bg-[#F6F2FA] hover:text-[#1E1B7A]'
                      }`}
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                      <span>Overview</span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={dashboardSection === 'search'}
                      onClick={() => setDashboardSection('search')}
                      className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        dashboardSection === 'search'
                          ? 'bg-[#1E1B7A] text-white'
                          : 'text-[#554D6B] hover:bg-[#F6F2FA] hover:text-[#1E1B7A]'
                      }`}
                    >
                      <Search className="h-3.5 w-3.5" />
                      <span>Member Search</span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={dashboardSection === 'active'}
                      onClick={() => setDashboardSection('active')}
                      className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        dashboardSection === 'active'
                          ? 'bg-[#1E1B7A] text-white'
                          : 'text-[#554D6B] hover:bg-[#F6F2FA] hover:text-[#1E1B7A]'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>Active Members</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          dashboardSection === 'active' ? 'text-white/85' : 'text-[#736A8A]'
                        }`}
                      >
                        {activeMembers.length}
                        {expiredActionCount > 0 && (
                          <span
                            className={`ml-1 font-semibold ${
                              dashboardSection === 'active' ? 'text-[#FDE047]' : 'text-[#DC2626]'
                            }`}
                          >
                            ({expiredActionCount}!)
                          </span>
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={dashboardSection === 'expired'}
                      onClick={() => setDashboardSection('expired')}
                      className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        dashboardSection === 'expired'
                          ? 'bg-[#1E1B7A] text-white'
                          : 'text-[#554D6B] hover:bg-[#F6F2FA] hover:text-[#1E1B7A]'
                      }`}
                    >
                      <Archive className="h-3.5 w-3.5" />
                      <span>Expired Members</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          dashboardSection === 'expired' ? 'text-white/85' : 'text-[#736A8A]'
                        }`}
                      >
                        {expiredMembers.length}
                      </span>
                    </button>
                  </div>

                  {dashboardSection === 'overview' && (
                    <DashboardView
                      activeMembers={activeMembers}
                      plans={plans}
                      loading={loadingWorkbook}
                      onLogSession={(member) => setLoggingMember(member)}
                      onOpenCard={(member) =>
                        setWhatsappState({ member, justLogged: false })
                      }
                      onMoveToExpired={handleMoveToExpiredRequest}
                      onMoveAllOverdue={handleMoveAllOverdueRequest}
                      onOpenActiveLedger={() => setDashboardSection('active')}
                      onAddMember={() =>
                        setMemberFormMode({
                          kind: 'add',
                          suggestedId: generateMemberId(activeMembers, expiredMembers),
                        })
                      }
                    />
                  )}

                  {dashboardSection === 'search' && (
                    <MemberSearchView
                      activeMembers={activeMembers}
                      expiredMembers={expiredMembers}
                      plans={plans}
                      loading={loadingWorkbook}
                      onLogSession={(member) => setLoggingMember(member)}
                      onOpenCard={(member) =>
                        setWhatsappState({ member, justLogged: false })
                      }
                      onEditActive={(member) => setMemberFormMode({ kind: 'edit', member })}
                      onMoveToExpired={handleMoveToExpiredRequest}
                      onRenewExpired={(expiredMember) =>
                        setMemberFormMode({ kind: 'renew', expiredMember })
                      }
                      onFollowUpExpired={(member) =>
                        setFollowupState({ members: [member], justMoved: false })
                      }
                      onEditExpired={(member) => setEditingExpiredMember(member)}
                      onAddMember={() =>
                        setMemberFormMode({
                          kind: 'add',
                          suggestedId: generateMemberId(activeMembers, expiredMembers),
                        })
                      }
                      onShowToast={showToast}
                    />
                  )}

                  {dashboardSection === 'active' && (
                    <ActiveMembersTable
                      members={activeMembers}
                      plans={plans}
                      loading={loadingWorkbook}
                      onLogSession={(member) => setLoggingMember(member)}
                      onOpenWhatsApp={(member) =>
                        setWhatsappState({ member, justLogged: false })
                      }
                      onEditMember={(member) => setMemberFormMode({ kind: 'edit', member })}
                      onMoveToExpired={handleMoveToExpiredRequest}
                      onMoveAllOverdue={handleMoveAllOverdueRequest}
                      onAddMember={() =>
                        setMemberFormMode({
                          kind: 'add',
                          suggestedId: generateMemberId(activeMembers, expiredMembers),
                        })
                      }
                    />
                  )}

                  {dashboardSection === 'expired' && (
                    <ExpiredMembersTable
                      members={expiredMembers}
                      loading={loadingWorkbook}
                      onEditMember={(member) => setEditingExpiredMember(member)}
                      onFollowUpMember={(member) =>
                        setFollowupState({ members: [member], justMoved: false })
                      }
                      onRenewMember={(expiredMember) =>
                        setMemberFormMode({ kind: 'renew', expiredMember })
                      }
                    />
                  )}
                </div>
              )}

              {currentView === 'birthdays' && (
                <BirthdayBookingsView
                  enquiries={birthdayEnquiries}
                  loading={loadingWorkbook}
                  missingBirthdayTab={workbookMeta.missingTabs.includes('Birthday Enquiries')}
                  onInitializeTabs={handleRequestInitializeTabs}
                  onAddEnquiry={() =>
                    setBirthdayFormMode({
                      kind: 'add',
                      suggestedId: generateBirthdayId(birthdayEnquiries),
                    })
                  }
                  onEditEnquiry={(enquiry) => setBirthdayFormMode({ kind: 'edit', enquiry })}
                  onToggleStatus={handleToggleBirthdayStatus}
                  onOpenWhatsApp={(enquiry) =>
                    setBirthdayWhatsAppState({ enquiry, justAdded: false })
                  }
                />
              )}

              {currentView === 'customers' && (
                <CustomerInfoView
                  contacts={customerContacts}
                  loading={loadingWorkbook}
                  missingCustomerTab={workbookMeta.missingTabs.includes('Customer Information')}
                  onInitializeTabs={handleRequestInitializeTabs}
                  onAddCustomer={handleAddCustomer}
                />
              )}

              {currentView === 'magicshow' && (
                <MagicShowInvitesView
                  customerContacts={customerContacts}
                  activeMembers={activeMembers}
                  expiredMembers={expiredMembers}
                  birthdayEnquiries={birthdayEnquiries}
                  sheetSentDigits={magicShowSentDigits}
                  onSaveSentToSheet={handleSaveMagicShowSent}
                  onShowToast={showToast}
                />
              )}

              {currentView === 'cards' && (
                <DigitalCardsHubView
                  activeMembers={activeMembers}
                  plans={plans}
                  loading={loadingWorkbook}
                  onShowToast={showToast}
                />
              )}

              {currentView === 'plans' && (
                <PlansSettingsView
                  plans={plans}
                  whatsappTemplate={whatsappTemplate}
                  expiryTemplate={expiryTemplate}
                  followupEmail={followupEmail}
                  autoExpireOnSync={autoExpireOnSync}
                  onToggleAutoExpire={handleToggleAutoExpire}
                  onSaveRequest={handleSavePlansRequest}
                />
              )}

              {currentView === 'log' && (
                <SessionLogView logs={recentLogs} loading={loadingWorkbook} />
              )}
            </div>
          )}
        </main>
      </div>

      {/* Log Session Modal (choose how many 1-hr sessions were used) */}
      <LogSessionModal
        member={loggingMember}
        onClose={() => setLoggingMember(null)}
        onConfirmLog={handleConfirmLogSession}
      />

      {/* Active Member Add / Edit / Renew Modal */}
      <MemberFormModal
        mode={memberFormMode}
        plans={plans}
        onClose={() => setMemberFormMode(null)}
        onSubmit={handleMemberFormSubmit}
      />

      {/* Expired Member Edit Modal */}
      <EditExpiredMemberModal
        member={editingExpiredMember}
        plans={plans}
        onClose={() => setEditingExpiredMember(null)}
        onSubmit={handleEditExpiredSubmit}
      />

      {/* Post-Session Summary Card & WhatsApp Drawer */}
      <WhatsAppDrawer
        member={whatsappState?.member ?? null}
        plans={plans}
        template={whatsappTemplate}
        justLoggedSession={whatsappState?.justLogged}
        onClose={() => setWhatsappState(null)}
        onMoveToExpired={handleMoveToExpiredRequest}
      />

      {/* Expired Member Follow-Up Reminder Modal */}
      <FollowUpReminderModal
        members={followupState?.members ?? null}
        plans={plans}
        recipientEmail={followupEmail}
        expiryTemplate={expiryTemplate}
        justMoved={followupState?.justMoved}
        onClose={() => setFollowupState(null)}
      />

      {/* Birthday Enquiry Add / Edit Modal */}
      <BirthdayFormModal
        mode={birthdayFormMode}
        onClose={() => setBirthdayFormMode(null)}
        onSubmit={handleBirthdayFormSubmit}
      />

      {/* Birthday Standard WhatsApp Communication Modal */}
      <BirthdayWhatsAppModal
        enquiry={birthdayWhatsAppState?.enquiry ?? null}
        justAdded={birthdayWhatsAppState?.justAdded}
        onClose={() => setBirthdayWhatsAppState(null)}
      />

      {/* Mandatory Confirmation Guard for all Google Sheet Writes */}
      <ConfirmMutationModal
        request={confirmRequest}
        onClose={() => setConfirmRequest(null)}
      />

      {/* Non-blocking Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg border border-[#E6DFEF] bg-[#1E1B7A] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          <Check className="h-3.5 w-3.5 text-[#2DD4BF]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
