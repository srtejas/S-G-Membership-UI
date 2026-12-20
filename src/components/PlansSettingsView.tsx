import { useEffect, useState } from 'react';
import { Check, Clock, Copy, RotateCcw, Save } from 'lucide-react';
import {
  ActiveMember,
  DurationUnit,
  PlanConfig,
  TrackingMode,
} from '../types/membership';
import {
  buildExpiredFollowUpMessage,
  buildWhatsAppMessage,
  DEFAULT_EXPIRY_WHATSAPP_TEMPLATE,
  DEFAULT_FOLLOWUP_EMAIL,
  DEFAULT_PLANS,
} from '../lib/sheets';
import { computePlanEndDate, todayISO } from '../lib/dateUtils';
import { AUTO_EXPIRE_APPS_SCRIPT } from '../lib/autoExpireScript';

interface PlansSettingsViewProps {
  plans: PlanConfig[];
  whatsappTemplate: string;
  expiryTemplate: string;
  followupEmail: string;
  autoExpireOnSync?: boolean;
  onToggleAutoExpire?: (enabled: boolean) => void;
  onSaveRequest: (
    plans: PlanConfig[],
    template: string,
    expiryTemplate: string,
    followupEmail: string
  ) => void;
}

const TEMPLATE_TOKENS = [
  '{id}',
  '{name}',
  '{plan}',
  '{balance_summary}',
  '{hours_left}',
  '{total_hours}',
  '{expiry_date}',
  '{days_left}',
];

const EXPIRY_TOKENS = ['{id}', '{name}', '{plan}', '{expiry_date}'];

