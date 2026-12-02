"use client";

import { useState } from "react";
import { startSubscription } from "@/lib/account-actions";
import { doSignOut } from "@/lib/session-actions";
import { Icon } from "@/components/Icon";
import { PRICE_USD } from "@/lib/account-types";
import type { Account } from "@/lib/account-types";

export default function Paywall({ account }: { account: Account }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const isCeo = account.user.role === "CEO";
  const expired = account.subscription.status === "expired";

  async function pay() {
    setBusy(true); setErr(null);
    try {
      const { paymeUrl } = await startSubscription(account.company.phone || undefined);
      if (paymeUrl) window.location.href = paymeUrl;
      else { setErr("Could not reach the payment gateway. Please try again."); setBusy(false); }
    } catch (e: any) { setErr(e?.message || "Payment could not be started"); setBusy(false); }
  }

  return (
    <div className="paywall-wrap">
      <div className="paywall-card glow-soft">
        <div className="logo glow" style={{ margin: "0 auto 14px" }}><Icon name="leaf" /></div>
        <h1>{expired ? "Your access has paused" : "Activate Papraz"}</h1>
        <p className="paywall-sub">
          {expired
            ? `${account.company.name}'s subscription has ended. Renew to unlock the herd, milk, health, quality and feed modules again.`
            : `Subscribe to keep ${account.company.name} running on Papraz.`}
        </p>

        <div className="paywall-price"><span className="cur">$</span>{PRICE_USD}<span className="per">/month</span></div>
        <ul className="paywall-list">
          <li><Icon name="check" /> All livestock modules</li>
          <li><Icon name="check" /> Unlimited animals & records</li>
          <li><Icon name="check" /> Your whole team included</li>
        </ul>

        {err && <div className="login-err">{err}</div>}

        {isCeo ? (
          <button className="btn btn-pri glow" disabled={busy} onClick={pay}>
            {busy ? "Opening secure checkout…" : <><Icon name="check" /> Pay ${PRICE_USD} with ClicknPay</>}
          </button>
        ) : (
          <div className="paywall-note">Please ask your account owner ({account.company.ownerName || account.company.email || "the CEO"}) to renew the subscription.</div>
        )}

        <button className="btn btn-ghost" style={{ marginTop: 10 }} onClick={() => doSignOut()}><Icon name="logout" /> Sign out</button>
        <div className="paywall-fine">Secure payment via ClicknPay · <a href="/legal#refund">Billing & refund policy</a></div>
      </div>
    </div>
  );
}
