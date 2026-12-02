"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import MilkRecords from "@/components/MilkRecords";
import HealthVet from "@/components/HealthVet";
import NutritionFeed from "@/components/NutritionFeed";
import MilkQuality from "@/components/MilkQuality";
import * as act from "@/lib/actions";
import { doSignOut } from "@/lib/session-actions";
import Splash from "@/components/Splash";
import Tour from "@/components/Tour";
import {
  Animal, Alert, GroupKey, HealthRec, DrugRec, FeedItem, GROUPS, groupKeys, derive, isCalf, buildAlerts, dueMove,
  parseD, fmt, fmtShort, rel, daysUntil, bucketOf, ageStr, MON, DOW, todayD, iso,
} from "@/lib/livestock";

type Role = "MANAGER" | "CEO" | "VIEWER";
type FarmData = { animals: Animal[]; census: string | null; health: HealthRec[]; drugs: DrugRec[]; feeds: FeedItem[] };
type Props = {
  user: { name: string; email: string; role: Role }; farmName: string; initial: FarmData;
  avatar?: string | null; welcome?: boolean; showTour?: boolean; subDaysLeft?: number | null; subStatus?: string;
};
type Tab = "home" | "herd" | "milk" | "quality" | "health" | "feed" | "alerts" | "calendar" | "more";
type Sheet = { kind: string; animalId?: string } | null;
type Toast = { msg: string; kind: "good" | "warn" | "info" } | null;

const ROLE_INFO: Record<Role, { nm: string; icon: string; desc: string }> = {
  MANAGER: { nm: "Farm Manager", icon: "shield", desc: "Full control — record events, add animals, confirm results" },
  CEO: { nm: "Owner / CEO", icon: "crown", desc: "Read-only — full visibility across the herd and alerts" },
  VIEWER: { nm: "Team Viewer", icon: "eye", desc: "Read-only — follow daily tasks and animal records" },
};
const PILLARS = [
  { k: "farm", em: "🌱", nm: "Farm", on: false }, { k: "money", em: "💰", nm: "Money", on: false },
  { k: "stock", em: "📦", nm: "Stock", on: false }, { k: "livestock", em: "🐄", nm: "Livestock", on: true },
  { k: "profit", em: "📈", nm: "Profit", on: false }, { k: "risk", em: "🌦️", nm: "Risk", on: false },
  { k: "customers", em: "🤝", nm: "Customers", on: false }, { k: "finance", em: "🏦", nm: "Finance", on: false },
];
const NAV: [Tab, string, string][] = [["home", "Home", "home"], ["herd", "Herd", "cow"], ["alerts", "Alerts", "bell"], ["calendar", "Calendar", "cal"], ["more", "More", "menu"]];

const prClass = (p: string) => ({ crit: "p-crit", warn: "p-warn", info: "p-info", good: "p-good" }[p] || "p-info");
const prIcColor = (p: string) => ({ crit: "var(--crit)", warn: "var(--warn)", info: "var(--info)", good: "var(--good)" }[p]!);
const prIcBg = (p: string) => ({ crit: "var(--crit-weak)", warn: "var(--warn-weak)", info: "var(--info-weak)", good: "var(--good-weak)" }[p]!);
const tagColor = (a: Animal) => GROUPS[a.group]?.color || "var(--muted)";

