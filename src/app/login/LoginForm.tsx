"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import { useFormStatus } from "react-dom";
import { login } from "./actions";
import { Icon } from "@/components/Icon";

const DEMO = [
  { role: "Farm Manager", icon: "shield", email: "manager@papraz.farm" },
  { role: "Owner / CEO", icon: "crown", email: "ceo@papraz.farm" },
  { role: "Team Viewer", icon: "eye", email: "viewer@papraz.farm" },
];

function SubmitBtn() {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-pri" type="submit" disabled={pending}>
      {pending ? "Signing in…" : <><Icon name="logout" /> Sign in</>}
    </button>
  );
}

export default function LoginForm() {
  const [error, formAction] = useActionState(login, undefined);
  const emailRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const fill = (email: string) => {
    if (emailRef.current) emailRef.current.value = email;
    if (passRef.current) passRef.current.value = "papraz123";
    formRef.current?.requestSubmit();
  };

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="login-brand">
          <div className="logo glow"><Icon name="leaf" /></div>
          <div style={{ textAlign: "center" }}>
            <b>Papraz</b>
            <span>Farm Operating System</span>
          </div>
        </div>

        {error && <div className="login-err">{error}</div>}

        <form ref={formRef} action={formAction}>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input ref={emailRef} id="email" name="email" type="email" autoComplete="username" placeholder="you@farm.com" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input ref={passRef} id="password" name="password" type="password" autoComplete="current-password" placeholder="••••••••" required />
          </div>
          <SubmitBtn />
        </form>

        <div className="demo-hint">
          <div className="dh">Demo accounts · tap to sign in</div>
          {DEMO.map((d) => (
            <button key={d.email} type="button" className="demo-row" onClick={() => fill(d.email)}>
              <div className="dri"><Icon name={d.icon} /></div>
              <div style={{ minWidth: 0 }}>
                <b>{d.role}</b>
                <span>{d.email}</span>
              </div>
            </button>
          ))}
          <div style={{ fontSize: 11, color: "var(--faint)", marginTop: 6 }}>All demo passwords: <span className="mono">papraz123</span></div>
        </div>

        <div style={{ textAlign: "center", fontSize: 13, color: "var(--muted)", marginTop: 16 }}>
          New here? <Link href="/signup" style={{ color: "var(--primary)", fontWeight: 600 }}>Create your farm account</Link>
        </div>
      </div>
    </div>
  );
}
