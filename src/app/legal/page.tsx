import Link from "next/link";
import { Icon } from "@/components/Icon";
import { PRICE_USD, TRIAL_DAYS } from "@/lib/account-types";

export const metadata = { title: "Papraz · Terms & Policies" };

export default function LegalPage() {
  return (
    <div className="legal-wrap">
      <header className="legal-top">
        <Link href="/" className="legal-back"><Icon name="chevL" /> Back</Link>
        <div className="legal-brand"><div className="logo glow"><Icon name="leaf" /></div><b>Papraz</b></div>
      </header>

      <div className="legal-body">
        <h1>Terms & Policies</h1>
        <p className="legal-updated">Last updated: {new Date().getFullYear()} · These policies govern use of the Papraz Farm Operating System.</p>

        <nav className="legal-nav">
          <a href="#terms">Terms of Service</a>
          <a href="#privacy">Privacy Policy</a>
          <a href="#refund">Billing & Refunds</a>
          <a href="#acceptable">Acceptable Use</a>
        </nav>

        <section id="terms">
          <h2>1. Terms of Service</h2>
          <p>Papraz ("the Service") is a subscription software product that helps farms manage livestock, milk, herd health, feed and related records. By creating an account you agree to these terms on behalf of yourself and your organisation.</p>
          <ul>
            <li>You are responsible for the accuracy of the data you enter and for keeping your login credentials secure.</li>
            <li>Each account belongs to one farm/company. The person who creates the account is its owner (CEO) and may invite managers and viewers.</li>
            <li>Roles: the <b>Manager</b> records and edits operational data; the <b>CEO/Owner</b> additionally manages the company profile, team and billing; <b>Viewers</b> have read-only access.</li>
            <li>We may update the Service and these terms. Material changes will be notified in-app.</li>
            <li>The Service is provided "as is". Papraz is a record-keeping and decision-support tool and does not replace professional veterinary or financial advice.</li>
          </ul>
        </section>

        <section id="privacy">
          <h2>2. Privacy Policy</h2>
          <p>We collect only what the Service needs to work: your account details (name, email, phone, optional profile picture), your company profile, and the farm records you enter.</p>
          <ul>
            <li>Your farm data is private to your account and visible only to users you invite.</li>
            <li>We do not sell your data. Payment is processed by our payment partner (ClicknPay); we store only a payment reference and status, never card details.</li>
            <li>Data is stored on managed cloud infrastructure. You may request export or deletion of your account data at any time.</li>
            <li>We use your email only for account, billing and (in future, with your consent) service notifications.</li>
          </ul>
        </section>

        <section id="refund">
          <h2>3. Billing & Refunds</h2>
          <ul>
            <li>New accounts include a {TRIAL_DAYS}-day free trial with full access. No payment is taken to start the trial.</li>
            <li>After the trial, the subscription is <b>${PRICE_USD} per month</b> per farm account, billed through ClicknPay.</li>
            <li>Access continues for the period you have paid for. If payment is not completed, the account moves to read-only / locked until renewed.</li>
            <li>Because the Service is delivered immediately, payments are generally non-refundable. If you were charged in error, contact us within 7 days and we will review it in good faith.</li>
            <li>You may cancel at any time; cancellation stops future billing and access ends at the end of the paid period.</li>
          </ul>
        </section>

        <section id="acceptable">
          <h2>4. Acceptable Use</h2>
          <ul>
            <li>Do not use the Service for unlawful purposes or to store data you have no right to hold.</li>
            <li>Do not attempt to breach security, disrupt the Service, or access other accounts.</li>
            <li>We may suspend accounts that violate these terms.</li>
          </ul>
          <p style={{ marginTop: 18 }}>Questions about these policies? Contact your Papraz account administrator.</p>
        </section>

        <div className="legal-foot">
          <Link href="/signup" className="btn btn-pri" style={{ maxWidth: 260, margin: "0 auto" }}><Icon name="leaf" /> Create your account</Link>
        </div>
      </div>
    </div>
  );
}
