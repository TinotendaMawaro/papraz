"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { updateProfile, updateCompany, createTeamUser, removeTeamUser, startSubscription } from "@/lib/account-actions";
import { PRICE_USD } from "@/lib/account-types";
import type { Account, Role } from "@/lib/account-types";

type Tab = "profile" | "company" | "team" | "billing";

// Downscale an image file to a compact data URL so it fits comfortably in the database.
function pickImage(onReady: (dataUrl: string) => void, onErr: (m: string) => void) {
  const input = document.createElement("input");
  input.type = "file"; input.accept = "image/*";
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 512;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) { onErr("Could not process image"); return; }
        ctx.drawImage(img, 0, 0, w, h);
        onReady(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => onErr("Could not read that image");
      img.src = reader.result as string;
    };
    reader.onerror = () => onErr("Could not read that file");
    reader.readAsDataURL(file);
  };
  input.click();
}

export default function AccountClient({ account: initial, initialTab }: { account: Account; initialTab: string }) {
  const [account, setAccount] = useState<Account>(initial);
  const [tab, setTab] = useState<Tab>((["profile", "company", "team", "billing"].includes(initialTab) ? initialTab : "profile") as Tab);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const isCeo = account.user.role === "CEO";

  function flash(t: string, ok = true) { setMsg({ t, ok }); setTimeout(() => setMsg(null), 3000); }
  async function run(fn: () => Promise<Account>, okMsg: string) {
    setBusy(true);
    try { const a = await fn(); setAccount(a); flash(okMsg); }
    catch (e: any) { flash(e?.message || "Something went wrong", false); }
    finally { setBusy(false); }
  }

  const TABS: [Tab, string, string][] = [["profile", "Profile", "user"], ["company", "Company", "home"], ["team", "Team", "cow"], ["billing", "Billing", "check"]];

  return (
    <div className="acct-wrap">
      <header className="acct-top">
        <Link href="/" className="legal-back"><Icon name="chevL" /> Back to app</Link>
        <div className="legal-brand"><div className="logo glow"><Icon name="leaf" /></div><b>Settings</b></div>
      </header>

      <div className="acct-body">
        <div className="segs" style={{ marginBottom: 18 }}>
          {TABS.filter(([k]) => k !== "team" || isCeo).map(([k, l, ic]) => (
            <button key={k} className={"seg hv-seg" + (tab === k ? " on" : "")} onClick={() => setTab(k)}><Icon name={ic} /> {l}</button>
          ))}
        </div>

        {msg && <div className={msg.ok ? "flash-ok" : "login-err"} style={{ marginBottom: 14 }}>{msg.t}</div>}

        {tab === "profile" && <ProfileTab account={account} busy={busy} run={run} flash={flash} />}
        {tab === "company" && <CompanyTab account={account} busy={busy} run={run} flash={flash} isCeo={isCeo} />}
        {tab === "team" && isCeo && <TeamTab account={account} busy={busy} run={run} />}
        {tab === "billing" && <BillingTab account={account} isCeo={isCeo} />}
      </div>
    </div>
  );
}

function Avatar({ src, fallback, size = 72 }: { src: string | null; fallback: string; size?: number }) {
  return src
    ? <img src={src} alt="" className="avatar-img" style={{ width: size, height: size }} />
    : <div className="avatar-img avatar-ph" style={{ width: size, height: size }}>{fallback}</div>;
}

