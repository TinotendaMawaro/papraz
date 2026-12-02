import Link from "next/link";
import { Icon } from "@/components/Icon";
import { PRICE_USD, TRIAL_DAYS } from "@/lib/account-types";

const PILLARS = [
  { em: "🌱", nm: "Farm", on: false }, { em: "💰", nm: "Money", on: false },
  { em: "📦", nm: "Stock", on: false }, { em: "🐄", nm: "Livestock", on: true },
  { em: "📈", nm: "Profit", on: false }, { em: "🌦️", nm: "Risk", on: false },
  { em: "🤝", nm: "Customers", on: false }, { em: "🏦", nm: "Finance", on: false },
];

const FEATURES = [
  { ic: "cow", t: "Herd & lifecycle", s: "Age-based groups, automatic movements, the full breeding cycle from AI to calving with timed reminders." },
  { ic: "milk", t: "Daily milk records", s: "AM/PM yield per cow, live totals, and clean charts the whole team can read." },
  { ic: "drop", t: "Milk quality", s: "Per-cow somatic cell counts with penalty-level alerts, plus weekly composition tracking." },
  { ic: "steth", t: "Health & vet", s: "Vaccinations, deworming and dipping on auto-reminders, with a drug store that flags low stock." },
  { ic: "wheat", t: "Nutrition & feed", s: "Daily rations that draw down stock automatically and warn you before feed runs out." },
  { ic: "bell", t: "It tells you what's due", s: "Papraz watches every date so your team acts on time — nothing slips." },
];

export default function Landing() {
  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-brand"><div className="logo glow"><Icon name="leaf" /></div><b>Papraz</b></div>
        <div className="lp-nav-links">
          <Link href="/legal" className="lp-link">Policies</Link>
          <Link href="/login" className="lp-link">Sign in</Link>
          <Link href="/signup" className="btn btn-pri glow lp-cta"><Icon name="leaf" /> Start free</Link>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-badge">The Farm Business Operating System</div>
        <h1>Run your farm like a<br /><span className="lp-grad">serious business.</span></h1>
        <p className="lp-sub">Papraz turns the daily chaos of a dairy — the herd, the milk, the health, the feed — into one calm system that remembers every date, does the maths, and tells your team exactly what to do next.</p>
        <div className="lp-hero-cta">
          <Link href="/signup" className="btn btn-pri glow"><Icon name="leaf" /> Start {TRIAL_DAYS}-day free trial</Link>
          <Link href="/login" className="btn btn-ghost">Explore the demo</Link>
        </div>
        <div className="lp-note">No card to start · ${PRICE_USD}/month after trial · cancel anytime</div>
      </section>

      <section className="lp-pillars">
        <div className="lp-section-h"><span>One platform · eight pillars</span><h2>Built to run the whole business</h2></div>
        <div className="lp-pillar-grid">
          {PILLARS.map((p) => (
            <div key={p.nm} className={"lp-pillar" + (p.on ? " on" : "")}>
              <div className="lp-pillar-em">{p.em}</div>
              <div className="lp-pillar-nm">{p.nm}</div>
              {p.on ? <span className="lp-live">Live now</span> : <span className="lp-soon">Soon</span>}
            </div>
          ))}
        </div>
      </section>

      <section className="lp-features">
        <div className="lp-section-h"><span>Livestock module · available today</span><h2>Everything a dairy needs, automated</h2></div>
        <div className="lp-feature-grid">
          {FEATURES.map((f) => (
            <div key={f.t} className="lp-feature">
              <div className="lp-feature-ic glow"><Icon name={f.ic} /></div>
              <b>{f.t}</b>
              <p>{f.s}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="lp-pricing">
        <div className="lp-price-card glow-soft">
          <div className="lp-price-tag">Simple pricing</div>
          <div className="lp-price"><span className="cur">$</span>{PRICE_USD}<span className="per">/month</span></div>
          <div className="lp-price-sub">per farm account · {TRIAL_DAYS} days free</div>
          <ul className="lp-price-list">
            <li><Icon name="check" /> All livestock modules</li>
            <li><Icon name="check" /> Unlimited animals & records</li>
            <li><Icon name="check" /> Manager, CEO & viewer roles</li>
            <li><Icon name="check" /> Automatic reminders & reports</li>
            <li><Icon name="check" /> Pay securely with ClicknPay</li>
          </ul>
          <Link href="/signup" className="btn btn-pri glow"><Icon name="leaf" /> Create your account</Link>
        </div>
      </section>

      <footer className="lp-foot">
        <div className="lp-brand"><div className="logo glow"><Icon name="leaf" /></div><b>Papraz</b></div>
        <div className="lp-foot-links">
          <Link href="/legal">Terms</Link>
          <Link href="/legal#privacy">Privacy</Link>
          <Link href="/legal#refund">Billing</Link>
          <Link href="/login">Sign in</Link>
        </div>
        <div className="lp-foot-copy">© {new Date().getFullYear()} Papraz · Farm Operating System</div>
      </footer>
    </div>
  );
}
