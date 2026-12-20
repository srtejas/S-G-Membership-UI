import { useState } from 'react';
import { ArrowLeft, CreditCard, Mail, ShieldCheck } from 'lucide-react';

const LOGO_SRC = '/assets/aistudio/Raw_logo_1771e965.png';
const CONTACT_EMAIL = 'tejas09.ravi@gmail.com';
const LAST_UPDATED = 'December 20, 2026';

export function PrivacyPolicyView() {
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-[#FCFAFD] text-[#1F1A38]">
      <div className="h-1.5 w-full bg-gradient-to-r from-[#EC1C7A] via-[#8B5CF6] to-[#14B8A6]" />

      <header className="border-b border-[#E6DFEF] bg-white px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
          <a href="/" className="flex items-center gap-3 min-w-0">
            {!logoFailed ? (
              <img
                src={LOGO_SRC}
                alt="Slide & Glide"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="h-10 w-auto object-contain shrink-0"
              />
            ) : (
              <span className="font-display text-base font-bold text-[#1E1B7A] whitespace-nowrap">
                Slide &amp; Glide
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-[#1E1B7A]">
                Slide &amp; Glide Membership
              </p>
              <p className="truncate text-[11px] text-[#736A8A]">
                Kids Play &amp; Party Area, Nagarbhavi
              </p>
            </div>
          </a>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/card"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-[#FCFAFD] px-3 py-1.5 text-xs font-medium text-[#1E1B7A] transition-colors hover:bg-[#F5F1FA] whitespace-nowrap"
            >
              <CreditCard className="h-3.5 w-3.5 text-[#DB2777]" />
              <span>Digital Card</span>
            </a>
            <a
              href="/"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6DFEF] bg-white px-3 py-1.5 text-xs font-medium text-[#554D6B] transition-colors hover:bg-[#FCFAFD] hover:text-[#1E1B7A] whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Home</span>
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <article className="rounded-2xl border border-[#E6DFEF] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            <ShieldCheck className="h-4 w-4" />
            <span>Privacy Policy</span>
          </div>

          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#1E1B7A] sm:text-3xl">
            Privacy Policy
          </h1>
          <p className="mt-1.5 text-xs text-[#736A8A]">
            Slide &amp; Glide - Kids Play &amp; Party Area, Nagarbhavi · Last updated {LAST_UPDATED}
          </p>

          <div className="mt-6 space-y-6 text-sm leading-relaxed text-[#433B59]">
            <section>
              <h2 className="font-display text-base font-semibold text-[#1E1B7A]">
                1. Overview
              </h2>
              <p className="mt-2">
                Slide &amp; Glide Membership (&ldquo;the Application&rdquo;) helps staff at Slide
                &amp; Glide - Kids Play &amp; Party Area, Nagarbhavi manage play memberships,
                session balances, birthday enquiries, and digital membership cards using the
                business&rsquo;s own Google Sheets workbook.
              </p>
            </section>

            <section>
              <h2 className="font-display text-base font-semibold text-[#1E1B7A]">
                2. Information We Access &amp; Collect
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="font-semibold text-[#1F1A38]">Staff Google Account:</strong>{' '}
                  When staff sign in with Google, we receive basic profile details (such as email
                  address) and temporary Google Sheets permission strictly to read and update the
                  authorized membership spreadsheet.
                </li>
                <li>
                  <strong className="font-semibold text-[#1F1A38]">
                    Membership &amp; Birthday Records:
                  </strong>{' '}
                  Names, Membership IDs, phone numbers, membership tier, visit counts, validity
                  dates, and birthday party enquiry details entered by staff and stored in the
                  business&rsquo;s Google Sheet.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="font-display text-base font-semibold text-[#1E1B7A]">
                3. How We Use Information
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>Track active and expired memberships, remaining hours, and validity dates.</li>
                <li>Prepare WhatsApp membership updates, renewal reminders, and birthday replies.</li>
                <li>
                  Display active, non-expired digital membership cards so members can verify their
                  validity and remaining benefits.
                </li>
                <li>Manage birthday party enquiries and completed bookings.</li>
              </ul>
            </section>

            <section>
              <h2 className="font-display text-base font-semibold text-[#1E1B7A]">
                4. Digital Membership Card Privacy
              </h2>
              <p className="mt-2">
                Public digital membership cards only display active, non-expired memberships with
                minimal details (member name, Membership ID, membership tier, validity dates, and
                remaining benefits). Phone numbers displayed on public digital cards are masked, and
                internal notes, staff emails, and expired records are never shown publicly.
              </p>
            </section>

            <section>
              <h2 className="font-display text-base font-semibold text-[#1E1B7A]">
                5. Google API Services &amp; Limited Use
              </h2>
              <p className="mt-2">
                The Application&rsquo;s use and transfer of information received from Google APIs
                adheres to the Google API Services User Data Policy, including the Limited Use
                requirements. We do not sell Google user data, use it for advertising, or share it
                with third-party data brokers.
              </p>
            </section>

            <section>
              <h2 className="font-display text-base font-semibold text-[#1E1B7A]">
                6. Data Storage, Security &amp; Retention
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  Primary membership and birthday records remain in the business&rsquo;s authorized
                  Google Sheet under Google&rsquo;s security controls.
                </li>
                <li>
                  Staff Google Sheets access tokens are held only in browser memory for the active
                  session and are never stored in persistent browser storage.
                </li>
                <li>
                  All traffic between the Application, Google services, and API endpoints is
                  encrypted over HTTPS.
                </li>
                <li>
                  Records are retained only as long as needed for membership management and customer
                  support.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="font-display text-base font-semibold text-[#1E1B7A]">
                7. Your Choices &amp; Deletion Requests
              </h2>
              <p className="mt-2">
                Members or parents may request correction or deletion of their membership or
                birthday enquiry details at any time. Staff may revoke the Application&rsquo;s
                Google account access anytime from their Google Account security settings.
              </p>
            </section>

            <section className="rounded-xl border border-[#E6DFEF] bg-[#FCFAFD] p-4">
              <h2 className="font-display text-sm font-semibold text-[#1E1B7A]">
                8. Contact Us
              </h2>
              <p className="mt-1.5 text-sm text-[#554D6B]">
                For privacy questions, data corrections, or deletion requests, please contact:
              </p>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="mt-2 inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#DB2777] hover:underline"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>{CONTACT_EMAIL}</span>
              </a>
            </section>
          </div>
        </article>
      </main>

      <footer className="border-t border-[#E6DFEF] bg-white px-4 py-4 text-center text-xs text-[#736A8A]">
        Slide &amp; Glide - Kids Play &amp; Party Area, Nagarbhavi
      </footer>
    </div>
  );
}
