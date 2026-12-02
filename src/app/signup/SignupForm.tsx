"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { createAccount } from "./actions";
import { Icon } from "@/components/Icon";
import { PRICE_USD, TRIAL_DAYS } from "@/lib/account-types";

function SubmitBtn() {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-pri glow" type="submit" disabled={pending}>
      {pending ? "Creating your farm…" : <><Icon name="leaf" /> Start {TRIAL_DAYS}-day free trial</>}
    </button>
  );
}

export default function SignupForm() {
  const [error, formAction] = useActionState(createAccount, undefined);
  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="login-brand">
          <div className="logo glow"><Icon name="leaf" /></div>
          <div style={{ textAlign: "center" }}>
            <b>Create your Papraz</b>
            <span>{TRIAL_DAYS} days free · then ${PRICE_USD}/month</span>
          </div>
        </div>

        {error && <div className="login-err">{error}</div>}

        <form action={formAction}>
          <div className="field"><label htmlFor="company">Company / farm name</label>
            <input id="company" name="company" placeholder="Green Valley Dairy" required /></div>
          <div className="field"><label htmlFor="name">Your name</label>
            <input id="name" name="name" placeholder="Jane Owner" required /></div>
          <div className="field"><label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="username" placeholder="you@farm.com" required /></div>
          <div className="field"><label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="new-password" placeholder="At least 6 characters" required /></div>
          <label className="check-line" style={{ marginBottom: 16 }}>
            <input type="checkbox" name="terms" value="1" />
            <span>I agree to the <Link href="/legal" target="_blank" style={{ color: "var(--primary)", fontWeight: 600 }}>Terms & Conditions</Link> and Privacy Policy</span>
          </label>
          <SubmitBtn />
        </form>

        <div style={{ textAlign: "center", fontSize: 13, color: "var(--muted)", marginTop: 16 }}>
          Already have an account? <Link href="/login" style={{ color: "var(--primary)", fontWeight: 600 }}>Sign in</Link>
        </div>
      </div>
    </div>
  );
}