function CountUp({ to }: { to: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion:reduce)").matches) { setV(to); return; }
    let raf = 0; const dur = 900, st = performance.now();
    const step = (t: number) => { const p = Math.min((t - st) / dur, 1); setV(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{v}</>;
}

function Ring({ pct, total }: { pct: number; total: number }) {
  const circ = 2 * Math.PI * 45;
  const [off, setOff] = useState(circ);
  useEffect(() => { const r = requestAnimationFrame(() => setOff(circ * (1 - pct / 100))); return () => cancelAnimationFrame(r); }, [pct, circ]);
  return (
    <div className="ring">
      <svg width="104" height="104" viewBox="0 0 104 104">
        <circle cx="52" cy="52" r="45" fill="none" stroke="var(--surface-2)" strokeWidth="9" />
        <circle className="rc" cx="52" cy="52" r="45" fill="none" stroke="var(--primary)" strokeWidth="9" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={off} />
      </svg>
      <div className="ring-c"><b className="tnum"><CountUp to={total} /></b><small>Head</small></div>
    </div>
  );
}

export default function Papraz({ user, farmName, initial, avatar, welcome, showTour, subDaysLeft, subStatus }: Props) {
  const [animals, setAnimals] = useState<Animal[]>(initial.animals);
  const [census, setCensus] = useState<string | null>(initial.census);
  const [health, setHealth] = useState<HealthRec[]>(initial.health);
  const [drugs, setDrugs] = useState<DrugRec[]>(initial.drugs);
  const [feeds, setFeeds] = useState<FeedItem[]>(initial.feeds);
  const [tab, setTab] = useState<Tab>("home");
  const [detail, setDetail] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<GroupKey | "all">("all");
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<Toast>(null);
  const [scrolled, setScrolled] = useState(false);
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [showSplash, setShowSplash] = useState(!!welcome);
  const [signingOut, setSigningOut] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  useEffect(() => { if (welcome) { const t = setTimeout(() => setShowSplash(false), 1900); return () => clearTimeout(t); } }, [welcome]);
  useEffect(() => { if (showTour) { const t = setTimeout(() => setTourOpen(true), welcome ? 2100 : 500); return () => clearTimeout(t); } }, [showTour, welcome]);
  function signOutWithSplash() { setSigningOut(true); setTimeout(() => { doSignOut(); }, 1100); }

  const canEdit = user.role === "MANAGER";
  const find = (id: string) => animals.find((a) => a.id === id);
  const alerts = buildAlerts(animals, census, health, drugs, feeds);
  const urgent = alerts.filter((a) => a.due <= 0);

  function showToast(msg: string, kind: "good" | "warn" | "info" = "good") {
    setToast({ msg, kind });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }
  async function mut(fn: () => Promise<FarmData>, msg: string) {
    setBusy(true);
    try {
      const res = await fn();
      setAnimals(res.animals); setCensus(res.census); setHealth(res.health); setDrugs(res.drugs); setFeeds(res.feeds);
      showToast(msg, "good"); setSheet(null);
    }
    catch (e: any) { showToast(e?.message || "Something went wrong", "warn"); }
    finally { setBusy(false); }
  }
  function guard() { if (!canEdit) { showToast("Read-only — sign in as the Farm Manager", "warn"); return false; } return true; }
  function openDetail(id: string) { setDetail(id); scrollRef.current?.scrollTo(0, 0); }
  function goTab(t: Tab) { setTab(t); setDetail(null); setSearch(""); scrollRef.current?.scrollTo(0, 0); }
  function back() { setDetail(null); scrollRef.current?.scrollTo(0, 0); }

  // ---------- pieces ----------
  const AlertLine = (al: Alert, i: number) => (
    <button key={al.type + (al.animalId || "") + i} className="alert-line"
      onClick={() => (al.action === "health" ? goTab("health") : al.action === "feed" ? goTab("feed") : al.action === "move" && al.animalId ? setSheet({ kind: "move", animalId: al.animalId }) : al.animalId ? openDetail(al.animalId) : setSheet({ kind: "census" }))}>
      <div className="alert-ic" style={{ background: prIcBg(al.priority), color: prIcColor(al.priority) }}><Icon name={al.icon} /></div>
      <div className="alert-body"><div className="t">{al.title}</div><div className="d">{al.desc}</div></div>
      <span className={"pill " + prClass(al.priority)}>{rel(al.due)}</span>
    </button>
  );

  const AnimalRow = (a: Animal) => {
    const d = derive(a); let st = "", cls = "p-info";
    if (d.open) { st = "Open"; cls = "p-crit"; }
    else if (d.pregnant) { const n = daysUntil(d.expCalving); st = n <= 40 ? `Due ${rel(n)}` : "In-calf"; cls = n <= 14 ? "p-warn" : "p-good"; }
    else if (a.group === "milking" && a.milkYield) { st = `${a.milkYield} L`; cls = "p-info"; }
    if (isCalf(a)) { st = `${Math.floor(d.ageDays / 7)}w old`; cls = "p-info"; }
    const sub = [a.name ? GROUPS[a.group].short : GROUPS[a.group].label, d.dam ? `Dam ${a.damTag}` : "", d.ai && d.pregnant ? `Calving ${fmtShort(d.expCalving)}` : ""].filter(Boolean).join(" · ");
    return (
      <button key={a.id} className="arow" onClick={() => openDetail(a.id)}>
        <div className="tag" style={{ background: tagColor(a) }}>{a.tag}</div>
        <div className="arow-main"><div className="n">{a.name || "Untagged"} {a.name && <small>{a.tag}</small>}</div><div className="s">{sub || GROUPS[a.group].label}</div></div>
        {st && <span className={"statepip " + cls}>{st}</span>}
        <span className="chev" style={{ color: "var(--faint)" }}><Icon name="chev" /></span>
      </button>
    );
  };

  const groupSub = (k: GroupKey) => {
    const m = animals.filter((a) => a.group === k);
    if (k === "milking") { const y = m.reduce((s, a) => s + (a.milkYield || 0), 0); return `${y} L/day · avg ${m.length ? Math.round(y / m.length) : 0} L`; }
    if (k === "bulling") return `${m.filter((a) => derive(a).pregnant).length} in-calf · ${m.filter((a) => !derive(a).pregnant).length} awaiting service`;
    if (k === "dry") return `${m.filter((a) => derive(a).pregnant).length} confirmed in-calf`;
    if (k === "steam_up") return "Preparing to calve";
    if (k === "bull") return "Breeding sires";
    const due = m.filter((a) => dueMove(a)).length;
    return `${m.length} animal${m.length !== 1 ? "s" : ""}${due ? ` · ${due} due to move` : ""}`;
  };

  // ---------- views ----------
  const counts = Object.fromEntries(groupKeys.map((k) => [k, animals.filter((a) => a.group === k).length])) as Record<GroupKey, number>;
  const total = animals.length;
  const milking = animals.filter((a) => a.group === "milking");
  const totalMilk = milking.reduce((s, a) => s + (a.milkYield || 0), 0);
  const healthDue = health.filter((h) => h.nextDue && daysUntil(parseD(h.nextDue)) <= 7).length + drugs.filter((g) => g.reorder > 0 && g.qty <= g.reorder).length;
  const feedLow = feeds.filter((f) => f.reorder > 0 && f.qty <= f.reorder).length;
  const pregnant = animals.filter((a) => derive(a).pregnant).length;
  const pct = total ? Math.round(milking.length / total * 100) : 0;

  const Home = (
    <div className="view stack">
      <div className="hero rise">
        <Ring pct={pct} total={total} />
        <div className="hero-meta">
          <h2>{milking.length} in milk</h2>
          <p>{pct}% of herd lactating · {pregnant} confirmed in-calf</p>
          <div className="chips">
            <span className="mini-chip"><i style={{ background: "var(--g-milk)" }} />Milking {counts.milking}</span>
            <span className="mini-chip"><i style={{ background: "var(--g-dry)" }} />Dry {counts.dry}</span>
            <span className="mini-chip"><i style={{ background: "var(--g-incalf)" }} />Bulling {counts.bulling}</span>
          </div>
        </div>
      </div>

      <div className="stat-row rise" style={{ animationDelay: ".05s" }}>
        <div className="stat"><div className="v tnum"><CountUp to={totalMilk} /></div><div className="l"><Icon name="milk" /> Litres / day</div></div>
        <div className="stat"><div className="v tnum"><CountUp to={pregnant} /></div><div className="l"><Icon name="seed" /> In-calf</div></div>
        <div className="stat"><div className="v tnum"><CountUp to={urgent.length} /></div><div className="l"><Icon name="bell" /> Due today</div></div>
      </div>

      <button className="grp rise" style={{ animationDelay: ".08s" }} onClick={() => goTab("milk")}>
        <div className="grp-ic" style={{ background: "var(--g-milk)" }}><Icon name="milk" /></div>
        <div className="grp-main"><div className="n">Daily milk records</div><div className="s">AM/PM entry · {milking.length} milking · totals & reports</div></div>
        <span className="chev"><Icon name="chev" /></span>
      </button>

      <button className="grp rise" style={{ animationDelay: ".085s" }} onClick={() => goTab("quality")}>
        <div className="grp-ic" style={{ background: "var(--g-dry)" }}><Icon name="drop" /></div>
        <div className="grp-main"><div className="n">Milk quality</div><div className="s">SCC cell counts & milk composition</div></div>
        <span className="chev"><Icon name="chev" /></span>
      </button>

      <button className="grp rise" style={{ animationDelay: ".09s" }} onClick={() => goTab("health")}>
        <div className="grp-ic" style={{ background: "var(--info-weak)", color: "var(--info)" }}><Icon name="steth" /></div>
        <div className="grp-main"><div className="n">Health & vet</div><div className="s">{healthDue ? `${healthDue} due soon · ` : ""}vaccinations, deworming, dipping & drug store</div></div>
        <span className="chev"><Icon name="chev" /></span>
      </button>

      <button className="grp rise" style={{ animationDelay: ".1s" }} onClick={() => goTab("feed")}>
        <div className="grp-ic" style={{ background: "var(--g-u1)" }}><Icon name="wheat" /></div>
        <div className="grp-main"><div className="n">Nutrition & feed</div><div className="s">{feedLow ? `${feedLow} low on stock · ` : ""}daily rations, stock balance & feed store</div></div>
        <span className="chev"><Icon name="chev" /></span>
      </button>

      <div className="rise" style={{ animationDelay: ".1s" }}>
        <div className="sec-h"><h3>Needs attention</h3><a onClick={() => goTab("alerts")}>See all · {alerts.length}</a></div>
        <div className="stack cards" style={{ gap: 9 }}>
          {(urgent.length ? urgent : alerts).slice(0, 3).map(AlertLine)}
          {!alerts.length && <div className="empty"><Icon name="check" /><div>All clear — no tasks due</div></div>}
        </div>
      </div>

      <div className="rise" style={{ animationDelay: ".15s" }}>
        <div className="sec-h"><h3>Herd composition</h3></div>
        <div className="card pad">
          <div className="bar">{groupKeys.filter((k) => counts[k]).map((k) => <Bar key={k} w={counts[k] / total * 100} color={GROUPS[k].color} />)}</div>
          <div className="chips" style={{ marginTop: 12 }}>
            {groupKeys.filter((k) => counts[k]).map((k) => <span key={k} className="mini-chip"><i style={{ background: GROUPS[k].color }} />{GROUPS[k].short} {counts[k]}</span>)}
          </div>
        </div>
      </div>

      <div className="rise" style={{ animationDelay: ".2s" }}>
        <div className="sec-h"><h3>Explore modules</h3></div>
        <div className="pillars">
          {PILLARS.map((p) => (
            <button key={p.k} className={"pillar " + (p.on ? "active" : "soon")} onClick={() => (p.on ? goTab("herd") : showToast(`${p.nm} module — coming soon`, "info"))}>
              {!p.on && <span className="lk"><Icon name="clock" /></span>}
              <div className="em">{p.em}</div><div className="nm">{p.nm.toUpperCase()}</div>
            </button>
          ))}
        </div>
      </div>
      <div style={{ textAlign: "center", fontSize: 11, color: "var(--faint)", marginTop: 4 }}>{farmName} · Papraz Farm OS</div>
    </div>
  );

  let herdList = animals.slice();
  if (filter !== "all") herdList = herdList.filter((a) => a.group === filter);
  if (search) { const q = search.toLowerCase(); herdList = herdList.filter((a) => (a.tag + " " + (a.name || "")).toLowerCase().includes(q)); }
  herdList.sort((a, b) => GROUPS[a.group].order - GROUPS[b.group].order || a.tag.localeCompare(b.tag));
  const showGroups = filter === "all" && !search;

  const Herd = (
    <div className="view stack">
      {!canEdit && <RoBanner />}
      <div className="search rise"><Icon name="search" /><input placeholder="Search tag or name…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      <div className="segs rise" style={{ animationDelay: ".04s" }}>
        <button className={"seg " + (filter === "all" ? "on" : "")} onClick={() => setFilter("all")}>All {total}</button>
        {groupKeys.map((k) => <button key={k} className={"seg " + (filter === k ? "on" : "")} onClick={() => setFilter(k)}>{GROUPS[k].short} {counts[k]}</button>)}
      </div>
      {showGroups && (
        <div className="rise" style={{ animationDelay: ".08s" }}>
          <div className="sec-h"><h3>Groups</h3><span className="sub" style={{ margin: 0 }}>Tap to filter</span></div>
          <div className="stack cards" style={{ gap: 9 }}>
            {groupKeys.map((k) => (
              <button key={k} className="grp" onClick={() => setFilter(k)}>
                <div className="grp-ic" style={{ background: GROUPS[k].color }}><Icon name={GROUPS[k].icon} /></div>
                <div className="grp-main"><div className="n">{GROUPS[k].label}</div><div className="s">{groupSub(k)}</div></div>
                <div className="grp-cnt tnum">{counts[k]}</div><span className="chev"><Icon name="chev" /></span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="rise" style={{ animationDelay: ".12s" }}>
        {showGroups && <div className="sec-h"><h3>All animals</h3></div>}
        <div className="stack cards" style={{ gap: 9 }}>
          {herdList.length ? herdList.map(AnimalRow) : <div className="empty"><Icon name="cow" /><div>No animals match</div></div>}
        </div>
      </div>
    </div>
  );

  const Alerts = (() => {
    const buckets: Record<string, Alert[]> = {};
    alerts.forEach((a) => { const b = bucketOf(a.due); (buckets[b] = buckets[b] || []).push(a); });
    const order = ["Overdue", "Today", "This week", "Next 30 days", "Later"];
    return (
      <div className="view stack">
        {!canEdit && <RoBanner />}
        {alerts.length ? order.filter((b) => buckets[b]).map((b, i) => (
          <div key={b} className="rise" style={{ animationDelay: `${i * 0.05}s` }}>
            <div className="sec-h"><h3>{b}</h3><span className="sub" style={{ margin: 0 }}>{buckets[b].length}</span></div>
            <div className="stack cards" style={{ gap: 9 }}>{buckets[b].map(AlertLine)}</div>
          </div>
        )) : <div className="card pad rise"><div className="empty"><Icon name="check" /><div>You&apos;re all caught up — no tasks due</div></div></div>}
      </div>
    );
  })();

  const Calendar = (() => {
    const upcoming = alerts.filter((a) => a.due >= 0).sort((a, b) => a.due - b.due);
    const byDay: Record<string, Alert[]> = {};
    upcoming.forEach((a) => (byDay[a.date] = byDay[a.date] || []).push(a));
    const days = Object.keys(byDay).sort();
    return (
      <div className="view stack">
        {days.length ? days.map((k, i) => { const d = parseD(k); return (
          <div key={k} className="cal-day rise" style={{ animationDelay: `${Math.min(i * 0.04, 0.3)}s` }}>
            <div className="cal-date"><b>{d.getDate()} {MON[d.getMonth()]}</b><span>{DOW[d.getDay()]} · {rel(daysUntil(d))}</span></div>
            <div className="stack cards" style={{ gap: 9 }}>{byDay[k].map(AlertLine)}</div>
          </div>
        ); }) : <div className="card pad rise"><div className="empty"><Icon name="cal" /><div>Nothing scheduled ahead</div></div></div>}
      </div>
    );
  })();

  const More = (
    <div className="view stack narrow">
      <div className="rise">
        <div className="sec-h"><h3>Signed in as</h3></div>
        <div className="role-opt on">
          <div className="ri"><Icon name={ROLE_INFO[user.role].icon} /></div>
          <div className="rt"><b>{user.name || ROLE_INFO[user.role].nm}</b><p>{user.email} · {ROLE_INFO[user.role].desc}</p></div>
          <span className="rck"><Icon name="check" /></span>
        </div>
      </div>

      <div className="rise" style={{ animationDelay: ".06s" }}>
        <div className="sec-h"><h3>Modules</h3></div>
        <div className="card lgrp">
          {PILLARS.map((p) => (
            <button key={p.k} className="li" onClick={() => (p.on ? goTab("herd") : showToast(`${p.nm} — coming soon`, "info"))}>
              <div className="li-ic" style={{ fontSize: 16 }}>{p.em}</div>
              <div className="li-t"><b>{p.nm}</b><span>{p.on ? "Active · dairy herd management" : "Coming soon"}</span></div>
              <span className="chev"><Icon name={p.on ? "chev" : "clock"} /></span>
            </button>
          ))}
        </div>
      </div>

      <div className="rise" style={{ animationDelay: ".11s" }}>
        <div className="sec-h"><h3>Account</h3>{subStatus === "trial" && <span className="pill p-info">{subDaysLeft ?? 0}d trial left</span>}{subStatus === "active" && <span className="pill p-good">Subscribed</span>}</div>
        <div className="card lgrp">
          <a className="li" href="/account"><div className="li-ic avatar-ic">{avatar ? <img src={avatar} alt="" /> : <Icon name="user" />}</div><div className="li-t"><b>{user.name || "Your profile"}</b><span>{user.email} · {ROLE_INFO[user.role].nm}</span></div><span className="chev"><Icon name="chev" /></span></a>
          <a className="li" href="/account?tab=company"><div className="li-ic"><Icon name="home" /></div><div className="li-t"><b>Company & settings</b><span>{farmName}</span></div><span className="chev"><Icon name="chev" /></span></a>
          {user.role === "CEO" && <a className="li" href="/account?tab=team"><div className="li-ic"><Icon name="cow" /></div><div className="li-t"><b>Team</b><span>Add managers & viewers</span></div><span className="chev"><Icon name="chev" /></span></a>}
          <a className="li" href="/account?tab=billing"><div className="li-ic"><Icon name="check" /></div><div className="li-t"><b>Billing & subscription</b><span>${4}/month · ClicknPay</span></div><span className="chev"><Icon name="chev" /></span></a>
        </div>
      </div>

      <div className="rise" style={{ animationDelay: ".13s" }}>
        <div className="sec-h"><h3>{farmName}</h3></div>
        <div className="card lgrp">
          <div className="li"><div className="li-ic"><Icon name="cow" /></div><div className="li-t"><b>{total} animals on record</b><span>{milking.length} milking · {pregnant} in-calf</span></div></div>
          <button className="li" onClick={() => goTab("milk")}><div className="li-ic"><Icon name="milk" /></div><div className="li-t"><b>Daily milk records</b><span>AM/PM entry, totals & charts</span></div><span className="chev"><Icon name="chev" /></span></button>
          <button className="li" onClick={() => goTab("quality")}><div className="li-ic"><Icon name="drop" /></div><div className="li-t"><b>Milk quality</b><span>SCC cell counts & composition</span></div><span className="chev"><Icon name="chev" /></span></button>
          <button className="li" onClick={() => goTab("health")}><div className="li-ic"><Icon name="steth" /></div><div className="li-t"><b>Health & vet</b><span>Vaccinations, deworming, dipping & drug store</span></div><span className="chev"><Icon name="chev" /></span></button>
          <button className="li" onClick={() => goTab("feed")}><div className="li-ic"><Icon name="wheat" /></div><div className="li-t"><b>Nutrition & feed</b><span>Daily rations, stock balance & feed store</span></div><span className="chev"><Icon name="chev" /></span></button>
          <button className="li" onClick={() => setSheet({ kind: "census" })}><div className="li-ic"><Icon name="refresh" /></div><div className="li-t"><b>Monthly census</b><span>{census === `${todayD().getFullYear()}-${todayD().getMonth()}` ? "Confirmed this month" : "Due now"}</span></div><span className="chev"><Icon name="chev" /></span></button>
          <button className="li" onClick={() => setTourOpen(true)}><div className="li-ic"><Icon name="info" /></div><div className="li-t"><b>Replay tour</b><span>Walkthrough of Papraz</span></div><span className="chev"><Icon name="chev" /></span></button>
          <button className="li" onClick={toggleTheme}><div className="li-ic"><Icon name="gear" /></div><div className="li-t"><b>Appearance</b><span>Toggle light / dark</span></div><span className="chev"><Icon name="chev" /></span></button>
          <a className="li" href="/legal"><div className="li-ic"><Icon name="cert" /></div><div className="li-t"><b>Terms & policies</b><span>Privacy, billing & refunds</span></div><span className="chev"><Icon name="chev" /></span></a>
          <button className="li" onClick={signOutWithSplash}><div className="li-ic"><Icon name="logout" /></div><div className="li-t"><b>Sign out</b><span>End this session</span></div><span className="chev"><Icon name="chev" /></span></button>
        </div>
      </div>
      <div style={{ textAlign: "center", fontSize: 11, color: "var(--faint)", marginTop: 4 }}>Papraz v1 · TiDB · built for dairy operations</div>
    </div>
  );

  function toggleTheme() {
    const cur = document.documentElement.getAttribute("data-theme");
    const dark = cur ? cur === "dark" : window.matchMedia("(prefers-color-scheme:dark)").matches;
    const next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("papraz.theme", next); } catch {}
  }

  // ---------- header / nav ----------
  const titles: Record<Tab, [string, string]> = {
    home: ["Good day", `${farmName} at a glance`], herd: ["Livestock", "Dairy herd & individual records"],
    milk: ["Daily milk", "AM/PM records, totals & reports"],
    quality: ["Milk quality", "SCC cell counts & composition"],
    health: ["Health & vet", "Treatments, reminders & drug store"],
    feed: ["Nutrition & feed", "Daily rations & feed stock"],
    alerts: ["Alerts", `${urgent.length} need attention today`], calendar: ["Calendar", "Upcoming tasks & reminders"], more: ["More", "Account, modules & settings"],
  };

  const detailAnimal = detail ? find(detail) : null;

  return (
    <div className="shell">
      {showSplash && <Splash label={`Welcome${user.name ? ", " + user.name.split(" ")[0] : ""}`} sub={farmName} />}
      {signingOut && <Splash label="Signing out…" sub="See you soon" />}
      {tourOpen && <Tour onClose={() => setTourOpen(false)} />}
      <aside className="sidebar">
        <div className="sb-brand"><div className="logo"><Icon name="leaf" /></div><div><b>Papraz</b><span>Farm OS</span></div></div>
        <nav className="sb-nav">
          {(([["home", "Home", "home"], ["herd", "Herd", "cow"], ["milk", "Milk", "milk"], ["quality", "Quality", "drop"], ["health", "Health", "steth"], ["feed", "Feed", "wheat"], ["alerts", "Alerts", "bell"], ["calendar", "Calendar", "cal"], ["more", "More", "menu"]]) as [Tab, string, string][]).map(([k, l, ic]) => (
            <button key={k} className={tab === k && !detail ? "on" : ""} onClick={() => goTab(k)}>
              <Icon name={ic} /><span>{l}</span>{k === "alerts" && urgent.length > 0 && <i className="sb-badge">{urgent.length}</i>}
            </button>
          ))}
        </nav>
        <div className="sb-foot">
          <div className="sb-user">
            <div className="ri"><Icon name={ROLE_INFO[user.role].icon} /></div>
            <div className="ut"><b>{user.name || ROLE_INFO[user.role].nm}</b><span>{ROLE_INFO[user.role].nm}</span></div>
          </div>
          <button className="sb-signout" onClick={signOutWithSplash}><Icon name="logout" /> Sign out</button>
          <div className="sb-farm">{farmName}</div>
        </div>
      </aside>
      <div className="app">
        <header className={"hdr" + (scrolled ? " scrolled" : "")}>
          {detail && detailAnimal ? (
            <div className="pagehdr">
              <button className="back" onClick={back}><Icon name="chevL" /></button>
              <div><div style={{ fontSize: 11, letterSpacing: ".14em", textTransform: "uppercase", color: "var(--faint)" }}>Animal record</div>
                <div style={{ fontFamily: "var(--display)", fontSize: 18 }}>{detailAnimal.name || detailAnimal.tag}</div></div>
            </div>
          ) : (
            <>
              <div className="hdr-row">
                <div className="brand"><div className="logo"><Icon name="leaf" /></div><div><b>Papraz</b><span>Farm OS</span></div></div>
                <div className="hdr-actions">
                  <button className="icon-btn" onClick={() => goTab("alerts")} aria-label="Alerts"><Icon name="bell" />{urgent.length > 0 && <i className="dot">{urgent.length}</i>}</button>
                  <button className="icon-btn" onClick={() => goTab("more")} aria-label="Account"><Icon name={ROLE_INFO[user.role].icon} /></button>
                </div>
              </div>
              <h1 className="title-lg">{titles[tab][0]}</h1><div className="sub">{titles[tab][1]}</div>
            </>
          )}
        </header>

        <div className="scroll" ref={scrollRef} onScroll={(e) => setScrolled((e.target as HTMLDivElement).scrollTop > 6)}>
          {detail && detailAnimal ? <Detail animal={detailAnimal} canEdit={canEdit} openActions={() => setSheet({ kind: "actions", animalId: detail! })} openEdit={() => setSheet({ kind: "edit", animalId: detail! })} /> :
            tab === "home" ? Home : tab === "herd" ? Herd : tab === "milk" ? <MilkRecords animals={animals} canEdit={canEdit} toast={showToast} /> : tab === "quality" ? <MilkQuality animals={animals} canEdit={canEdit} toast={showToast} /> : tab === "health" ? <HealthVet animals={animals} health={health} drugs={drugs} canEdit={canEdit} busy={busy} commit={mut} toast={showToast} /> : tab === "feed" ? <NutritionFeed feeds={feeds} canEdit={canEdit} busy={busy} commit={mut} toast={showToast} onFeeds={setFeeds} /> : tab === "alerts" ? Alerts : tab === "calendar" ? Calendar : More}
        </div>

        {canEdit && !detail && tab === "herd" && <button className="fab" onClick={() => setSheet({ kind: "edit" })}><Icon name="plus" /></button>}

        {!detail && (
          <nav className="nav">
            {NAV.map(([k, l, ic]) => (
              <button key={k} className={tab === k ? "on" : ""} onClick={() => goTab(k)}>
                <Icon name={ic} />{k === "alerts" && urgent.length > 0 && <i className="nbadge">{urgent.length}</i>}<span>{l}</span>
              </button>
            ))}
          </nav>
        )}

        <div className="toast-wrap">{toast && <ToastEl toast={toast} />}</div>

        {sheet && (
          <SheetHost title={sheetTitle(sheet, find)} onClose={() => setSheet(null)}>
            <SheetBody sheet={sheet} find={find} busy={busy} canEdit={canEdit} setSheet={setSheet}
              onAddAnimal={(v) => mut(() => act.addAnimal(v), "Added to herd")}
              onUpdate={(id, v) => mut(() => act.updateAnimal(id, v), "Animal updated")}
              onAI={(id, v) => mut(() => act.recordAI(id, v), "AI logged — schedule set")}
              onPD={(id, v) => mut(() => act.recordPD(id, v), v.result === "positive" ? "Confirmed in-calf" : "Marked open — re-breed scheduled")}
              onDryOff={(id) => mut(() => act.dryOff(id), "Moved to dry group")}
              onCalving={(id, v) => mut(() => act.recordCalving(id, v), "Calving recorded · calf added")}
              onDehorn={(id, m) => mut(() => act.recordDehorn(id, m), "Dehorning recorded")}
              onFlag={(id, f, place) => mut(() => act.markFlag(id, f, place), f === "registered" ? "Birth registered" : "Calf weaned")}
              onNote={(id, t) => mut(() => act.addNote(id, t), "Note saved")}
              onMove={(id, g) => mut(() => act.moveGroup(id, g), "Group updated")}
              onSnooze={(id, d) => mut(() => act.snoozeMove(id, d), "Move reminder snoozed")}
              onCensus={() => mut(() => act.confirmCensus(), "Census confirmed for this month")}
              groupSub={groupSub} counts={counts} guard={guard} />
          </SheetHost>
        )}
      </div>
    </div>
  );
}

function Bar({ w, color }: { w: number; color: string }) {
  const [width, setWidth] = useState(0);
  useEffect(() => { const r = requestAnimationFrame(() => setWidth(w)); return () => cancelAnimationFrame(r); }, [w]);
  return <i style={{ width: width + "%", background: color }} />;
}
function RoBanner() { return <div className="ro-ban rise"><Icon name="eye" /> Read-only · sign in as the Farm Manager to make changes</div>; }
function ToastEl({ toast }: { toast: { msg: string; kind: string } }) {
  const [show, setShow] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setShow(true)); return () => cancelAnimationFrame(r); }, []);
  const ic = toast.kind === "good" ? "check" : toast.kind === "warn" ? "warn" : "info";
  return <div className={"toast" + (show ? " show" : "")}><Icon name={ic} style={{ color: toast.kind === "warn" ? "var(--warn)" : toast.kind === "info" ? "var(--info)" : "var(--good)" }} /><span>{toast.msg}</span></div>;
}

/* ===================== Animal detail ===================== */
function Detail({ animal: a, canEdit, openActions, openEdit }: { animal: Animal; canEdit: boolean; openActions: () => void; openEdit: () => void }) {
  const d = derive(a); const g = GROUPS[a.group];
  const kvs: [string, string][] = [
    ["Tag", a.tag], ["Group", g.label],
    ["Date of birth", d.dob ? fmt(d.dob) : "—"], ["Age", d.dob ? ageStr(d.ageDays) : "—"],
    ["Dam", a.damTag || "—"], ["Sire", a.sire || "—"], ["Sex", a.sex === "F" ? "Female" : "Male"],
  ];
  if (a.group === "milking") kvs.push(["Daily yield", a.milkYield ? `${a.milkYield} L` : "—"]);
  if (a.placeOfBirth) kvs.push(["Place of birth", a.placeOfBirth]);
  const tl = buildTimeline(a, d);
  const acts = a.sex === "F" && a.group !== "bull";
  return (
    <div className="view stack narrow">
      <div className="a-hero rise" style={{ background: `linear-gradient(140deg, ${tagColor(a)}, color-mix(in srgb, ${tagColor(a)} 60%, #000))` }}>
        <div className="tagbig">{a.tag}{a.sex === "M" ? " ♂" : " ♀"}</div>
        <h2>{a.name || "Untagged " + g.short}</h2>
        <span className="grpbadge"><Icon name={g.icon} /> {g.label}</span>
      </div>

      {canEdit ? (
        <div className="btn-row rise" style={{ animationDelay: ".04s" }}>
          <button className="btn btn-pri" onClick={openActions}><Icon name="plus" /> Record event</button>
          <button className="btn btn-ghost" onClick={openEdit}><Icon name="edit" /> Edit details</button>
        </div>
      ) : <RoBanner />}

      <div className="rise" style={{ animationDelay: ".08s" }}>
        <div className="kv">{kvs.map(([k, v]) => <div key={k}><div className="k">{k}</div><div className="v">{v}</div></div>)}</div>
      </div>

      {tl.length > 0 && (
        <div className="rise" style={{ animationDelay: ".12s" }}>
          <div className="sec-h"><h3>{acts ? "Reproduction timeline" : "Lifecycle"}</h3></div>
          <div className="card pad"><div className="tl">{tl.map((it, i) => <TlItem key={i} it={it} />)}</div></div>
        </div>
      )}

      {a.events.length > 0 && (
        <div className="rise" style={{ animationDelay: ".16s" }}>
          <div className="sec-h"><h3>Event log</h3></div>
          <div className="card pad">
            {a.events.slice().reverse().map((e, i) => (
              <div key={i} className="log-item"><span className="ld">{fmtShort(parseD(e.date))}</span><span className="lt"><b>{e.type}</b>{e.note ? " · " + e.note : ""}</span></div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

type TL = { ic: string; label: string; date: Date; state: string; note?: string };
function buildTimeline(a: Animal, d: any): TL[] {
  const items: TL[] = [];
  const st = (date: Date, done: boolean) => { if (done) return "done"; const n = daysUntil(date); return n < 0 ? "overdue" : n === 0 ? "due" : n <= 7 ? "soon" : "upcoming"; };
  if (a.dob && isCalf(a)) {
    items.push({ ic: "baby", label: "Born", date: d.dob, state: "done", note: a.damTag ? `Dam ${a.damTag}` : "" });
    const missed = daysUntil(d.dehornPaste) < -4;
    items.push({ ic: a.flags.dehorned && a.flags.dehornMethod === "iron" ? "flame" : "scissors",
      label: a.flags.dehorned ? `Dehorned (${a.flags.dehornMethod})` : "Dehorning",
      date: a.flags.dehorned ? d.dehornPaste : (missed ? d.dehornIron : d.dehornPaste), state: st(d.dehornPaste, a.flags.dehorned),
      note: a.flags.dehorned ? "" : (missed ? "Paste window passed → 4-wk hot iron" : "Day 10 · dehorning paste") });
    items.push({ ic: "cert", label: a.flags.registered ? "Registered" : "Birth registration", date: d.reg, state: st(d.reg, a.flags.registered), note: "Place of birth · 1 month" });
    items.push({ ic: "milk", label: a.flags.weaned ? "Weaned" : "Weaning", date: d.wean, state: st(d.wean, a.flags.weaned), note: "12 weeks" });
    return items;
  }
  if (!a.aiDate) return items;
  items.push({ ic: "syringe", label: "Insemination (AI)", date: d.ai, state: "done", note: a.sire ? `Sire ${a.sire}` : "" });
  items.push({ ic: "heart", label: "Heat watch", date: d.heat, state: d.pd1r ? "done" : st(d.heat, false), note: "21 days post-AI" });
  items.push({ ic: "syringe", label: d.pd1r ? `45-day PD · ${d.pd1r}` : "45-day pregnancy check", date: d.pd1, state: st(d.pd1, !!d.pd1r), note: d.pd1r ? "" : "Confirm positive / open" });
  if (d.open) { items.push({ ic: "refresh", label: "Returned open — re-inseminate", date: new Date(d.ai.getTime() + 46 * 86400000), state: "overdue", note: "Repeat AI cycle" }); return items; }
  if (d.pregnant) {
    items.push({ ic: "syringe", label: d.pd2r ? `180-day re-check · ${d.pd2r}` : "180-day re-check", date: d.pd2, state: st(d.pd2, !!d.pd2r), note: "Confirm pregnancy holds" });
    items.push({ ic: "drop", label: "Dry off", date: d.dryOff, state: st(d.dryOff, a.group === "dry" || !!a.calvingDate), note: "60 days before calving" });
    items.push({ ic: "seed", label: "Steam up", date: d.steamUp, state: st(d.steamUp, !!a.calvingDate), note: "14 days out · move to steam-up group" });
    items.push({ ic: "baby", label: a.calvingDate ? "Calved" : "Expected calving", date: a.calvingDate ? d.calving : d.expCalving, state: a.calvingDate ? "done" : st(d.expCalving, false), note: a.calvingDate ? "Recorded by manager" : "AI + 283 days" });
  }
  return items;
}
function TlItem({ it }: { it: TL }) {
  const n = daysUntil(it.date);
  const showPill = it.state !== "done" && it.state !== "upcoming";
  return (
    <div className="tl-item">
      <div className="tl-line"><div className={"tl-dot s-" + it.state}><Icon name={it.state === "done" ? "check" : it.ic} w={2.2} /></div><div className="tl-rod" /></div>
      <div className="tl-body">
        <div className="tt">{it.label} {showPill && <span className={"pill " + (it.state === "overdue" ? "p-crit" : it.state === "due" ? "p-warn" : "p-info")}>{rel(n)}</span>}</div>
        <div className="td">{fmt(it.date)}{it.state === "upcoming" ? " · " + rel(n) : ""}</div>
        {it.note && <div className="tn">{it.note}</div>}
      </div>
    </div>
  );
}

/* ===================== Sheets ===================== */
function sheetTitle(sheet: Sheet, find: (id: string) => Animal | undefined): string {
  if (!sheet) return "";
  const a = sheet.animalId ? find(sheet.animalId) : null;
  const tag = a ? ` · ${a.tag}` : "";
  switch (sheet.kind) {
    case "edit": return a ? "Edit " + a.tag : "Add animal";
    case "actions": return "Record event" + tag;
    case "ai": return "Record insemination" + tag;
    case "pd45": return "45-day pregnancy check" + tag;
    case "pd180": return "180-day re-check" + tag;
    case "calving": return "Record calving" + tag;
    case "dehorn": return "Record dehorning" + tag;
    case "register": return "Register birth" + tag;
    case "note": return "Log a note" + tag;
    case "move": return "Move group" + tag;
    case "census": return "Monthly herd census";
    default: return "";
  }
}

function SheetHost({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const [show, setShow] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setShow(true)); return () => cancelAnimationFrame(r); }, []);
  const close = () => { setShow(false); setTimeout(onClose, 300); };
  return (
    <>
      <div className={"scrim" + (show ? " show" : "")} onClick={close} />
      <div className={"sheet" + (show ? " show" : "")}>
        <div className="sheet-grab" />
        <div className="sheet-h"><h3>{title}</h3><button onClick={close}><Icon name="x" /></button></div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  );
}

type SheetBodyProps = {
  sheet: Sheet; find: (id: string) => Animal | undefined; busy: boolean; canEdit: boolean;
  setSheet: (s: Sheet) => void;
  onAddAnimal: (v: any) => void; onUpdate: (id: string, v: any) => void; onAI: (id: string, v: any) => void;
  onPD: (id: string, v: any) => void; onDryOff: (id: string) => void; onCalving: (id: string, v: any) => void;
  onDehorn: (id: string, m: "paste" | "iron") => void; onFlag: (id: string, f: "registered" | "weaned", place?: string) => void;
  onNote: (id: string, t: string) => void; onCensus: () => void;
  onMove: (id: string, g: string) => void; onSnooze: (id: string, days: number) => void;
  groupSub: (k: GroupKey) => string; counts: Record<GroupKey, number>; guard: () => boolean;
};
function SheetBody(p: SheetBodyProps) {
  const sheet = p.sheet!; const a = sheet.animalId ? p.find(sheet.animalId) ?? null : null;
  switch (sheet.kind) {
    case "edit": return <EditForm animal={a} busy={p.busy} onSubmit={(v) => (a ? p.onUpdate(a.id, v) : p.onAddAnimal(v))} />;
    case "actions": return a ? <ActionsMenu animal={a} go={(k) => p.setSheet({ kind: k, animalId: a.id })} onDryOff={() => p.onDryOff(a.id)} onWean={() => p.onFlag(a.id, "weaned")} /> : null;
    case "ai": return a ? <AIForm animal={a} busy={p.busy} onSubmit={(v) => p.onAI(a.id, v)} /> : null;
    case "pd45": return a ? <PDForm day={45} busy={p.busy} onSubmit={(v) => p.onPD(a.id, v)} /> : null;
    case "pd180": return a ? <PDForm day={180} busy={p.busy} onSubmit={(v) => p.onPD(a.id, v)} /> : null;
    case "calving": return a ? <CalvingForm busy={p.busy} onSubmit={(v) => p.onCalving(a.id, v)} /> : null;
    case "dehorn": return a ? <DehornForm animal={a} busy={p.busy} onSubmit={(m) => p.onDehorn(a.id, m)} /> : null;
    case "register": return a ? <RegisterForm busy={p.busy} onSubmit={(place) => p.onFlag(a.id, "registered", place)} /> : null;
    case "note": return a ? <NoteForm busy={p.busy} onSubmit={(t) => p.onNote(a.id, t)} /> : null;
    case "move": return a ? <MoveSheet animal={a} busy={p.busy} onMove={(g) => p.onMove(a.id, g)} onSnooze={(d) => p.onSnooze(a.id, d)} /> : null;
    case "census": return <CensusView counts={p.counts} groupSub={p.groupSub} canEdit={p.canEdit} busy={p.busy} onConfirm={p.onCensus} />;
    default: return null;
  }
}

const todayISO = () => iso(todayD());

function EditForm({ animal: a, busy, onSubmit }: { animal: Animal | null; busy: boolean; onSubmit: (v: any) => void }) {
  const [tag, setTag] = useState(a?.tag || "");
  const [name, setName] = useState(a?.name || "");
  const [group, setGroup] = useState<GroupKey>(a?.group || "milking");
  const [sex, setSex] = useState<"F" | "M">(a?.sex || "F");
  const [dob, setDob] = useState(a?.dob || "");
  const [dam, setDam] = useState(a?.damTag || "");
  const [sire, setSire] = useState(a?.sire || "");
  const [milkYield, setYield] = useState(a?.milkYield ? String(a.milkYield) : "");
  return (
    <>
      <div className="row2">
        <div className="field"><label>Tag / ID</label><input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="e.g. A142" /></div>
        <div className="field"><label>Name (optional)</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Bramble" /></div>
      </div>
      <div className="field"><label>Group</label><select value={group} onChange={(e) => setGroup(e.target.value as GroupKey)}>{groupKeys.map((k) => <option key={k} value={k}>{GROUPS[k].label}</option>)}</select></div>
      <div className="row2">
        <div className="field"><label>Sex</label><select value={sex} onChange={(e) => setSex(e.target.value as "F" | "M")}><option value="F">Female</option><option value="M">Male</option></select></div>
        <div className="field"><label>Date of birth</label><input type="date" value={dob} onChange={(e) => setDob(e.target.value)} /></div>
      </div>
      <div className="row2">
        <div className="field"><label>Dam (tag)</label><input value={dam} onChange={(e) => setDam(e.target.value)} placeholder="Mother tag" /></div>
        <div className="field"><label>Sire / bull</label><input value={sire} onChange={(e) => setSire(e.target.value)} placeholder="Bull" /></div>
      </div>
      {group === "milking" && <div className="field"><label>Daily yield (L)</label><input type="number" value={milkYield} onChange={(e) => setYield(e.target.value)} placeholder="0" /></div>}
      <button className="btn btn-pri" disabled={busy} onClick={() => onSubmit({ tag, name, group, sex, dob: dob || undefined, damTag: dam, sire, milkYield: +milkYield || 0 })}>
        <Icon name="check" /> {a ? "Save changes" : "Add to herd"}
      </button>
    </>
  );
}

function ActionsMenu({ animal: a, go, onDryOff, onWean }: { animal: Animal; go: (k: string) => void; onDryOff: () => void; onWean: () => void }) {
  const d = derive(a);
  const Item = ({ ic, color, t, s, onClick }: any) => (
    <button className="quick-act" onClick={onClick}><div className="qi" style={{ background: prIcBg(color), color: prIcColor(color) }}><Icon name={ic} /></div><div><b>{t}</b><span>{s}</span></div></button>
  );
  const items: React.ReactNode[] = [];
  const mvDue = dueMove(a);
  items.push(<Item key="mv" ic="refresh" color={mvDue ? "warn" : "info"} t={mvDue ? `Move to ${GROUPS[mvDue.to].short}` : "Move group"} s={mvDue ? "Due by age · or snooze" : "Change stock group"} onClick={() => go("move")} />);
  if (isCalf(a)) {
    if (!a.flags.dehorned) items.push(<Item key="dh" ic="scissors" color="warn" t="Record dehorning" s="Day 10 paste or hot iron" onClick={() => go("dehorn")} />);
    if (!a.flags.registered) items.push(<Item key="rg" ic="cert" color="info" t="Register birth" s="Certificate & place of birth" onClick={() => go("register")} />);
    if (!a.flags.weaned) items.push(<Item key="wn" ic="milk" color="info" t="Mark weaned" s="12 weeks" onClick={onWean} />);
  } else if (a.sex === "F" && a.group !== "bull") {
    if (!a.aiDate || d.open) items.push(<Item key="ai" ic="syringe" color="info" t="Record insemination" s="Log AI date & sire" onClick={() => go("ai")} />);
    if (a.aiDate && !d.pd1r) items.push(<Item key="pd45" ic="syringe" color="warn" t="45-day PD result" s="Confirm positive / open" onClick={() => go("pd45")} />);
    if (d.pregnant && !d.pd2r) items.push(<Item key="pd180" ic="syringe" color="info" t="180-day re-check" s="Confirm pregnancy holds" onClick={() => go("pd180")} />);
    if (d.pregnant && a.group === "milking") items.push(<Item key="do" ic="drop" color="warn" t="Dry off" s="Move to dry group" onClick={onDryOff} />);
    if (d.pregnant && !a.calvingDate) items.push(<Item key="cv" ic="baby" color="crit" t="Record calving" s="Delivery date & calf tag" onClick={() => go("calving")} />);
  }
  items.push(<Item key="nt" ic="note" color="info" t="Log a note" s="Observation or treatment" onClick={() => go("note")} />);
  return <>{items}</>;
}

function AIForm({ animal: a, busy, onSubmit }: { animal: Animal; busy: boolean; onSubmit: (v: any) => void }) {
  const [date, setDate] = useState(todayISO());
  const [sire, setSire] = useState(a.sire || "");
  return (
    <>
      <div className="field"><label>AI date</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <div className="field"><label>Sire / bull used</label><input value={sire} onChange={(e) => setSire(e.target.value)} placeholder="e.g. Titan" /></div>
      <p className="muted" style={{ fontSize: 12, margin: "0 2px 14px" }}>Papraz will auto-schedule the heat watch (+21d), 45-day & 180-day checks, dry-off, steam-up and expected calving (+283d).</p>
      <button className="btn btn-pri" disabled={busy} onClick={() => onSubmit({ aiDate: date, sire })}><Icon name="syringe" /> Log AI & schedule</button>
    </>
  );
}

function PDForm({ day, busy, onSubmit }: { day: number; busy: boolean; onSubmit: (v: any) => void }) {
  const [pick, setPick] = useState<"positive" | "negative" | null>(null);
  const [date, setDate] = useState(todayISO());
  return (
    <>
      <div className="field"><label>Result</label>
        <div className="opt-grid">
          <button className={"opt pos " + (pick === "positive" ? "on" : "")} onClick={() => setPick("positive")}>✓ Positive</button>
          <button className={"opt neg " + (pick === "negative" ? "on" : "")} onClick={() => setPick("negative")}>✗ Open</button>
        </div>
      </div>
      <div className="field"><label>Check date</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <p className="muted" style={{ fontSize: 12, margin: "0 2px 14px" }}>A positive result confirms the pregnancy and schedules dry-off & calving. An open result restarts the insemination cycle.</p>
      <button className="btn btn-pri" disabled={busy} onClick={() => { if (!pick) return; onSubmit({ day, result: pick, date }); }}><Icon name="check" /> Confirm result</button>
    </>
  );
}

function CalvingForm({ busy, onSubmit }: { busy: boolean; onSubmit: (v: any) => void }) {
  const [date, setDate] = useState(todayISO());
  const [tag, setTag] = useState("");
  const [sex, setSex] = useState<"F" | "M">("F");
  const [place, setPlace] = useState("");
  return (
    <>
      <div className="field"><label>True calving date</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <div className="row2">
        <div className="field"><label>Calf tag</label><input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="e.g. C230" /></div>
        <div className="field"><label>Calf sex</label><select value={sex} onChange={(e) => setSex(e.target.value as "F" | "M")}><option value="F">Female</option><option value="M">Male</option></select></div>
      </div>
      <div className="field"><label>Place of birth (optional)</label><input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="e.g. Maternity shed" /></div>
      <p className="muted" style={{ fontSize: 12, margin: "0 2px 14px" }}>The calf is added to the herd with its dehorning (day 10), registration (1 month) and weaning (12 weeks) reminders scheduled automatically.</p>
      <button className="btn btn-pri" disabled={busy} onClick={() => onSubmit({ date, calfTag: tag, calfSex: sex, place })}><Icon name="baby" /> Record calving</button>
    </>
  );
}

function DehornForm({ animal: a, busy, onSubmit }: { animal: Animal; busy: boolean; onSubmit: (m: "paste" | "iron") => void }) {
  const d = derive(a); const missed = daysUntil(d.dehornPaste) < -4;
  const [pick, setPick] = useState<"paste" | "iron">(missed ? "iron" : "paste");
  return (
    <>
      <div className="field"><label>Method</label>
        <div className="opt-grid">
          <button className={"opt " + (pick === "paste" ? "on" : "")} onClick={() => setPick("paste")}>Paste (day 10)</button>
          <button className={"opt " + (pick === "iron" ? "on" : "")} onClick={() => setPick("iron")}>Hot iron (4 wk)</button>
        </div>
      </div>
      <button className="btn btn-pri" disabled={busy} onClick={() => onSubmit(pick)}><Icon name="check" /> Mark dehorned</button>
    </>
  );
}

function RegisterForm({ busy, onSubmit }: { busy: boolean; onSubmit: (place: string) => void }) {
  const [place, setPlace] = useState("");
  return (
    <>
      <div className="field"><label>Place of birth</label><input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="e.g. Maternity shed" /></div>
      <p className="muted" style={{ fontSize: 12, margin: "0 2px 14px" }}>Records the birth certificate and place of birth, clearing the 1-month registration reminder.</p>
      <button className="btn btn-pri" disabled={busy} onClick={() => onSubmit(place)}><Icon name="cert" /> Register birth</button>
    </>
  );
}

function NoteForm({ busy, onSubmit }: { busy: boolean; onSubmit: (t: string) => void }) {
  const [text, setText] = useState("");
  return (
    <>
      <div className="field"><label>Note</label><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Observation, treatment, lameness…" /></div>
      <button className="btn btn-pri" disabled={busy} onClick={() => onSubmit(text)}><Icon name="note" /> Save note</button>
    </>
  );
}

function MoveSheet({ animal: a, busy, onMove, onSnooze }: { animal: Animal; busy: boolean; onMove: (g: string) => void; onSnooze: (d: number) => void }) {
  const mv = dueMove(a);
  const [to, setTo] = useState<GroupKey>(mv?.to || a.group);
  return (
    <>
      {mv
        ? <p className="muted" style={{ fontSize: 12.5, margin: "0 2px 14px" }}>{a.tag} is {ageStr(derive(a).ageDays)} old — due to move from <b>{GROUPS[a.group].short}</b> to <b>{GROUPS[mv.to].short}</b>.</p>
        : <p className="muted" style={{ fontSize: 12.5, margin: "0 2px 14px" }}>Currently in <b>{GROUPS[a.group].short}</b>. Choose a group to move {a.tag} to.</p>}
      <div className="field"><label>Move to group</label>
        <select value={to} onChange={(e) => setTo(e.target.value as GroupKey)}>
          {groupKeys.map((k) => <option key={k} value={k}>{GROUPS[k].label}</option>)}
        </select>
      </div>
      <button className="btn btn-pri" disabled={busy || to === a.group} onClick={() => onMove(to)}><Icon name="check" /> Move to {GROUPS[to].short}</button>
      {mv && <button className="btn btn-ghost" style={{ marginTop: 10 }} disabled={busy} onClick={() => onSnooze(7)}><Icon name="clock" /> Snooze reminder 7 days</button>}
    </>
  );
}

function CensusView({ counts, groupSub, canEdit, busy, onConfirm }: { counts: Record<GroupKey, number>; groupSub: (k: GroupKey) => string; canEdit: boolean; busy: boolean; onConfirm: () => void }) {
  return (
    <>
      <p className="muted" style={{ fontSize: 12.5, margin: "0 2px 14px" }}>Animals move between groups each month — calves grow, heifers get in-calf, cows dry off. Confirm this month&apos;s counts to clear the census reminder.</p>
      <div className="card lgrp" style={{ marginBottom: 16 }}>
        {groupKeys.map((k) => (
          <div key={k} className="li"><div className="li-ic" style={{ background: GROUPS[k].color, color: "#fff" }}><Icon name={GROUPS[k].icon} /></div>
            <div className="li-t"><b>{GROUPS[k].label}</b><span>{groupSub(k)}</span></div><div className="grp-cnt tnum" style={{ fontSize: 20 }}>{counts[k]}</div></div>
        ))}
      </div>
      {canEdit ? <button className="btn btn-pri" disabled={busy} onClick={onConfirm}><Icon name="check" /> Confirm census for this month</button>
        : <div className="ro-ban"><Icon name="eye" /> Read-only — a manager confirms the census</div>}
    </>
  );
}
