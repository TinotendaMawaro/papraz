"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { loadMilk, saveMilkDay, type MilkRow } from "@/lib/actions";
import { Animal, MON, DOW, iso, todayD, parseD } from "@/lib/livestock";

const pad = (n: number) => String(n).padStart(2, "0");
const key = (animalId: string, date: string) => `${animalId}|${date}`;
const r1 = (n: number) => Math.round(n * 10) / 10;

export default function MilkRecords({ animals, canEdit, toast }: { animals: Animal[]; canEdit: boolean; toast: (m: string, k?: "good" | "warn" | "info") => void }) {
  const milkers = useMemo(() => animals.filter((a) => a.group === "milking").sort((a, b) => a.tag.localeCompare(b.tag)), [animals]);
  const [month, setMonth] = useState(() => iso(todayD()).slice(0, 7));
  const [day, setDay] = useState(() => iso(todayD()));
  const [rows, setRows] = useState<MilkRow[]>([]);
  const [draft, setDraft] = useState<Record<string, { am: string; pm: string }>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [year, mon] = [Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1];
  const daysInMonth = new Date(year, mon + 1, 0).getDate();

  const recMap = useMemo(() => {
    const m: Record<string, { am: number; pm: number }> = {};
    for (const r of rows) m[key(r.animalId, r.date)] = { am: r.am, pm: r.pm };
    return m;
  }, [rows]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    loadMilk(month).then((res) => { if (alive) { setRows(res); setLoading(false); } }).catch(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [month]);

  // Seed the editable draft from stored records whenever the day or data changes.
  useEffect(() => {
    const d: Record<string, { am: string; pm: string }> = {};
    for (const a of milkers) {
      const rec = recMap[key(a.id, day)];
      d[a.id] = { am: rec ? String(rec.am) : "", pm: rec ? String(rec.pm) : "" };
    }
    setDraft(d);
  }, [day, recMap, milkers]);

  const setCell = (id: string, f: "am" | "pm", v: string) =>
    setDraft((prev) => ({ ...prev, [id]: { ...prev[id], [f]: v.replace(/[^0-9.]/g, "") } }));

  const dayAM = milkers.reduce((s, a) => s + (parseFloat(draft[a.id]?.am || "") || 0), 0);
  const dayPM = milkers.reduce((s, a) => s + (parseFloat(draft[a.id]?.pm || "") || 0), 0);

  async function save() {
    setBusy(true);
    try {
      const entries = milkers.map((a) => ({ animalId: a.id, am: parseFloat(draft[a.id]?.am || "") || 0, pm: parseFloat(draft[a.id]?.pm || "") || 0 }));
      const res = await saveMilkDay(day, entries);
      setRows(res);
      toast("Milk saved for " + fmtDay(day), "good");
    } catch (e: any) {
      toast(e?.message || "Could not save", "warn");
    } finally { setBusy(false); }
  }

  // Month aggregates
  const dayTotals = Array.from({ length: daysInMonth }, (_, i) => {
    const dISO = `${month}-${pad(i + 1)}`;
    let t = 0; for (const a of milkers) { const r = recMap[key(a.id, dISO)]; if (r) t += r.am + r.pm; }
    return t;
  });
  const monthAM = rows.reduce((s, r) => s + r.am, 0);
  const monthPM = rows.reduce((s, r) => s + r.pm, 0);
  const selectedIdx = Number(day.slice(8, 10)) - 1;

  const topCows = milkers
    .map((a) => ({ a, v: (parseFloat(draft[a.id]?.am || "") || 0) + (parseFloat(draft[a.id]?.pm || "") || 0) }))
    .filter((x) => x.v > 0).sort((x, y) => y.v - x.v).slice(0, 6);
  const topMax = Math.max(1, ...topCows.map((x) => x.v));

  function shiftMonth(delta: number) {
    const d = new Date(year, mon + delta, 1);
    const m = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    setMonth(m);
    // keep same day-of-month where possible, else clamp
    const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const dd = Math.min(Number(day.slice(8, 10)), dim);
    setDay(`${m}-${pad(dd)}`);
  }
  function fmtDay(dISO: string) { const d = parseD(dISO); return `${d.getDate()} ${MON[d.getMonth()]}`; }

  return (
    <div className="view stack">
      {!canEdit && <div className="ro-ban rise"><Icon name="eye" /> Read-only · sign in as the Farm Manager to record milk</div>}

      <div className="milk-monthbar rise">
        <button onClick={() => shiftMonth(-1)} aria-label="Previous month"><Icon name="chevL" /></button>
        <b>{MON[mon]} {year}</b>
        <button onClick={() => shiftMonth(1)} aria-label="Next month"><Icon name="chev" /></button>
      </div>

      <div className="stat-row rise" style={{ animationDelay: ".04s" }}>
        <div className="stat"><div className="v tnum">{r1(dayAM)}</div><div className="l"><Icon name="milk" /> AM total (L)</div></div>
        <div className="stat"><div className="v tnum">{r1(dayPM)}</div><div className="l"><Icon name="milk" /> PM total (L)</div></div>
        <div className="stat"><div className="v tnum">{r1(dayAM + dayPM)}</div><div className="l"><Icon name="drop" /> Day total (L)</div></div>
      </div>

      <div className="day-strip rise" style={{ animationDelay: ".06s" }}>
        {Array.from({ length: daysInMonth }, (_, i) => {
          const dISO = `${month}-${pad(i + 1)}`;
          const has = dayTotals[i] > 0;
          const dow = DOW[new Date(year, mon, i + 1).getDay()];
          return (
            <button key={dISO} className={"day-cell" + (has ? " has" : "") + (dISO === day ? " on" : "")} onClick={() => setDay(dISO)}>
              <span className="dw">{dow}</span><span className="dd">{i + 1}</span><span className="pip" />
            </button>
          );
        })}
      </div>

      <div className="card pad rise" style={{ animationDelay: ".08s" }}>
        <div className="sec-h"><h3>Milk · {fmtDay(day)}</h3>{canEdit && <a onClick={busy ? undefined : save} style={{ opacity: busy ? 0.5 : 1 }}>{busy ? "Saving…" : "Save day"}</a>}</div>
        {loading ? <div className="empty"><Icon name="clock" /><div>Loading…</div></div> : milkers.length === 0 ? (
          <div className="empty"><Icon name="milk" /><div>No milking cows in the herd yet</div></div>
        ) : (
          <table className="milk-table">
            <thead><tr><th>Cow</th><th>AM</th><th>PM</th><th>Total</th></tr></thead>
            <tbody>
              {milkers.map((a) => {
                const dr = draft[a.id] || { am: "", pm: "" };
                const tot = (parseFloat(dr.am) || 0) + (parseFloat(dr.pm) || 0);
                return (
                  <tr key={a.id}>
                    <td>{a.name || a.tag} <span style={{ color: "var(--faint)", fontWeight: 400, fontSize: 11 }} className="mono">{a.name ? a.tag : ""}</span></td>
                    <td>{canEdit ? <input className="milk-in" inputMode="decimal" value={dr.am} onChange={(e) => setCell(a.id, "am", e.target.value)} placeholder="0" /> : (recMap[key(a.id, day)]?.am ?? 0)}</td>
                    <td>{canEdit ? <input className="milk-in" inputMode="decimal" value={dr.pm} onChange={(e) => setCell(a.id, "pm", e.target.value)} placeholder="0" /> : (recMap[key(a.id, day)]?.pm ?? 0)}</td>
                    <td className="tnum">{r1(tot)}</td>
                  </tr>
                );
              })}
              <tr className="tot"><td>Total</td><td className="tnum">{r1(dayAM)}</td><td className="tnum">{r1(dayPM)}</td><td className="tnum">{r1(dayAM + dayPM)}</td></tr>
            </tbody>
          </table>
        )}
      </div>

      <div className="milk-charts rise" style={{ animationDelay: ".1s" }}>
        <div className="card pad">
          <div className="sec-h"><h3>Daily yield</h3></div>
          <BarChart values={dayTotals} highlight={selectedIdx} />
          <div className="chart-cap">Total litres per day · {MON[mon]}</div>
        </div>
        <div className="card pad">
          <div className="sec-h"><h3>AM / PM split</h3></div>
          <Donut am={monthAM} pm={monthPM} />
          <div className="legend"><span><i style={{ background: "var(--primary)" }} />AM {r1(monthAM)} L</span><span><i style={{ background: "var(--accent)" }} />PM {r1(monthPM)} L</span></div>
        </div>
      </div>

      <div className="card pad rise" style={{ animationDelay: ".12s" }}>
        <div className="sec-h"><h3>Top cows · {fmtDay(day)}</h3></div>
        {topCows.length ? topCows.map(({ a, v }) => (
          <div className="hbar-row" key={a.id}>
            <span className="nm">{a.name || a.tag}</span>
            <span className="hbar-track"><i style={{ width: (v / topMax) * 100 + "%" }} /></span>
            <span className="val">{r1(v)} L</span>
          </div>
        )) : <div className="empty" style={{ padding: 20 }}><div>No milk entered for this day</div></div>}
      </div>

      <div className="card pad rise" style={{ animationDelay: ".14s" }}>
        <div className="sec-h"><h3>Month grid</h3><span className="sub" style={{ margin: 0 }}>day totals · scroll →</span></div>
        <div className="month-grid">
          <table>
            <thead><tr><th>Cow</th>{Array.from({ length: daysInMonth }, (_, i) => <th key={i}>{i + 1}</th>)}</tr></thead>
            <tbody>
              {milkers.map((a) => (
                <tr key={a.id}>
                  <td>{a.name || a.tag}</td>
                  {Array.from({ length: daysInMonth }, (_, i) => {
                    const r = recMap[key(a.id, `${month}-${pad(i + 1)}`)];
                    const t = r ? r.am + r.pm : 0;
                    return <td key={i} style={{ color: t ? "var(--fg)" : "var(--faint)" }}>{t ? r1(t) : "·"}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function BarChart({ values, highlight }: { values: number[]; highlight: number }) {
  const w = 640, h = 150, padX = 10, padTop = 20, padBottom = 20;
  const max = Math.max(1, ...values);
  const n = values.length;
  const bw = (w - padX * 2) / n;
  const baseY = h - padBottom;
  const ticks = [n > 0 ? 1 : 0, Math.ceil(n / 2), n].filter((d) => d > 0);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="150" preserveAspectRatio="none" role="img" aria-label="Daily milk yield">
      <line x1={padX} y1={padTop} x2={w - padX} y2={padTop} stroke="var(--line)" strokeWidth="1" strokeDasharray="3 4" />
      <text x={padX} y={padTop - 6} fontSize="11" fill="var(--faint)">{Math.round(max)} L</text>
      {values.map((v, i) => {
        const bh = (v / max) * (baseY - padTop);
        return <rect key={i} x={padX + i * bw + 1.5} y={baseY - bh} width={Math.max(1, bw - 3)} height={bh} rx="2"
          fill={i === highlight ? "var(--accent)" : "var(--primary)"} opacity={v ? 1 : 0.25} />;
      })}
      <line x1={padX} y1={baseY} x2={w - padX} y2={baseY} stroke="var(--line)" strokeWidth="1" />
      {ticks.map((d) => <text key={d} x={padX + (d - 0.5) * bw} y={h - 5} fontSize="11" fill="var(--faint)" textAnchor="middle">{d}</text>)}
    </svg>
  );
}

function Donut({ am, pm }: { am: number; pm: number }) {
  const total = am + pm;
  const r = 52, cx = 70, cy = 70, sw = 16;
  const c = 2 * Math.PI * r;
  const amLen = total ? (am / total) * c : 0;
  const pmLen = total ? (pm / total) * c : 0;
  return (
    <svg viewBox="0 0 140 140" width="100%" height="150" role="img" aria-label="AM versus PM split">
      <g transform={`rotate(-90 ${cx} ${cy})`}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={sw} />
        {total > 0 && <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--primary)" strokeWidth={sw} strokeDasharray={`${amLen} ${c}`} strokeLinecap="butt" />}
        {total > 0 && <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--accent)" strokeWidth={sw} strokeDasharray={`${pmLen} ${c}`} strokeDashoffset={-amLen} strokeLinecap="butt" />}
      </g>
      <text x={cx} y={cy - 2} textAnchor="middle" fontSize="24" fontWeight="700" fontFamily="var(--display)" fill="var(--fg)">{Math.round(total)}</text>
      <text x={cx} y={cy + 16} textAnchor="middle" fontSize="10" fill="var(--faint)" letterSpacing="1">LITRES</text>
    </svg>
  );
}