export function PlansSettingsView({
  plans,
  whatsappTemplate,
  expiryTemplate,
  followupEmail,
  autoExpireOnSync = true,
  onToggleAutoExpire,
  onSaveRequest,
}: PlansSettingsViewProps) {
  const [draftPlans, setDraftPlans] = useState<PlanConfig[]>(plans);
  const [draftTemplate, setDraftTemplate] = useState(whatsappTemplate);
  const [draftExpiryTemplate, setDraftExpiryTemplate] = useState(expiryTemplate);
  const [draftEmail, setDraftEmail] = useState(followupEmail);
  const [copiedScript, setCopiedScript] = useState(false);

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(AUTO_EXPIRE_APPS_SCRIPT);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  useEffect(() => {
    setDraftPlans(plans);
  }, [plans]);

  useEffect(() => {
    setDraftTemplate(whatsappTemplate);
  }, [whatsappTemplate]);

  useEffect(() => {
    setDraftExpiryTemplate(expiryTemplate);
  }, [expiryTemplate]);

  useEffect(() => {
    setDraftEmail(followupEmail);
  }, [followupEmail]);

  const updatePlanField = <K extends keyof PlanConfig>(
    index: number,
    field: K,
    value: PlanConfig[K]
  ) => {
    setDraftPlans((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleApplyDefaultFourPlans = () => {
    setDraftPlans(DEFAULT_PLANS);
    if (!draftExpiryTemplate.trim()) {
      setDraftExpiryTemplate(DEFAULT_EXPIRY_WHATSAPP_TEMPLATE);
    }
    if (!draftEmail.trim()) {
      setDraftEmail(DEFAULT_FOLLOWUP_EMAIL);
    }
  };

  const insertToken = (token: string) => {
    setDraftTemplate((prev) => `${prev}${prev.endsWith(' ') || prev === '' ? '' : ' '}${token}`);
  };

  const insertExpiryToken = (token: string) => {
    setDraftExpiryTemplate(
      (prev) => `${prev}${prev.endsWith(' ') || prev === '' ? '' : ' '}${token}`
    );
  };

  const samplePlan = draftPlans[1] ?? draftPlans[0];
  const sampleStart = todayISO();
  const sampleMember: ActiveMember = {
    rowNumber: 2,
    id: 'SG-101',
    name: 'Priya Sharma',
    phone: '+91 98765 43210',
    planSlot: samplePlan.slot,
    planName: samplePlan.name,
    trackingMode: samplePlan.trackingMode,
    sessionsUsed: 3,
    sessionsTotal: Math.max(samplePlan.defaultSessions, 4),
    startDate: sampleStart,
    expiryDate: computePlanEndDate(sampleStart, samplePlan),
    lastSessionDate: sampleStart,
    notes: '',
  };

  const livePreview = buildWhatsAppMessage(
    sampleMember,
    draftTemplate,
    samplePlan.whatsappNote,
    draftPlans
  );

  const liveExpiryPreview = buildExpiredFollowUpMessage(
    {
      id: 'SG-101',
      name: 'Priya Sharma',
      lastPlanName: samplePlan.name,
      expiredOn: sampleMember.expiryDate || sampleStart,
      expiryDate: sampleMember.expiryDate || sampleStart,
    },
    draftExpiryTemplate,
    draftPlans
  );

  return (
    <div className="space-y-6">
      {/* 4 Configurable Plan Slots */}
      <section className="rounded-xl border border-[#E6DFEF] bg-white p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1E1B7A]">
              Four Membership Plans
            </h2>
            <p className="mt-1 text-sm text-[#554D6B]">
              Lite (1 month), Standard (10 sessions / 3 months), Plus (20 sessions / 6 months),
              and Premier (365 days). Saved directly to the Plans tab in Google Sheets.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleApplyDefaultFourPlans}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3.5 py-2 text-xs font-medium text-[#554D6B] transition-colors hover:bg-[#FCFAFD] hover:text-[#1F1A38] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Load Lite / Standard / Plus / Premier</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onSaveRequest(draftPlans, draftTemplate, draftExpiryTemplate, draftEmail)
              }
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#DB2777] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] whitespace-nowrap shrink-0"
            >
              <Save className="h-4 w-4" />
              <span>Save Plans &amp; Templates</span>
            </button>
          </div>
        </div>

        <div className="mt-6 divide-y divide-[#E6DFEF] border-t border-[#E6DFEF]">
          {draftPlans.map((plan, index) => (
            <div
              key={plan.slot}
              className="grid grid-cols-1 gap-4 py-5 lg:grid-cols-12 lg:items-end"
            >
              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-[#736A8A]">
                  {plan.slot} name
                </label>
                <input
                  type="text"
                  value={plan.name}
                  onChange={(e) => updatePlanField(index, 'name', e.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm font-medium text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-[#736A8A]">Tracking mode</label>
                <select
                  value={plan.trackingMode}
                  onChange={(e) =>
                    updatePlanField(index, 'trackingMode', e.target.value as TrackingMode)
                  }
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
                >
                  <option value="Duration">Duration</option>
                  <option value="Sessions">Sessions</option>
                  <option value="Both">Both</option>
                </select>
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-medium text-[#736A8A]">
                  Default sessions
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={plan.trackingMode === 'Duration'}
                  value={plan.defaultSessions}
                  onChange={(e) =>
                    updatePlanField(index, 'defaultSessions', Math.max(0, Number(e.target.value)))
                  }
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] tabular-nums focus:border-[#DB2777] focus:bg-white focus:outline-none disabled:opacity-45"
                />
              </div>

              <div className="lg:col-span-3">
                <label className="block text-xs font-medium text-[#736A8A]">Validity span</label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="number"
                    min={0}
                    value={plan.durationValue}
                    onChange={(e) =>
                      updatePlanField(
                        index,
                        'durationValue',
                        Math.max(0, Number(e.target.value))
                      )
                    }
                    className="min-h-10 w-20 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 font-mono text-sm text-[#1F1A38] tabular-nums focus:border-[#DB2777] focus:bg-white focus:outline-none"
                  />
                  <select
                    value={plan.durationUnit}
                    onChange={(e) =>
                      updatePlanField(index, 'durationUnit', e.target.value as DurationUnit)
                    }
                    className="min-h-10 flex-1 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
                  >
                    <option value="months">Months</option>
                    <option value="days">Days</option>
                  </select>
                </div>
              </div>

              <div className="lg:col-span-3">
                <label className="block text-xs font-medium text-[#736A8A]">
                  Plan WhatsApp note
                </label>
                <input
                  type="text"
                  value={plan.whatsappNote}
                  onChange={(e) => updatePlanField(index, 'whatsappNote', e.target.value)}
                  placeholder="Optional footer line"
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Post-Session WhatsApp Template */}
      <section className="rounded-xl border border-[#E6DFEF] bg-white p-6">
        <h2 className="font-display text-lg font-semibold text-[#1E1B7A]">
          Post-Session WhatsApp Message (+91)
        </h2>
        <p className="mt-1 text-sm text-[#554D6B]">
          Pre-fills automatically after logging a session. Click any placeholder to insert it.
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {TEMPLATE_TOKENS.map((token) => (
            <button
              key={token}
              type="button"
              onClick={() => insertToken(token)}
              className="rounded-md border border-[#E6DFEF] bg-[#FCFAFD] px-2.5 py-1 font-mono text-xs text-[#1F1A38] transition-colors hover:bg-[#F5F1FA]"
            >
              {token}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <label
              htmlFor="default-whatsapp-template"
              className="block text-xs font-medium text-[#736A8A]"
            >
              Template text
            </label>
            <textarea
              id="default-whatsapp-template"
              rows={5}
              value={draftTemplate}
              onChange={(e) => setDraftTemplate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] p-3.5 text-sm leading-relaxed text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <p className="text-xs font-medium text-[#736A8A]">Live preview ({samplePlan.name})</p>
            <div className="mt-1.5 min-h-[132px] whitespace-pre-wrap rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] p-3.5 text-sm leading-relaxed text-[#1F1A38]">
              {livePreview}
            </div>
          </div>
        </div>
      </section>

      {/* Expired Follow-Up Email & WhatsApp Template */}
      <section className="rounded-xl border border-[#E6DFEF] bg-white p-6">
        <h2 className="font-display text-lg font-semibold text-[#1E1B7A]">
          Expired Member Follow-Up Reminder
        </h2>
        <p className="mt-1 text-sm text-[#554D6B]">
          When an active member passes their end date and moves to Expired Members, this email
          recipient and WhatsApp follow-up message template are prepared automatically.
        </p>

        <div className="mt-4 max-w-md">
          <label htmlFor="followup-email" className="block text-xs font-medium text-[#736A8A]">
            Follow-up reminder email recipient
          </label>
          <input
            id="followup-email"
            type="email"
            value={draftEmail}
            onChange={(e) => setDraftEmail(e.target.value)}
            placeholder="tejas09.ravi@gmail.com"
            className="mt-1.5 min-h-10 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {EXPIRY_TOKENS.map((token) => (
            <button
              key={token}
              type="button"
              onClick={() => insertExpiryToken(token)}
              className="rounded-md border border-[#E6DFEF] bg-[#FCFAFD] px-2.5 py-1 font-mono text-xs text-[#1F1A38] transition-colors hover:bg-[#F5F1FA]"
            >
              {token}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <label
              htmlFor="expiry-whatsapp-template"
              className="block text-xs font-medium text-[#736A8A]"
            >
              Expiry WhatsApp follow-up template
            </label>
            <textarea
              id="expiry-whatsapp-template"
              rows={4}
              value={draftExpiryTemplate}
              onChange={(e) => setDraftExpiryTemplate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] p-3.5 text-sm leading-relaxed text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <p className="text-xs font-medium text-[#736A8A]">Live expiry follow-up preview</p>
            <div className="mt-1.5 min-h-[110px] whitespace-pre-wrap rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] p-3.5 text-sm leading-relaxed text-[#1F1A38]">
              {liveExpiryPreview}
            </div>
          </div>
        </div>
      </section>

      {/* Automatic Expiry & Daily Google Apps Script */}
      <section className="rounded-xl border border-[#E6DFEF] bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-[#0F766E]/10 p-2 text-[#0F766E]">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1E1B7A]">
                Automatic Membership Expiry
              </h2>
              <p className="mt-1 text-sm text-[#554D6B]">
                Automatically move members past their end date (in IST) from{' '}
                <strong className="font-medium text-[#1F1A38]">Active Members</strong> to{' '}
                <strong className="font-medium text-[#1F1A38]">Expired Members</strong>.
              </p>
            </div>
          </div>

          {onToggleAutoExpire && (
            <label className="inline-flex cursor-pointer items-center gap-2.5 shrink-0 select-none">
              <span className="text-xs font-medium text-[#554D6B]">
                {autoExpireOnSync ? 'Auto-expire on Sync: ON' : 'Auto-expire on Sync: OFF'}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={autoExpireOnSync}
                onClick={() => onToggleAutoExpire(!autoExpireOnSync)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  autoExpireOnSync ? 'bg-[#0F766E]' : 'bg-[#D4CBE0]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    autoExpireOnSync ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </label>
          )}
        </div>

        <div className="mt-5 rounded-xl border border-[#E6DFEF] bg-[#FCFAFD] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#1E1B7A]">
                Nightly Google Apps Script (Runs Even When App Is Closed)
              </p>
              <p className="mt-0.5 text-xs text-[#554D6B]">
                1. Open Sheet → <strong>Extensions → Apps Script</strong> · 2. Paste &amp; Save ·
                3. Run <span className="font-mono text-[#1F1A38]">autoExpireMembers</span> once,
                then run <span className="font-mono text-[#1F1A38]">setupDailyTrigger</span> once.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyScript()}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#DB2777] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] whitespace-nowrap"
            >
              {copiedScript ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Apps Script Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Apps Script</span>
                </>
              )}
            </button>
          </div>

          <details className="mt-3">
            <summary className="cursor-pointer text-xs font-medium text-[#6D28D9] hover:underline">
              Preview script code
            </summary>
            <pre className="mt-2 max-h-64 overflow-auto rounded-lg border border-[#E6DFEF] bg-white p-3 font-mono text-[11px] leading-relaxed text-[#1F1A38]">
              {AUTO_EXPIRE_APPS_SCRIPT}
            </pre>
          </details>
        </div>
      </section>
    </div>
  );
}
