import { SessionLogEntry } from '../types/membership';

interface SessionLogViewProps {
  logs: SessionLogEntry[];
  loading: boolean;
}

export function SessionLogView({ logs, loading }: SessionLogViewProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#E6DFEF] bg-white">
      <div className="border-b border-[#E6DFEF] px-6 py-4">
        <h2 className="font-display text-lg font-semibold text-[#1E1B7A]">Recent Session Log</h2>
        <p className="mt-1 text-sm text-[#554D6B]">
          Audit trail of member check-ins recorded in the Session Log tab of your Google Sheet.
        </p>
      </div>

      {loading ? (
        <div className="divide-y divide-[#E6DFEF]">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex h-12 items-center justify-between px-6">
              <div className="h-3.5 w-32 animate-pulse rounded bg-[#F5F1FA]" />
              <div className="h-3.5 w-40 animate-pulse rounded bg-[#F5F1FA]" />
              <div className="h-3.5 w-28 animate-pulse rounded bg-[#F5F1FA]" />
            </div>
          ))}
        </div>
      ) : logs.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="font-display text-base font-semibold text-[#1E1B7A]">
            No sessions logged yet
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#554D6B]">
            Every time staff click Log Session for an active member, an entry is appended here
            automatically.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E6DFEF] bg-[#FCFAFD] text-xs font-medium text-[#736A8A]">
                <th className="px-6 py-3">Timestamp</th>
                <th className="px-6 py-3">Member</th>
                <th className="px-6 py-3">Plan</th>
                <th className="px-6 py-3">Update</th>
                <th className="px-6 py-3">Logged By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6DFEF] text-sm">
              {logs.map((entry, idx) => (
                <tr key={`${entry.timestamp}-${entry.memberId}-${idx}`} className="hover:bg-[#FCFAFD]/80">
                  <td className="px-6 py-3 font-mono text-xs text-[#554D6B] tabular-nums whitespace-nowrap">
                    {entry.timestamp}
                  </td>
                  <td className="px-6 py-3">
                    <span className="font-medium text-[#1F1A38]">{entry.memberName}</span>
                    <span className="ml-2 font-mono text-xs text-[#736A8A] tabular-nums">
                      {entry.memberId}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-[#554D6B]">{entry.planName}</td>
                  <td className="px-6 py-3 font-mono text-xs text-[#0F766E] tabular-nums">
                    {entry.change}
                  </td>
                  <td className="px-6 py-3 text-xs text-[#736A8A]">{entry.staffEmail || 'Staff'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
