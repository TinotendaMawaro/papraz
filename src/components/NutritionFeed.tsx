"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import * as act from "@/lib/actions";
import { loadFeed, saveFeedDay, type FeedLogRow } from "@/lib/actions";
import { FeedItem, FEED_CATEGORIES, MON, DOW, iso, todayD, parseD, r1 } from "@/lib/livestock";

type Commit = (fn: () => Promise<any>, msg: string) => Promise<void>;
const pad = (n: number) => String(n).padStart(2, "0");
const key = (id: string, date: string) => `${id}|${date}`;

export default function NutritionFeed({
  feeds, canEdit, busy, commit, toast, onFeeds,
}: {
  feeds: FeedItem[]; canEdit: boolean; busy: boolean;
  commit: Commit; toast: (m: string, k?: "good" | "warn" | "info") => void; onFeeds: (f: FeedItem[]) => void;
}) {
  const [view, setView] = useState<"daily" | "store">("daily");
  const [month, setMonth] = useState(() => iso(todayD()).slice(0, 7));
  const [day, setDay] = useState(() => iso(todayD()));
  const [logs, setLogs] = useState<FeedLogRow[]>([]);
  const [draft, setDraft] = useState<Record<string, { am: string; pm: string; received: string }>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editItem, setEditItem] = useState<FeedItem | "new" | null>(null);

  const items = feeds;
  const [year, mon] = [Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1];
  const daysInMonth = new Date(year, mon + 1, 0).getDate();

  const logMap = useMemo(() => {
    const m: Record<string, FeedLogRow> = {};
    for (const r of logs) m[key(r.feedItemId, r.date)] = r;
    return m;
  }, [logs]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    loadFeed(month).then((res) => { if (alive) { setLogs(res); setLoading(false); } }).catch(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [month]);

  // Opening stock for an item on a day: the saved value, else carry the prior day's balance, else current stock.
  function openingFor(item: FeedItem, dayISO: string) {
    const saved = logMap[key(item.id, dayISO)];
    if (saved) return saved.opening;
    let best: FeedLogRow | null = null;
    for (const r of logs) if (r.feedItemId === item.id && r.date < dayISO && (!best || r.date > best.date)) best = r;
    if (best) return Math.max(0, best.opening + best.received - best.am - best.pm);
    return item.qty;
  }

  useEffect(() => {
    const d: Record<string, { am: string; pm: string; received: string }> = {};
    for (const it of items) {
      const r = logMap[key(it.id, day)];
      d[it.id] = { am: r ? String(r.am) : "", pm: r ? String(r.pm) : "", received: r && r.received ? String(r.received) : "" };
    }
    setDraft(d);
  }, [day, logMap, items]);

  const setCell = (id: string, f: "am" | "pm" | "received", v: string) =>
    setDraft((p) => ({ ...p, [id]: { ...p[id], [f]: v.replace(/[^0-9.]/g, "") } }));

  const num = (s?: string) => parseFloat(s || "") || 0;
  const dayAM = items.reduce((s, it) => s + num(draft[it.id]?.am), 0);
  const dayPM = items.reduce((s, it) => s + num(draft[it.id]?.pm), 0);

  function shiftDay(delta: number) {
    const nd = new Date(parseD(day).getTime() + delta * 86400000);
    const ndISO = iso(nd);
    setDay(ndISO);
    if (ndISO.slice(0, 7) !== month) setMonth(ndISO.slice(0, 7));
  }

  async function save() {
    setSaving(true);
    try {
      const entries = items.map((it) => ({ feedItemId: it.id, am: num(draft[it.id]?.am), pm: num(draft[it.id]?.pm), received: num(draft[it.id]?.received) }));
      const res = await saveFeedDay(day, entries);
      setLogs(res.logs);
      onFeeds(res.feeds);
      toast("Feed saved for " + fmtDay(day), "good");
    } catch (e: any) {
      toast(e?.message || "Could not save", "warn");
    } finally { setSaving(false); }
  }

  // Month aggregates
  const dayUsage = Array.from({ length: daysInMonth }, (_, i) => {
    const dISO = `${month}-${pad(i + 1)}`;
    let t = 0; for (const it of items) { const r = logMap[key(it.id, dISO)]; if (r) t += r.am + r.pm; }
    return t;
  });
  const selectedIdx = Number(day.slice(8, 10)) - 1;
  const monthAM = logs.reduce((s, r) => s + r.am, 0);
  const monthPM = logs.reduce((s, r) => s + r.pm, 0);

  const byItem = items
    .map((it) => ({ it, v: num(draft[it.id]?.am) + num(draft[it.id]?.pm) }))
    .filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const itemMax = Math.max(1, ...byItem.map((x) => x.v));
  const lowStock = items.filter((it) => it.reorder > 0 && it.qty <= it.reorder);

  function fmtDay(dISO: string) { const d = parseD(dISO); return `${d.getDate()} ${MON[d.getMonth()]}`; }

  return (
    <div className="view stack">
      {!canEdit && <div className="ro-ban rise"><Icon name="eye" /> Read-only · sign in as the Farm Manager to record feed</div>}

      <div className="stat-row rise">
        <div className="stat"><div className="v tnum">{r1(dayAM + dayPM)}</div><div className="l"><Icon name="wheat" /> Fed today (kg)</div></div>
        <div className="stat"><div className="v tnum">{items.length}</div><div className="l"><Icon name="box" /> Feed types</div></div>
        <div className="stat"><div className="v tnum">{lowStock.length}</div><div className="l"><Icon name="warn" /> Low stock</div></div>
      </div>

      <div className="segs rise" style={{ animationDelay: ".04s" }}>
        {([["daily", "Daily rations", "wheat"], ["store", "Feed store", "box"]] as [typeof view, string, string][]).map(([k, l, ic]) => (
          <button key={k} className={"seg hv-seg" + (view === k ? " on" : "")} onClick={() => setView(k)}><Icon name={ic} /> {l}</button>
        ))}
      </div>

      {view === "daily" && (
        <>
          <div className="milk-monthbar rise" style={{ animationDelay: ".06s" }}>
            <button onClick={() => shiftDay(-1)} aria-label="Previous day"><Icon name="chevL" /></button>
            <b>{fmtDay(day)} {year}</b>
            <button onClick={() => shiftDay(1)} aria-label="Next day"><Icon name="chev" /></button>
          </div>

          <div className="card pad rise" style={{ animationDelay: ".08s" }}>
            <div className="sec-h"><h3>Rations · {fmtDay(day)}</h3>{canEdit && <a onClick={saving ? undefined : save} style={{ opacity: saving ? 0.5 : 1 }}>{saving ? "Saving…" : "Save day"}</a>}</div>
            {loading ? <div className="empty"><Icon name="clock" /><div>Loading…</div></div> : items.length === 0 ? (
              <div className="empty"><Icon name="wheat" /><div>No feed types yet — add them in the Feed store</div></div>
            ) : (
              <div className="month-grid">
                <table className="feed-table">
                  <thead><tr><th>Feed</th><th>Opening</th><th>AM</th><th>PM</th><th>In</th><th>Balance</th></tr></thead>
                  <tbody>
                    {items.map((it) => {
                      const dr = draft[it.id] || { am: "", pm: "", received: "" };
                      const opening = openingFor(it, day);
                      const bal = Math.max(0, opening + num(dr.received) - num(dr.am) - num(dr.pm));
                      const low = it.reorder > 0 && bal <= it.reorder;
                      return (
                        <tr key={it.id}>
                          <td style={{ textAlign: "left", fontWeight: 600 }}>{it.name} <small style={{ color: "var(--faint)", fontWeight: 400 }}>{it.unit}</small></td>
                          <td className="tnum" style={{ color: "var(--muted)" }}>{r1(opening)}</td>
                          <td>{canEdit ? <input className="milk-in" inputMode="decimal" value={dr.am} onChange={(e) => setCell(it.id, "am", e.target.value)} placeholder="0" /> : r1(logMap[key(it.id, day)]?.am ?? 0)}</td>
                          <td>{canEdit ? <input className="milk-in" inputMode="decimal" value={dr.pm} onChange={(e) => setCell(it.id, "pm", e.target.value)} placeholder="0" /> : r1(logMap[key(it.id, day)]?.pm ?? 0)}</td>
                          <td>{canEdit ? <input className="milk-in" inputMode="decimal" value={dr.received} onChange={(e) => setCell(it.id, "received", e.target.value)} placeholder="0" /> : r1(logMap[key(it.id, day)]?.received ?? 0)}</td>
                          <td className="tnum" style={{ fontWeight: 700, color: low ? "var(--warn)" : "var(--fg)" }}>{r1(bal)}</td>
                        </tr>
                      );
                    })}
                    <tr className="tot"><td style={{ textAlign: "left" }}>Total drawn</td><td /><td className="tnum">{r1(dayAM)}</td><td className="tnum">{r1(dayPM)}</td><td /><td className="tnum">{r1(dayAM + dayPM)}</td></tr>
                  </tbody>
                </table>
              </div>
            )}
            <div className="chart-cap">Opening carries from yesterday's balance · entering AM/PM draws it down automatically</div>
          </div>

          <div className="milk-charts rise" style={{ animationDelay: ".1s" }}>
            <div className="card pad">
              <div className="sec-h"><h3>Daily feed use</h3></div>
              <Bars values={dayUsage} highlight={selectedIdx} />
              <div className="chart-cap">Total kg drawn per day · {MON[mon]}</div>
            </div>
            <div className="card pad">
              <div className="sec-h"><h3>AM / PM split</h3></div>
              <Donut am={monthAM} pm={monthPM} />
              <div className="legend"><span><i style={{ background: "var(--primary)" }} />AM {r1(monthAM)} kg</span><span><i style={{ background: "var(--accent)" }} />PM {r1(monthPM)} kg</span></div>
            </div>
          </div>

          <div className="card pad rise" style={{ animationDelay: ".12s" }}>
            <div className="sec-h"><h3>By feed · {fmtDay(day)}</h3></div>
            {byItem.length ? byItem.map(({ it, v }) => (
              <div className="hbar-row" key={it.id}>
                <span className="nm">{it.name}</span>
                <span className="hbar-track"><i style={{ width: (v / itemMax) * 100 + "%" }} /></span>
                <span className="val">{r1(v)} kg</span>
              </div>
            )) : <div className="empty" style={{ padding: 20 }}><div>No feed drawn for this day</div></div>}
          </div>
        </>
      )}

      {view === "store" && (
        <>
          {canEdit && (
            <button className="btn btn-pri rise" onClick={() => setEditItem(editItem ? null : "new")}>
              <Icon name={editItem ? "x" : "plus"} /> {editItem ? "Close" : "Add / edit feed"}
            </button>
          )}
          {editItem && canEdit && <FeedForm item={editItem === "new" ? null : editItem} busy={busy} commit={commit} onDone={() => setEditItem(null)} />}
          <div className="card pad rise" style={{ animationDelay: ".06s" }}>
            <div className="sec-h"><h3>Feed store</h3><span className="sub" style={{ margin: 0 }}>{items.length} items</span></div>
            {items.length === 0 ? (
              <div className="empty"><Icon name="box" /><div>No feed recorded — add concentrates, roughage & minerals</div></div>
            ) : <div className="lgrp">{items.map((it) => {
              const low = it.reorder > 0 && it.qty <= it.reorder;
              return (
                <div className="li" key={it.id}>
                  <div className="li-ic" style={{ background: "var(--surface-2)", color: low ? "var(--warn)" : "var(--primary)" }}><Icon name="wheat" /></div>
                  <div className="li-t">
                    <b>{it.name} {low && <span className="pill p-warn" style={{ marginLeft: 6 }}>Low</span>}</b>
                    <span>{it.category || "—"} · reorder at {it.reorder} {it.unit}{it.note ? ` · ${it.note}` : ""}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    {canEdit && <button className="mini-btn" disabled={busy} onClick={() => deliver(it)} title="Receive delivery"><Icon name="plus" /></button>}
                    <span className="tnum" style={{ minWidth: 64, textAlign: "center", fontWeight: 700 }}>{r1(it.qty)} <small style={{ color: "var(--faint)", fontWeight: 400 }}>{it.unit}</small></span>
                    {canEdit && <button className="mini-btn" disabled={busy} onClick={() => setEditItem(it)} title="Edit"><Icon name="edit" /></button>}
                    {canEdit && <button className="mini-btn danger" disabled={busy} onClick={() => removeItem(it)} title="Delete"><Icon name="x" /></button>}
                  </div>
                </div>
              );
            })}</div>}
          </div>
          <div className="chart-cap">Deliveries add to stock; daily rations draw it down. Items at or below their reorder level raise an alert.</div>
        </>
      )}
    </div>
  );

  async function deliver(it: FeedItem) {
    const v = typeof window !== "undefined" ? window.prompt(`Receive how many ${it.unit} of ${it.name}?`, "") : null;
    if (v === null) return;
    const amt = parseFloat(v);
    if (!Number.isFinite(amt) || amt <= 0) { toast("Enter a positive amount", "warn"); return; }
    await commit(() => act.receiveFeed(it.id, amt), `Received ${amt} ${it.unit} · ${it.name}`);
  }
  async function removeItem(it: FeedItem) {
    await commit(() => act.deleteFeedItem(it.id), "Feed removed");
  }
}

