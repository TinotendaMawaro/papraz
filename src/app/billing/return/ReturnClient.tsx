"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { confirmPayment } from "@/lib/account-actions";
import { Icon } from "@/components/Icon";

export default function ReturnClient({ clientReference }: { clientReference: string }) {
  const router = useRouter();
  const [state, setState] = useState<"checking" | "success" | "pending" | "failed">("checking");

  useEffect(() => {
    let cancelled = false;
    let tries = 0;
    async function poll() {
      tries++;
      try {
        const { status } = await confirmPayment(clientReference);
        if (cancelled) return;
        if (status === "SUCCESS") { setState("success"); setTimeout(() => router.push("/?welcome=1"), 1600); return; }
        if (status === "FAILED") { setState("failed"); return; }
      } catch { /* keep trying */ }
      if (cancelled) return;
      if (tries >= 6) { setState("pending"); return; }
      setTimeout(poll, 2500);
    }
    poll();
    return () => { cancelled = true; };
  }, [clientReference, router]);

  return (
    <div className="paywall-wrap">
      <div className="paywall-card glow-soft" style={{ textAlign: "center" }}>
        <div className="logo glow" style={{ margin: "0 auto 16px" }}><Icon name="leaf" /></div>
        {state === "checking" && (<>
          <div className="spinner" /><h1>Checking payment…</h1>
          <p className="paywall-sub">Confirming your payment with ClicknPay. This takes a few seconds.</p>
        </>)}
        {state === "success" && (<>
          <div className="pay-ok glow"><Icon name="check" /></div>
          <h1>You're all set!</h1>
          <p className="paywall-sub">Subscription active. Taking you to your farm…</p>
        </>)}
        {state === "pending" && (<>
          <h1>Still processing</h1>
          <p className="paywall-sub">Your payment hasn't confirmed yet. If you completed it, it may take a minute — refresh, or check again shortly.</p>
          <button className="btn btn-pri" onClick={() => location.reload()}><Icon name="refresh" /> Check again</button>
          <button className="btn btn-ghost" style={{ marginTop: 10 }} onClick={() => router.push("/")}>Back to app</button>
        </>)}
        {state === "failed" && (<>
          <h1>Payment not completed</h1>
          <p className="paywall-sub">The payment was cancelled or declined. You can try again from the app.</p>
          <button className="btn btn-pri" onClick={() => router.push("/")}>Back to app</button>
        </>)}
      </div>
    </div>
  );
}
