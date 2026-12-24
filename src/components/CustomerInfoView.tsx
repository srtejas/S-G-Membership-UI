import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookUser,
  FileSpreadsheet,
  MessageCircle,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { CustomerContact } from '../types/membership';
import {
  extractIndianLocalDigits,
  formatPhoneWithPlus91,
  matchesMemberSearch,
} from '../lib/dateUtils';
import { normalizePhoneForWhatsApp } from '../lib/sheets';

interface CustomerInfoViewProps {
  contacts: CustomerContact[];
  loading: boolean;
  missingCustomerTab: boolean;
  onInitializeTabs: () => void;
  onAddCustomer: (name: string, phone: string) => void;
}

export function CustomerInfoView({
  contacts,
  loading,
  missingCustomerTab,
  onInitializeTabs,
  onAddCustomer,
}: CustomerInfoViewProps) {
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const existingByDigits = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of contacts) {
      const digits = extractIndianLocalDigits(c.phone);
      if (digits.length === 10 && !map.has(digits)) {
        map.set(digits, c.name || 'Customer');
      }
    }
    return map;
  }, [contacts]);

  const enteredDigits = extractIndianLocalDigits(phoneInput);
  const quickAddDuplicateName =
    enteredDigits.length === 10 ? existingByDigits.get(enteredDigits) : undefined;

  const handleQuickAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const digits = extractIndianLocalDigits(phoneInput);

    if (!cleanName) {
      setFormError('Please enter the customer name.');
      return;
    }
    if (digits.length !== 10) {
      setFormError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    const existing = existingByDigits.get(digits);
    if (existing) {
      setFormError(
        `Duplicate filtered out: ${formatPhoneWithPlus91(digits)} is already saved under "${existing}".`
      );
      return;
    }

    setFormError(null);
    onAddCustomer(cleanName, formatPhoneWithPlus91(digits));
    setNameInput('');
    setPhoneInput('');
  };

  const filteredContacts = useMemo(() => {
    if (!searchQuery.trim()) return contacts;
    return contacts.filter((c) =>
      matchesMemberSearch(searchQuery, { name: c.name, phone: c.phone })
    );
  }, [contacts, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Add Customer Form at the Top */}
      <section className="rounded-xl border border-[#E6DFEF] bg-white p-5">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#1E1B7A]">
          <BookUser className="h-4 w-4 text-[#DB2777]" />
          <span>Add Customer</span>
        </h2>

        <form onSubmit={handleQuickAddSubmit} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label htmlFor="cust-name" className="block text-xs font-medium text-[#554D6B]">
              Customer Name
            </label>
            <input
              id="cust-name"
              type="text"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="e.g. Rajeshwari"
              className="mt-1 w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 py-2 text-sm text-[#1F1A38] placeholder:text-[#9A90B0] focus:border-[#8B5CF6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/20"
            />
          </div>

          <div className="sm:col-span-4">
            <label htmlFor="cust-phone" className="block text-xs font-medium text-[#554D6B]">
              Contact Number (India)
            </label>
            <div className="mt-1 flex items-center overflow-hidden rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] focus-within:border-[#8B5CF6] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#8B5CF6]/20">
              <span className="border-r border-[#E6DFEF] bg-[#F6F2FA] px-2.5 py-2 font-mono text-xs font-medium text-[#554D6B]">
                +91
              </span>
              <input
                id="cust-phone"
                type="tel"
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="98765 43210"
                className="w-full bg-transparent px-3 py-2 font-mono text-sm text-[#1F1A38] placeholder:text-[#9A90B0] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-end sm:col-span-3">
            <button
              type="submit"
              disabled={loading || Boolean(quickAddDuplicateName)}
              className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#DB2777] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span>Save Customer</span>
            </button>
          </div>
        </form>

        {quickAddDuplicateName && !formError && (
          <p className="mt-2.5 flex items-center gap-1.5 text-xs text-[#B45309]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              Duplicate detected — {formatPhoneWithPlus91(enteredDigits)} is already saved under{' '}
              <strong>{quickAddDuplicateName}</strong>.
            </span>
          </p>
        )}

        {formError && (
          <p className="mt-2.5 flex items-center gap-1.5 text-xs text-[#DC2626]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{formError}</span>
          </p>
        )}
      </section>

      {/* Missing Tab Callout */}
      {missingCustomerTab && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#8B5CF6]/35 bg-[#F6F2FA] px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1E1B7A]">
            <FileSpreadsheet className="h-4 w-4 text-[#6D28D9]" />
            <span>&ldquo;Customer Information&rdquo; tab not created yet</span>
          </div>
          <button
            type="button"
            onClick={onInitializeTabs}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#5B21B6] whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Create Customer Tab</span>
          </button>
        </div>
      )}

      {/* Unique Customers Count & Directory */}
      <section className="overflow-hidden rounded-xl border border-[#E6DFEF] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#E6DFEF] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-display text-base font-semibold text-[#1E1B7A]">
              Unique Customers
            </h2>
            <span className="font-mono text-lg font-semibold text-[#DB2777] tabular-nums">
              {existingByDigits.size}
            </span>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#736A8A]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or phone..."
              className="w-full rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] py-2 pl-9 pr-8 text-xs text-[#1F1A38] placeholder:text-[#9A90B0] focus:border-[#8B5CF6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear customer search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#736A8A] hover:text-[#1F1A38]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E6DFEF] bg-[#FCFAFD] text-xs text-[#736A8A]">
              <tr>
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Contact Number</th>
                <th className="px-5 py-3 text-right font-medium">WhatsApp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6DFEF]">
              {filteredContacts.map((customer) => {
                const waDigits = normalizePhoneForWhatsApp(customer.phone);
                return (
                  <tr
                    key={`${customer.rowNumber}-${customer.phone}`}
                    className="transition-colors hover:bg-[#FCFAFD]"
                  >
                    <td className="px-5 py-3 font-medium text-[#1F1A38]">{customer.name}</td>
                    <td className="px-5 py-3 font-mono text-xs text-[#554D6B] tabular-nums">
                      {formatPhoneWithPlus91(customer.phone) || customer.phone}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {waDigits ? (
                        <a
                          href={`https://wa.me/${waDigits}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-[#14B8A6]/35 bg-[#14B8A6]/[0.08] px-2.5 py-1 text-xs font-medium text-[#0F766E] transition-colors hover:bg-[#14B8A6]/[0.16]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Chat</span>
                        </a>
                      ) : (
                        <span className="text-xs text-[#9A90B0]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredContacts.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-5 py-12 text-center text-sm text-[#736A8A]">
                    {contacts.length === 0
                      ? 'No customer contacts saved yet. Add one above.'
                      : `No customers matched "${searchQuery}".`}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
