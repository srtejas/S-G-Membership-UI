import { useState } from 'react';
import { AlertTriangle, FileSpreadsheet, Link2, Plus } from 'lucide-react';
import {
  DEFAULT_SPREADSHEET_ID,
  extractSpreadsheetId,
  isLikelyExcelDriveId,
} from '../lib/sheets';

interface WorkbookSetupCardProps {
  currentSpreadsheetId?: string;
  signedInEmail?: string | null;
  onConnectSpreadsheetId: (spreadsheetId: string) => Promise<void>;
  onCreateWorkbook: (customTitle: string) => void;
  onSwitchGoogleAccount?: () => void;
}

export function WorkbookSetupCard({
  currentSpreadsheetId,
  signedInEmail,
  onConnectSpreadsheetId,
  onCreateWorkbook,
  onSwitchGoogleAccount,
}: WorkbookSetupCardProps) {
  const [sheetInput, setSheetInput] = useState('');
  const [newSheetTitle, setNewSheetTitle] = useState('Slide & Glide Membership Ledger');
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(sheetInput);
    if (!id) {
      setError('Please paste a valid Google Sheet or Google Drive link, or a spreadsheet ID.');
      return;
    }
    setConnecting(true);
    setError(null);
    try {
      await onConnectSpreadsheetId(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to that Google Sheet.');
    } finally {
      setConnecting(false);
    }
  };

  const handleConnectDefault = async () => {
    setConnecting(true);
    setError(null);
    try {
      await onConnectSpreadsheetId(DEFAULT_SPREADSHEET_ID);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to connect to the configured Google Sheet.'
      );
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <section className="rounded-xl border border-[#E6DFEF] bg-white p-6">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-[#DB2777]/10 p-2.5 text-[#DB2777]">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1E1B7A]">
              Connect Your Google Sheet
            </h2>
            <p className="mt-1 text-sm text-[#554D6B]">
              This sheet is stored under{' '}
              <span className="font-medium text-[#1F1A38]">tejas09.ravi@gmail.com</span>. Sign
              in with that Google account (or share the sheet with your current account) to open
              it directly.
            </p>
            {signedInEmail && signedInEmail.toLowerCase() !== 'tejas09.ravi@gmail.com' && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[#B45309]">
                <span>Currently signed in as {signedInEmail}.</span>
                {onSwitchGoogleAccount && (
                  <button
                    type="button"
                    onClick={onSwitchGoogleAccount}
                    className="font-semibold text-[#DB2777] hover:underline"
                  >
                    Switch to tejas09.ravi@gmail.com
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#0F766E]">Configured Team Sheet</p>
              <p className="mt-0.5 truncate font-mono text-xs text-[#1F1A38]">
                {DEFAULT_SPREADSHEET_ID}
              </p>
            </div>
            <button
              type="button"
              disabled={connecting}
              onClick={() => void handleConnectDefault()}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-[#DB2777] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>
                {currentSpreadsheetId === DEFAULT_SPREADSHEET_ID
                  ? 'Reconnect Configured Sheet'
                  : 'Connect Configured Sheet'}
              </span>
            </button>
          </div>
        </div>

        {isLikelyExcelDriveId(DEFAULT_SPREADSHEET_ID) && (
          <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-[#B45309]/30 bg-[#B45309]/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-[#92400E]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
            <p>
              <strong className="font-semibold">Tip:</strong> The configured ID{' '}
              <span className="font-mono">{DEFAULT_SPREADSHEET_ID}</span> (
              {DEFAULT_SPREADSHEET_ID.length} chars) looks like an uploaded Excel (
              <span className="font-mono">.xlsx</span>) file on Google Drive rather than a native
              Google Sheet (usually ~44 chars). Open it in Google Drive, choose{' '}
              <strong className="font-semibold">File → Save as Google Sheets</strong>, and paste
              the new Google Sheet link below.
            </p>
          </div>
        )}

        <form onSubmit={handleConnect} className="mt-5 space-y-3">
          <label htmlFor="sheet-url-input" className="block text-xs font-medium text-[#554D6B]">
            Or paste another Google Sheet / Drive link or ID
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="sheet-url-input"
              type="text"
              value={sheetInput}
              onChange={(e) => setSheetInput(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="min-h-10 flex-1 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] placeholder:text-[#736A8A] focus:border-[#DB2777] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={connecting}
              className="min-h-10 rounded-lg border border-[#E6DFEF] bg-white px-4 py-2 text-sm font-medium text-[#1F1A38] transition-colors hover:bg-[#FCFAFD] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {connecting ? 'Connecting...' : 'Open Sheet'}
            </button>
          </div>
          {error && (
            <p className="rounded-lg border border-[#DC2626]/25 bg-[#DC2626]/5 px-3 py-2 text-xs text-[#DC2626]">
              {error}
            </p>
          )}
        </form>
      </section>

      <section className="rounded-xl border border-[#E6DFEF] bg-white p-6">
        <h3 className="font-display text-base font-semibold text-[#1E1B7A]">
          Create a Fresh Template Spreadsheet
        </h3>
        <p className="mt-1 text-xs text-[#554D6B]">
          Creates a new Google Sheet in your account pre-configured with Active Members, Expired
          Members, Plans (Lite, Standard, Plus, Premier), and Session Log tabs.
        </p>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newSheetTitle}
            onChange={(e) => setNewSheetTitle(e.target.value)}
            aria-label="New spreadsheet title"
            className="min-h-10 flex-1 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 text-sm text-[#1F1A38] focus:border-[#DB2777] focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            onClick={() =>
              onCreateWorkbook(newSheetTitle.trim() || 'Slide & Glide Membership Ledger')
            }
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[#7C3AED]/35 bg-[#7C3AED]/5 px-4 py-2 text-sm font-medium text-[#6D28D9] transition-colors hover:bg-[#7C3AED]/10 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Create New Sheet</span>
          </button>
        </div>
      </section>
    </div>
  );
}
