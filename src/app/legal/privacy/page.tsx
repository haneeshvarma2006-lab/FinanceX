import type { Metadata } from 'next';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: 'Privacy notice' };

export default function PrivacyPage() {
  return (
    <>
      <h1 className="font-display text-4xl leading-[1.05] font-bold tracking-display text-balance text-text-primary sm:text-5xl">
        Privacy notice
      </h1>
      <p className="numeric -mt-1 text-sm text-text-muted">Version 2026-12-29 · Draft</p>

      <p className="mt-2 border-y border-border-subtle py-4 text-sm leading-relaxed">
        <strong>This is a draft, not reviewed by a lawyer.</strong> It accurately describes what the
        software does today. It has not been assessed against the DPDP Act, the GDPR, or any other
        regime, and no such compliance is claimed.
      </p>

      <h2>What is collected</h2>
      <ul>
        <li>Your name, email address, time zone and base currency.</li>
        <li>
          Your date of birth, used for the age check at sign-up. It is stored on your account and is
          not shared with anyone.
        </li>
        <li>
          A password, stored only as an argon2id hash. The original is never written down and cannot
          be recovered from the hash.
        </li>
        <li>
          Everything you enter: accounts, transactions, budgets, subscriptions, trades, executions
          and notes — including handwritten diary pages, stored as the pen strokes you made.
        </li>
        <li>
          Names and amounts you type when you split a bill with friends. Those people are not
          contacted by us and get no account: a reminder is only sent if you send it yourself. The
          link in it needs no account and works for 30 days. Whoever has it sees your first name,
          what that friend owes you, what each part was for, and your UPI ID if you added one.
        </li>
        <li>
          A security log of sign-ins, sign-outs, failed attempts and account changes, including IP
          address and browser, so you can see access you did not expect.
        </li>
        <li>A record of what you consented to, when, and which version you agreed to.</li>
      </ul>

      <h2>What is not collected</h2>
      <ul>
        <li>
          No bank, card or brokerage credentials. {brand.name} connects to no financial institution
          and has no mechanism to do so.
        </li>
        <li>No government identity documents. None are requested and none are accepted.</li>
        <li>No analytics, advertising or third-party tracking.</li>
        <li>No fonts, scripts or styles loaded from another origin.</li>
      </ul>

      <h2>Who it is shared with</h2>
      <p>
        Your records are shared with nobody. {brand.name} has no analytics provider, no email
        provider and no payment provider. Handwritten pages are stored as you drew them and are
        never sent anywhere to be read. Bills you scan and bank statements you import are read on
        your own device: the file and its password stay there, and only the payments found in it are
        sent to us. If that changes, this notice changes with it and its version is bumped.
      </p>

      <h2>Automatic tracking</h2>
      <p>
        Off unless you turn it on. You choose which messages your phone passes to {brand.name}. We
        read the amount, the name, the reference number and whether money came in or went out, save
        those as a payment, and do not keep the message. Turn it off at any time from Finance → Auto
        tracking.
      </p>
      <p>
        Our Android app can do this if you allow it to read notifications. It reads new ones only,
        and only from the apps you tick, such as Google Pay or your messages app. The ones about a
        payment are sent to us; everything else, and every one-time password, stays on your phone. A
        message you share to the app yourself is read on your phone, and only the payment you save
        is sent. If you use another app to forward messages, it is made by someone else and has its
        own privacy terms.
      </p>

      <h2>Bill photos</h2>
      <p>
        When you choose to keep a bill&apos;s photo, a smaller copy is made on your device — which
        removes its location, camera and time details — and stored in a private file store run by
        Cloudflare, the company that hosts {brand.name}. It has no public link: it opens only
        through {brand.name}, only for your signed-in account. You can delete any photo, and
        deleting your account deletes them all.
      </p>

      <h2>Live markets</h2>
      <p>
        Crypto prices on Live markets come from Binance&apos;s public market-data service, which
        your browser connects to directly, so Binance sees your IP address, as any website you visit
        would. Nothing about you or your account is sent: only which coins to stream. Prices for
        gold, forex and shares are fetched by {brand.name}&apos;s server from a market-data provider
        (Alpha Vantage or Twelve Data), which receives only the symbols asked for, never who asked.
        Which markets you watch is kept in your browser, not on our servers.
      </p>

      <h2>Weather</h2>
      <p>
        The weather on Today comes from Open-Meteo. Our server asks for it with the town your
        internet connection appears to be in, or the city you type in the app, rounded to about ten
        kilometres. Open-Meteo is never told who asked, and we do not store where you were. Your
        phone&apos;s own location is not used.
      </p>

      <h2>Email</h2>
      <p>
        Marketing email is off unless you switch it on. Every optional email carries an unsubscribe
        link and a <code>List-Unsubscribe</code> header. Essential account email continues while
        your account is open. No email provider is configured at present, so nothing is being sent.
      </p>

      <h2>How long it is kept</h2>
      <p>
        Until you delete it. Deleting your account removes your records immediately and permanently;
        there is no archive copy to restore from.
      </p>

      <h2>Your controls</h2>
      <ul>
        <li>Export everything as JSON from Settings → Privacy &amp; data.</li>
        <li>See and end any active session from Settings → Security.</li>
        <li>Change or withdraw email consent at any time from Settings → Email.</li>
        <li>Delete your account, and everything in it, permanently.</li>
      </ul>

      <h2>Security</h2>
      <p>
        Passwords are hashed with argon2id. Session tokens are stored only as hashes. Every request
        runs under a nonce-based Content Security Policy. Access to your records is scoped to your
        account in the database layer, and that boundary is covered by automated tests.
      </p>
      <p>
        No independent security audit or penetration test has been carried out. No certification of
        any kind is held or implied.
      </p>
    </>
  );
}