function FeedForm({ item, busy, commit, onDone }: { item: FeedItem | null; busy: boolean; commit: Commit; onDone: () => void }) {
  const [name, setName] = useState(item?.name || "");
  const [category, setCategory] = useState(item?.category || "");
  const [unit, setUnit] = useState(item?.unit || "kg");
  const [qty, setQty] = useState(item ? String(item.qty) : "");
  const [reorder, setReorder] = useState(item ? String(item.reorder) : "");
  const [note, setNote] = useState(item?.note || "");

  async function submit() {
    await commit(() => act.saveFeedItem({
      id: item?.id, name, category: category || undefined, unit: unit || undefined,
      qty: parseFloat(qty) || 0, reorder: parseFloat(reorder) || 0, note: note || undefined,
    }), item ? "Feed updated" : "Feed added");
    onDone();
  }

  return (
    <div className="card pad form rise">
      <div className="field"><label>Name</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Dairy meal" /></div>
      <div className="row2">
        <div className="field"><label>Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">—</option>
            {FEED_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="field"><label>Unit</label><input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="kg / bales / L" /></div>
      </div>
      <div className="row2">
        <div className="field"><label>Stock on hand</label><input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0" /></div>
        <div className="field"><label>Reorder at</label><input inputMode="decimal" value={reorder} onChange={(e) => setReorder(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0" /></div>
      </div>
      <div className="field"><label>Note</label><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="optional" /></div>
      <button className="btn btn-pri" disabled={busy || !name.trim()} onClick={submit}><Icon name="check" /> {item ? "Save changes" : "Add feed"}</button>
    </div>
  );
}

function Bars({ values, highlight }: { values: number[]; highlight: number }) {
  const w = 640, h = 150, padX = 10, padTop = 20, padBottom = 20;
  const max = Math.max(1, ...values);
  const n = values.length;
  const bw = (w - padX * 2) / n;
  const baseY = h - padBottom;
  const ticks = [n > 0 ? 1 : 0, Math.ceil(n / 2), n].filter((d) => d > 0);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="150" preserveAspectRatio="none" role="img" aria-label="Daily feed use">
      <line x1={padX} y1={padTop} x2={w - padX} y2={padTop} stroke="var(--line)" strokeWidth="1" strokeDasharray="3 4" />
      <text x={padX} y={padTop - 6} fontSize="11" fill="var(--faint)">{Math.round(max)} kg</text>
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
    <svg viewBox="0 0 140 140" width="100%" height="150" role="img" aria-label="AM versus PM feed split">
      <g transform={`rotate(-90 ${cx} ${cy})`}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={sw} />
        {total > 0 && <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--primary)" strokeWidth={sw} strokeDasharray={`${amLen} ${c}`} />}
        {total > 0 && <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--accent)" strokeWidth={sw} strokeDasharray={`${pmLen} ${c}`} strokeDashoffset={-amLen} />}
      </g>
      <text x={cx} y={cy - 2} textAnchor="middle" fontSize="22" fontWeight="700" fontFamily="var(--display)" fill="var(--fg)">{Math.round(total)}</text>
      <text x={cx} y={cy + 16} textAnchor="middle" fontSize="10" fill="var(--faint)" letterSpacing="1">KG</text>
    </svg>
  );
}