function ProfileTab({ account, busy, run, flash }: { account: Account; busy: boolean; run: any; flash: (t: string, ok?: boolean) => void }) {
  const u = account.user;
  const [name, setName] = useState(u.name || "");
  const [phone, setPhone] = useState(u.phone || "");
  const [jobTitle, setJobTitle] = useState(u.jobTitle || "");
  const [avatar, setAvatar] = useState<string | null>(u.avatar);
  const initials = (name || u.email).slice(0, 2).toUpperCase();

  return (
    <div className="card pad form">
      <div className="profile-head">
        <Avatar src={avatar} fallback={initials} />
        <div>
          <button className="btn btn-ghost" style={{ width: "auto", padding: "8px 14px" }} onClick={() => pickImage(setAvatar, (m) => flash(m, false))}><Icon name="edit" /> {avatar ? "Change photo" : "Upload photo"}</button>
          {avatar && <button className="btn btn-ghost" style={{ width: "auto", padding: "8px 14px", marginLeft: 8 }} onClick={() => setAvatar(null)}>Remove</button>}
        </div>
      </div>
      <div className="field"><label>Full name</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></div>
      <div className="row2">
        <div className="field"><label>Email</label><input value={u.email} disabled style={{ opacity: 0.7 }} /></div>
        <div className="field"><label>Role</label><input value={u.role} disabled style={{ opacity: 0.7 }} /></div>
      </div>
      <div className="row2">
        <div className="field"><label>Phone</label><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+263…" /></div>
        <div className="field"><label>Job title</label><input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="e.g. Herd Manager" /></div>
      </div>
      <button className="btn btn-pri" disabled={busy} onClick={() => run(() => updateProfile({ name, phone, jobTitle, avatar }), "Profile saved")}><Icon name="check" /> Save profile</button>
    </div>
  );
}

function CompanyTab({ account, busy, run, flash, isCeo }: { account: Account; busy: boolean; run: any; flash: (t: string, ok?: boolean) => void; isCeo: boolean }) {
  const c = account.company;
  const [f, setF] = useState({ name: c.name, ownerName: c.ownerName || "", email: c.email || "", phone: c.phone || "", address: c.address || "", city: c.city || "", country: c.country || "", currency: c.currency || "USD" });
  const [logo, setLogo] = useState<string | null>(c.logo);
  const set = (k: keyof typeof f) => (e: any) => setF((p) => ({ ...p, [k]: e.target.value }));

  if (!isCeo) {
    return (
      <div className="card pad">
        <div className="profile-head"><Avatar src={logo} fallback={(c.name).slice(0, 2).toUpperCase()} /><div><b style={{ fontSize: 18 }}>{c.name}</b><div className="sub">{[c.city, c.country].filter(Boolean).join(", ") || "—"}</div></div></div>
        <div className="sub" style={{ marginTop: 10 }}>Only the account owner (CEO) can edit company details.</div>
      </div>
    );
  }

  return (
    <div className="card pad form">
      <div className="profile-head">
        <Avatar src={logo} fallback={(f.name || "FA").slice(0, 2).toUpperCase()} />
        <button className="btn btn-ghost" style={{ width: "auto", padding: "8px 14px" }} onClick={() => pickImage(setLogo, (m) => flash(m, false))}><Icon name="edit" /> {logo ? "Change logo" : "Upload logo"}</button>
      </div>
      <div className="field"><label>Company / farm name</label><input value={f.name} onChange={set("name")} /></div>
      <div className="row2">
        <div className="field"><label>Owner name</label><input value={f.ownerName} onChange={set("ownerName")} /></div>
        <div className="field"><label>Billing email</label><input value={f.email} onChange={set("email")} /></div>
      </div>
      <div className="row2">
        <div className="field"><label>Phone</label><input value={f.phone} onChange={set("phone")} /></div>
        <div className="field"><label>Currency</label><input value={f.currency} onChange={set("currency")} /></div>
      </div>
      <div className="field"><label>Address</label><input value={f.address} onChange={set("address")} /></div>
      <div className="row2">
        <div className="field"><label>City / town</label><input value={f.city} onChange={set("city")} /></div>
        <div className="field"><label>Country</label><input value={f.country} onChange={set("country")} /></div>
      </div>
      <button className="btn btn-pri" disabled={busy} onClick={() => run(() => updateCompany({ ...f, logo }), "Company saved")}><Icon name="check" /> Save company</button>
    </div>
  );
}

