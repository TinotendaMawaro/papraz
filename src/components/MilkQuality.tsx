"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { loadQuality, saveScc, addComposition, deleteComposition, type SccRow, type CompRow } from "@/lib/actions";
import { Animal, MON, iso, todayD, parseD, r1, sccLevel, SCC_WARN, SCC_HIGH, COMP_TARGET, fmt } from "@/lib/livestock";

const key = (id: string, m: number) => `${id}|${m}`;
const sccColor = (lvl: string) => (lvl === "high" ? "var(--crit)" : lvl === "warn" ? "var(--warn)" : "var(--good)");
const sccBg = (lvl: string) => (lvl === "high" ? "var(--crit-weak)" : lvl === "warn" ? "var(--warn-weak)" : "transparent");

export default function MilkQuality({ animals, canEdit, toast }: { animals: Animal[]; canEdit: boolean; toast: (m: string, k?: "good" | "warn" | "info") => void }) {
  const cows = useMemo(() => animals.filter((a) => a.group === "milking" || a.group === "dry").sort((a, b) => a.tag.localeCompare(b.tag)), [animals]);
  const [view, setView] = useState<"scc" | "comp">("scc");
  const [year, setYear] = useState(() => todayD().getFullYear());
  const [month, setMonth] = useState(() => todayD().getMonth() + 1);
  const [scc, setScc] = useState<SccRow[]>([]);
  const [comp, setComp] = useState<CompRow[]>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  const sccMap = useMemo(() => {
    const m: Record<string, number> = {};
    for (const r of scc) m[key(r.animalId, r.month)] = r.scc;
    return m;
  }, [scc]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    loadQuality(year).then((res) => { if (alive) { setScc(res.scc); setComp(res.comp); setLoading(false); } }).catch(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [year]);

  useEffect(() => {
    const d: Record<string, string> = {};
    for (const a of cows) { const v = sccMap[key(a.id, month)]; d[a.id] = v ? String(v) : ""; }
    setDraft(d);
  }, [month, sccMap, cows]);

  const setCell = (id: string, v: string) => setDraft((p) => ({ ...p, [id]: v.replace(/[^0-9]/g, "") }));

  async function saveMonth() {
    setBusy(true);
    try {
      const entries = cows.map((a) => ({ animalId: a.id, scc: parseInt(draft[a.id] || "0", 10) || 0 }));
      const res = await saveScc(year, month, entries);
      setScc(res.scc); setComp(res.comp);
      toast(`SCC saved · ${MON[month - 1]} ${year}`, "good");
    } catch (e: any) { toast(e?.message || "Could not save", "warn"); }
    finally { setBusy(false); }
  }

  // Herd monthly average SCC (over cows with a reading)
  const monthAvg = Array.from({ length: 12 }, (_, i) => {
    const vals = cows.map((a) => sccMap[key(a.id, i + 1)]).filter((v) => v && v > 0) as number[];
    return vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : 0;
  });
  const monthVals = cows.map((a) => sccMap[key(a.id, month)]).filter((v) => v && v > 0) as number[];
  const herdNow = monthVals.length ? Math.round(monthVals.reduce((s, v) => s + v, 0) / monthVals.length) : 0;
  const highCount = cows.filter((a) => { const v = sccMap[key(a.id, month)]; return v && v >= SCC_HIGH; }).length;

  // Composition monthly averages
  const compMonths = useMemo(() => {
    const groups: Record<number, CompRow[]> = {};
    for (const c of comp) { const m = parseD(c.date).getMonth(); (groups[m] ||= []).push(c); }
    return Object.keys(groups).map(Number).sort((a, b) => a - b).map((m) => {
      const rows = groups[m]; const n = rows.length;
      const avg = (f: keyof CompRow) => r1(rows.reduce((s, r) => s + (r[f] as number), 0) / n);
      return { m, n, fat: avg("fat"), protein: avg("protein"), lactose: avg("lactose"), snf: avg("snf") };
    });
  }, [comp]);
  const latestComp = comp.length ? comp[comp.length - 1] : null;

  return (
    <div className="view stack">
      {!canEdit && <div className="ro-ban rise"><Icon name="eye" /> Read-only · sign in as the Farm Manager to record quality</div>}

      <div className="stat-row rise">
        <div className="stat"><div className="v tnum" style={{ color: herdNow ? sccColor(sccLevel(herdNow)) : undefined }}>{herdNow || "—"}</div><div className="l"><Icon name="drop" /> Herd SCC · {MON[month - 1]}</div></div>
        <div className="stat"><div className="v tnum">{highCount}</div><div className="l"><Icon name="warn" /> Cows &gt; {SCC_HIGH}k</div></div>
        <div className="stat"><div className="v tnum">{latestComp ? r1(latestComp.fat) : "—"}</div><div className="l"><Icon name="milk" /> Latest fat %</div></div>
      </div>

      <div className="segs rise" style={{ animationDelay: ".04s" }}>
        {([["scc", "Cell count (SCC)", "drop"], ["comp", "Composition", "milk"]] as [typeof view, string, string][]).map(([k, l, ic]) => (
          <button key={k} className={"seg hv-seg" + (view === k ? " on" : "")} onClick={() => setView(k)}><Icon name={ic} /> {l}</button>
        ))}
      </div>

      <div className="milk-monthbar rise" style={{ animationDelay: ".05s" }}>
        <button onClick={() => setYear((y) => y - 1)} aria-label="Previous year"><Icon name="chevL" /></button>
        <b>{year}</b>
        <button onClick={() => setYear((y) => y + 1)} aria-label="Next year"><Icon name="chev" /></button>
      </div>

      {view === "scc" && (
        <>
          <div className="segs rise" style={{ animationDelay: ".06s" }}>
            {MON.map((mLbl, i) => (
              <button key={i} className={"seg" + (month === i + 1 ? " on" : "")} onClick={() => setMonth(i + 1)}>{mLbl}</button>
            ))}
          </div>

          <div className="card pad rise" style={{ animationDelay: ".08s" }}>
            <div className="sec-h"><h3>SCC · {MON[month - 1]} {year}</h3>{canEdit && <a onClick={busy ? undefined : saveMonth} style={{ opacity: busy ? 0.5 : 1 }}>{busy ? "Saving…" : "Save month"}</a>}</div>
            <div className="chart-cap" style={{ marginTop: 0, marginBottom: 10 }}>Thousands of cells / ml · green &lt; {SCC_WARN}k · amber {SCC_WARN}–{SCC_HIGH}k · red &gt; {SCC_HIGH}k</div>
            {loading ? <div className="empty"><Icon name="clock" /><div>Loading…</div></div> : cows.length === 0 ? (
              <div className="empty"><Icon name="cow" /><div>No milking cows in the herd yet</div></div>
            ) : (
              <table className="milk-table">
                <thead><tr><th>Cow</th><th>SCC (×1000)</th><th>Status</th></tr></thead>
                <tbody>
                  {cows.map((a) => {
                    const v = parseInt(draft[a.id] || "0", 10) || 0;
                    const lvl = sccLevel(v);
                    return (
                      <tr key={a.id}>
                        <td>{a.name || a.tag} <span className="mono" style={{ color: "var(--faint)", fontWeight: 400, fontSize: 11 }}>{a.name ? a.tag : ""}</span></td>
                        <td>{canEdit ? <input className="milk-in" style={{ width: 80 }} inputMode="numeric" value={draft[a.id] || ""} onChange={(e) => setCell(a.id, e.target.value)} placeholder="—" /> : (v || "—")}</td>
                        <td>{v ? <span className="pill" style={{ background: sccBg(lvl), color: sccColor(lvl) }}>{lvl === "high" ? "High" : lvl === "warn" ? "Watch" : "OK"}</span> : <span style={{ color: "var(--faint)" }}>—</span>}</td>
                      </tr>
                    );
                  })}
                  <tr className="tot"><td>Herd average</td><td className="tnum" style={{ color: herdNow ? sccColor(sccLevel(herdNow)) : undefined }}>{herdNow || "—"}</td><td /></tr>
                </tbody>
              </table>
            )}
          </div>

          <div className="card pad rise" style={{ animationDelay: ".1s" }}>
            <div className="sec-h"><h3>Herd SCC trend · {year}</h3></div>
            <SccBars values={monthAvg} highlight={month - 1} />
            <div className="chart-cap">Herd average SCC per month · dashed line = {SCC_HIGH}k penalty level</div>
          </div>

          <div className="card pad rise" style={{ animationDelay: ".12s" }}>
            <div className="sec-h"><h3>Year grid</h3><span className="sub" style={{ margin: 0 }}>SCC ×1000 · scroll →</span></div>
            <div className="month-grid">
              <table>
                <thead><tr><th>Cow</th>{MON.map((m) => <th key={m}>{m.slice(0, 1)}</th>)}</tr></thead>
                <tbody>
                  {cows.map((a) => (
                    <tr key={a.id}>
                      <td>{a.name || a.tag}</td>
                      {Array.from({ length: 12 }, (_, i) => {
                        const v = sccMap[key(a.id, i + 1)] || 0;
                        const lvl = sccLevel(v);
                        return <td key={i} style={{ background: v ? sccBg(lvl) : undefined, color: v ? sccColor(lvl) : "var(--faint)", fontWeight: v && lvl !== "ok" ? 700 : 400 }}>{v || "·"}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {view === "comp" && (
        <>
          {canEdit && (
            <button className="btn btn-pri rise" onClick={() => setShowAdd((s) => !s)} style={{ animationDelay: ".06s" }}>
              <Icon name={showAdd ? "x" : "plus"} /> {showAdd ? "Close" : "Record weekly sample"}
            </button>
          )}
          {showAdd && canEdit && <CompForm year={year} busy={busy} setBusy={setBusy} onSaved={(res) => { setScc(res.scc); setComp(res.comp); setShowAdd(false); }} toast={toast} />}

          <div className="milk-charts rise" style={{ animationDelay: ".08s" }}>
            <div className="card pad">
              <div className="sec-h"><h3>Fat & protein trend</h3></div>
              <CompLines rows={comp} />
              <div className="legend"><span><i style={{ background: "var(--primary)" }} />Fat %</span><span><i style={{ background: "var(--accent)" }} />Protein %</span></div>
            </div>
            <div className="card pad">
              <div className="sec-h"><h3>Latest sample</h3></div>
              {latestComp ? (
                <div className="kv" style={{ marginTop: 4 }}>
                  <div><div className="k">Butterfat</div><div className="v">{r1(latestComp.fat)}%</div></div>
                  <div><div className="k">Protein</div><div className="v">{r1(latestComp.protein)}%</div></div>
                  <div><div className="k">Lactose</div><div className="v">{r1(latestComp.lactose)}%</div></div>
                  <div><div className="k">SNF</div><div className="v">{r1(latestComp.snf)}%</div></div>
                </div>
              ) : <div className="empty" style={{ padding: 20 }}><div>No samples yet</div></div>}
              {latestComp && <div className="chart-cap">Sampled {fmt(parseD(latestComp.date))}</div>}
            </div>
          </div>

          <div className="card pad rise" style={{ animationDelay: ".1s" }}>
            <div className="sec-h"><h3>Monthly averages · {year}</h3></div>
            {compMonths.length === 0 ? <div className="empty"><Icon name="milk" /><div>No samples recorded this year</div></div> : (
              <table className="milk-table">
                <thead><tr><th>Month</th><th>Fat %</th><th>Protein %</th><th>Lactose %</th><th>SNF %</th><th>n</th></tr></thead>
                <tbody>
                  {compMonths.map((r) => (
                    <tr key={r.m}>
                      <td>{MON[r.m]}</td>
                      <td className="tnum" style={{ color: r.fat < COMP_TARGET.fat.min ? "var(--warn)" : undefined }}>{r.fat}</td>
                      <td className="tnum" style={{ color: r.protein < COMP_TARGET.protein.min ? "var(--warn)" : undefined }}>{r.protein}</td>
                      <td className="tnum">{r.lactose}</td>
                      <td className="tnum">{r.snf}</td>
                      <td className="tnum" style={{ color: "var(--faint)" }}>{r.n}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="card pad rise" style={{ animationDelay: ".12s" }}>
            <div className="sec-h"><h3>Weekly samples</h3><span className="sub" style={{ margin: 0 }}>{comp.length} this year</span></div>
            {comp.length === 0 ? <div className="empty"><Icon name="note" /><div>No samples yet</div></div> : (
              <div className="lgrp">
                {[...comp].reverse().map((c) => (
                  <div className="li" key={c.id}>
                    <div className="li-ic" style={{ background: "var(--surface-2)", color: "var(--primary)" }}><Icon name="milk" /></div>
                    <div className="li-t">
                      <b>{fmt(parseD(c.date))}</b>
                      <span>Fat {r1(c.fat)}% · Protein {r1(c.protein)}% · Lactose {r1(c.lactose)}% · SNF {r1(c.snf)}%{c.note ? ` · ${c.note}` : ""}</span>
                    </div>
                    {canEdit && <button className="mini-btn danger" disabled={busy} onClick={() => removeComp(c.id)} title="Delete"><Icon name="x" /></button>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  async function removeComp(id: string) {
    setBusy(true);
    try { const res = await deleteComposition(id); setScc(res.scc); setComp(res.comp); toast("Sample removed", "good"); }
    catch (e: any) { toast(e?.message || "Could not delete", "warn"); }
    finally { setBusy(false); }
  }
}

function CompForm({ year, busy, setBusy, onSaved, toast }: {
  year: number; busy: boolean; setBusy: (b: boolean) => void;
  onSaved: (res: { scc: SccRow[]; comp: CompRow[] }) => void; toast: (m: string, k?: "good" | "warn" | "info") => void;
}) {
  const [date, setDate] = useState(() => iso(todayD()));
  const [fat, setFat] = useState("");
  const [protein, setProtein] = useState("");
  const [lactose, setLactose] = useState("");
  const [snf, setSnf] = useState("");
  const [note, setNote] = useState("");
  const dec = (v: string) => v.replace(/[^0-9.]/g, "");

  async function submit() {
    setBusy(true);
    try {
      const res = await addComposition({ date, fat: parseFloat(fat) || 0, protein: parseFloat(protein) || 0, lactose: parseFloat(lactose) || 0, snf: parseFloat(snf) || 0, note: note || undefined });
      onSaved(res);
      toast("Sample recorded", "good");
    } catch (e: any) { toast(e?.message || "Could not save", "warn"); }
    finally { setBusy(false); }
  }

  return (
    <div className="card pad form rise">
      <div className="field"><label>Sample date</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <div className="row2">
        <div className="field"><label>Butterfat %</label><input inputMode="decimal" value={fat} onChange={(e) => setFat(dec(e.target.value))} placeholder="e.g. 3.9" /></div>
        <div className="field"><label>Protein %</label><input inputMode="decimal" value={protein} onChange={(e) => setProtein(dec(e.target.value))} placeholder="e.g. 3.3" /></div>
      </div>
      <div className="row2">
        <div className="field"><label>Lactose %</label><input inputMode="decimal" value={lactose} onChange={(e) => setLactose(dec(e.target.value))} placeholder="e.g. 4.7" /></div>
        <div className="field"><label>SNF %</label><input inputMode="decimal" value={snf} onChange={(e) => setSnf(dec(e.target.value))} placeholder="e.g. 8.7" /></div>
      </div>
      <div className="field"><label>Note</label><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="optional" /></div>
      <button className="btn btn-pri" disabled={busy} onClick={submit}><Icon name="check" /> Save sample</button>
    </div>
  );
}

function SccBars({ values, highlight }: { values: number[]; highlight: number }) {
  const w = 640, h = 160, padX = 12, padTop = 22, padBottom = 22;
  const max = Math.max(SCC_HIGH * 1.2, ...values);
  const n = values.length;
  const bw = (w - padX * 2) / n;
  const baseY = h - padBottom;
  const hy = baseY - (SCC_HIGH / max) * (baseY - padTop);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="160" preserveAspectRatio="none" role="img" aria-label="Herd SCC trend">
      <line x1={padX} y1={hy} x2={w - padX} y2={hy} stroke="var(--crit)" strokeWidth="1" strokeDasharray="4 4" opacity="0.7" />
      <text x={padX} y={hy - 4} fontSize="11" fill="var(--crit)">{SCC_HIGH}k</text>
      {values.map((v, i) => {
        const bh = (v / max) * (baseY - padTop);
        const lvl = sccLevel(v);
        return <rect key={i} x={padX + i * bw + 2} y={baseY - bh} width={Math.max(1, bw - 4)} height={bh} rx="2"
          fill={lvl === "high" ? "var(--crit)" : lvl === "warn" ? "var(--warn)" : "var(--primary)"} opacity={v ? (i === highlight ? 1 : 0.8) : 0.15} />;
      })}
      <line x1={padX} y1={baseY} x2={w - padX} y2={baseY} stroke="var(--line)" strokeWidth="1" />
      {MON.map((m, i) => <text key={m} x={padX + i * bw + bw / 2} y={h - 6} fontSize="10" fill="var(--faint)" textAnchor="middle">{m.slice(0, 1)}</text>)}
    </svg>
  );
}

function CompLines({ rows }: { rows: CompRow[] }) {
  const w = 320, h = 150, padX = 14, padTop = 14, padBottom = 20;
  if (rows.length === 0) return <div className="empty" style={{ padding: 20 }}><div>No samples yet</div></div>;
  const baseY = h - padBottom;
  const vals = rows.flatMap((r) => [r.fat, r.protein]).filter((v) => v > 0);
  const max = Math.max(5, ...vals) * 1.1;
  const min = Math.min(2.5, ...(vals.length ? vals : [2.5])) * 0.9;
  const n = rows.length;
  const x = (i: number) => padX + (n === 1 ? (w - padX * 2) / 2 : (i / (n - 1)) * (w - padX * 2));
  const y = (v: number) => baseY - ((v - min) / (max - min)) * (baseY - padTop);
  const path = (f: "fat" | "protein") => rows.map((r, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(r[f]).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="150" role="img" aria-label="Fat and protein trend">
      <line x1={padX} y1={baseY} x2={w - padX} y2={baseY} stroke="var(--line)" strokeWidth="1" />
      <path d={path("fat")} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <path d={path("protein")} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {rows.map((r, i) => <g key={i}><circle cx={x(i)} cy={y(r.fat)} r="2.5" fill="var(--primary)" /><circle cx={x(i)} cy={y(r.protein)} r="2.5" fill="var(--accent)" /></g>)}
    </svg>
  );
}