function TeamTab({ account, busy, run }: { account: Account; busy: boolean; run: any }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("MANAGER");
  const [password, setPassword] = useState("");

  async function add() {
    await run(() => createTeamUser({ email, name, role: role as "MANAGER" | "VIEWER", password }), "Team member added");
    setEmail(""); setName(""); setPassword(""); setRole("MANAGER"); setOpen(false);
  }

  return (
    <>
      <button className="btn btn-pri" style={{ marginBottom: 14 }} onClick={() => setOpen((s) => !s)}><Icon name={open ? "x" : "plus"} /> {open ? "Close" : "Add manager or viewer"}</button>
      {open && (
        <div className="card pad form" style={{ marginBottom: 14 }}>
          <div className="field"><label>Email</label><input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="person@farm.com" /></div>
          <div className="field"><label>Name</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Their name" /></div>
          <div className="field"><label>Role</label>
            <div className="chip-row">
              <button type="button" className={"chip" + (role === "MANAGER" ? " on" : "")} onClick={() => setRole("MANAGER")}><Icon name="shield" /> Manager · can edit</button>
              <button type="button" className={"chip" + (role === "VIEWER" ? " on" : "")} onClick={() => setRole("VIEWER")}><Icon name="eye" /> Viewer · read-only</button>
            </div>
          </div>
          <div className="field"><label>Temporary password</label><input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" /></div>
          <button className="btn btn-pri" disabled={busy} onClick={add}><Icon name="check" /> Create member</button>
        </div>
      )}
      <div className="card pad">
        <div className="sec-h"><h3>Team</h3><span className="sub" style={{ margin: 0 }}>{account.team.length} members</span></div>
        <div className="lgrp">
          {account.team.map((m) => (
            <div className="li" key={m.id}>
              <div className="li-ic"><Icon name={m.role === "CEO" ? "crown" : m.role === "MANAGER" ? "shield" : "eye"} /></div>
              <div className="li-t"><b>{m.name || m.email} {m.id === account.user.id && <span className="pill p-info" style={{ marginLeft: 4 }}>You</span>}</b><span>{m.email} · {m.role}</span></div>
              {m.role !== "CEO" && m.id !== account.user.id && <button className="mini-btn danger" disabled={busy} onClick={() => run(() => removeTeamUser(m.id), "Member removed")} title="Remove"><Icon name="x" /></button>}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function BillingTab({ account, isCeo }: { account: Account; isCeo: boolean }) {
  const s = account.subscription;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const label = s.status === "trial" ? "Free trial" : s.status === "active" ? "Active" : s.status === "expired" ? "Expired" : "Canceled";
  const cls = s.active ? "p-good" : "p-crit";

  async function pay() {
    setBusy(true); setErr(null);
    try { const { paymeUrl } = await startSubscription(account.company.phone || undefined); if (paymeUrl) location.href = paymeUrl; else { setErr("Could not start payment"); setBusy(false); } }
    catch (e: any) { setErr(e?.message || "Could not start payment"); setBusy(false); }
  }

  return (
    <div className="card pad">
      <div className="sec-h"><h3>Subscription</h3><span className={"pill " + cls}>{label}</span></div>
      <div className="kv" style={{ marginTop: 8 }}>
        <div><div className="k">Plan</div><div className="v">Papraz · ${PRICE_USD}/mo</div></div>
        <div><div className="k">{s.status === "trial" ? "Trial ends" : "Renews / ends"}</div><div className="v">{s.daysLeft != null ? (s.daysLeft >= 0 ? `in ${s.daysLeft} day${s.daysLeft === 1 ? "" : "s"}` : "expired") : "—"}</div></div>
      </div>
      {err && <div className="login-err" style={{ marginTop: 12 }}>{err}</div>}
      {isCeo ? (
        <button className="btn btn-pri glow" style={{ marginTop: 14 }} disabled={busy} onClick={pay}>
          {busy ? "Opening checkout…" : <><Icon name="check" /> {s.active ? `Renew · pay $${PRICE_USD}` : `Subscribe · pay $${PRICE_USD}`}</>}
        </button>
      ) : <div className="sub" style={{ marginTop: 12 }}>Only the account owner can manage billing.</div>}
      <div className="paywall-fine" style={{ marginTop: 14 }}>Secure payment via ClicknPay · <Link href="/legal#refund">Billing & refund policy</Link></div>
    </div>
  );
}
