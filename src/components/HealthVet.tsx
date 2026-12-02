"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import * as act from "@/lib/actions";
import {
  Animal, HealthRec, DrugRec, HealthKind, HEALTH_KINDS, healthKinds, HEALTH_INTERVAL,
  MON, iso, todayD, parseD, daysUntil, rel, fmt,
} from "@/lib/livestock";

type Commit = (fn: () => Promise<any>, msg: string) => Promise<void>;
const money = (n: number) => "$" + Math.round(n).toLocaleString();

export default function HealthVet({
  animals, health, drugs, canEdit, busy, commit, toast,
}: {
  animals: Animal[]; health: HealthRec[]; drugs: DrugRec[]; canEdit: boolean; busy: boolean;
  commit: Commit; toast: (m: string, k?: "good" | "warn" | "info") => void;
}) {
  const [view, setView] = useState<"due" | "log" | "drugs">("due");
  const [showAdd, setShowAdd] = useState(false);
  const [editDrug, setEditDrug] = useState<DrugRec | "new" | null>(null);

  const due = useMemo(
    () => health.filter((h) => h.nextDue).sort((a, b) => parseD(a.nextDue!).getTime() - parseD(b.nextDue!).getTime()),
    [health]
  );
  const log = useMemo(() => [...health].sort((a, b) => parseD(b.date).getTime() - parseD(a.date).getTime()), [health]);
  const lowStock = drugs.filter((g) => g.reorder > 0 && g.qty <= g.reorder);
  const overdue = due.filter((h) => daysUntil(parseD(h.nextDue!)) < 0).length;
  const soon = due.filter((h) => { const n = daysUntil(parseD(h.nextDue!)); return n >= 0 && n <= 7; }).length;

  // Spend: last 6 months
  const now = todayD();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: MON[d.getMonth()] };
  });
  const spendByMonth = months.map((m) => health.filter((h) => h.date.slice(0, 7) === m.key).reduce((s, h) => s + h.cost, 0));
  const totalSpend = spendByMonth.reduce((s, v) => s + v, 0);
  const byKind = healthKinds
    .map((k) => ({ k, v: health.filter((h) => h.kind === k).reduce((s, h) => s + h.cost, 0) }))
    .filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const kindMax = Math.max(1, ...byKind.map((x) => x.v));

  async function markDone(h: HealthRec) {
    await commit(() => act.completeHealth(h.id, HEALTH_INTERVAL[h.kind]), `${HEALTH_KINDS[h.kind].label} logged for ${h.animalTag || h.scope || "herd"}`);
  }
  async function removeRec(h: HealthRec) {
    await commit(() => act.deleteHealth(h.id), "Record removed");
  }
  async function adjust(g: DrugRec, delta: number) {
    await commit(() => act.adjustDrug(g.id, delta), `${g.name} ${delta > 0 ? "+" : ""}${delta} ${g.unit}`);
  }
  async function removeDrug(g: DrugRec) {
    await commit(() => act.deleteDrug(g.id), "Item removed");
  }

  function DuePill({ dueISO }: { dueISO: string }) {
    const n = daysUntil(parseD(dueISO));
    const cls = n < 0 ? "p-crit" : n <= 7 ? "p-warn" : "p-info";
    return <span className={"pill " + cls}>{rel(n)}</span>;
  }

  return (
    <div className="view stack">
      {!canEdit && <div className="ro-ban rise"><Icon name="eye" /> Read-only · sign in as the Farm Manager to record treatments</div>}

      {/* summary tiles */}
      <div className="stat-row rise">
        <div className="stat"><div className="v tnum">{overdue}</div><div className="l"><Icon name="warn" /> Overdue</div></div>
        <div className="stat"><div className="v tnum">{soon}</div><div className="l"><Icon name="clock" /> Due ≤ 7d</div></div>
        <div className="stat"><div className="v tnum">{lowStock.length}</div><div className="l"><Icon name="box" /> Low stock</div></div>
      </div>

      {/* sub-tabs */}
      <div className="segs rise" style={{ animationDelay: ".04s" }}>
        {([["due", "Schedule", "cal"], ["log", "History", "note"], ["drugs", "Drug store", "box"]] as [typeof view, string, string][]).map(([k, l, ic]) => (
          <button key={k} className={"seg hv-seg" + (view === k ? " on" : "")} onClick={() => setView(k)}><Icon name={ic} /> {l}</button>
        ))}
      </div>

      {view === "due" && (
        <>
          {canEdit && (
            <button className="btn btn-pri rise" onClick={() => setShowAdd((s) => !s)} style={{ animationDelay: ".06s" }}>
              <Icon name={showAdd ? "x" : "plus"} /> {showAdd ? "Close" : "Record treatment / schedule"}
            </button>
          )}
          {showAdd && canEdit && <AddRecord animals={animals} busy={busy} commit={commit} toast={toast} onDone={() => setShowAdd(false)} />}

          <div className="card pad rise" style={{ animationDelay: ".08s" }}>
            <div className="sec-h"><h3>Upcoming & overdue</h3><span className="sub" style={{ margin: 0 }}>{due.length} scheduled</span></div>
            {due.length === 0 ? (
              <div className="empty"><Icon name="check" /><div>Nothing scheduled — add a vaccination or deworming protocol</div></div>
            ) : <div className="lgrp">{due.map((h) => {
              const k = HEALTH_KINDS[h.kind];
              return (
                <div className="li" key={h.id}>
                  <div className="li-ic" style={{ background: "var(--surface-2)", color: k.color }}><Icon name={k.icon} /></div>
                  <div className="li-t">
                    <b>{k.label} · {h.animalTag || h.scope || "Whole herd"}</b>
                    <span>{h.product ? h.product : "—"}{h.dose ? ` · ${h.dose}` : ""} · last {fmt(parseD(h.date))}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <DuePill dueISO={h.nextDue!} />
                    {canEdit && <button className="mini-btn" disabled={busy} onClick={() => markDone(h)} title="Mark done & reschedule"><Icon name="check" /></button>}
                  </div>
                </div>
              );
            })}</div>}
          </div>

          {/* spend */}
          <div className="milk-charts rise" style={{ animationDelay: ".1s" }}>
            <div className="card pad">
              <div className="sec-h"><h3>Health spend</h3><span className="sub" style={{ margin: 0 }}>6 mo · {money(totalSpend)}</span></div>
              <SpendBars values={spendByMonth} labels={months.map((m) => m.label)} />
            </div>
            <div className="card pad">
              <div className="sec-h"><h3>By type</h3></div>
              {byKind.length ? byKind.map(({ k, v }) => (
                <div className="hbar-row" key={k}>
                  <span className="nm">{HEALTH_KINDS[k].short}</span>
                  <span className="hbar-track"><i style={{ width: (v / kindMax) * 100 + "%", background: HEALTH_KINDS[k].color }} /></span>
                  <span className="val">{money(v)}</span>
                </div>
              )) : <div className="empty" style={{ padding: 20 }}><div>No spend recorded yet</div></div>}
            </div>
          </div>
        </>
      )}

      {view === "log" && (
        <div className="card pad rise">
          <div className="sec-h"><h3>Treatment history</h3><span className="sub" style={{ margin: 0 }}>{log.length} records</span></div>
          {log.length === 0 ? (
            <div className="empty"><Icon name="note" /><div>No health records yet</div></div>
          ) : <div className="lgrp">{log.map((h) => {
            const k = HEALTH_KINDS[h.kind];
            return (
              <div className="li" key={h.id}>
                <div className="li-ic" style={{ background: "var(--surface-2)", color: k.color }}><Icon name={k.icon} /></div>
                <div className="li-t">
                  <b>{k.label} · {h.animalTag || h.scope || "Whole herd"}</b>
                  <span>{fmt(parseD(h.date))}{h.product ? ` · ${h.product}` : ""}{h.vet ? ` · ${h.vet}` : ""}{h.note ? ` · ${h.note}` : ""}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {h.cost > 0 && <span className="mono" style={{ color: "var(--muted)", fontSize: 13 }}>{money(h.cost)}</span>}
                  {canEdit && <button className="mini-btn danger" disabled={busy} onClick={() => removeRec(h)} title="Delete"><Icon name="x" /></button>}
                </div>
              </div>
            );
          })}</div>}
        </div>
      )}

      {view === "drugs" && (
        <>
          {canEdit && (
            <button className="btn btn-pri rise" onClick={() => setEditDrug(editDrug ? null : "new")}>
              <Icon name={editDrug ? "x" : "plus"} /> {editDrug ? "Close" : "Add / edit item"}
            </button>
          )}
          {editDrug && canEdit && (
            <DrugForm item={editDrug === "new" ? null : editDrug} busy={busy} commit={commit} onDone={() => setEditDrug(null)} />
          )}
          <div className="card pad rise" style={{ animationDelay: ".06s" }}>
            <div className="sec-h"><h3>Drug & vaccine store</h3><span className="sub" style={{ margin: 0 }}>{drugs.length} items</span></div>
            {drugs.length === 0 ? (
              <div className="empty"><Icon name="box" /><div>No stock recorded — add your drugs, vaccines & dip chemicals</div></div>
            ) : <div className="lgrp">{drugs.map((g) => {
              const low = g.reorder > 0 && g.qty <= g.reorder;
              return (
                <div className="li" key={g.id}>
                  <div className="li-ic" style={{ background: "var(--surface-2)", color: low ? "var(--warn)" : "var(--primary)" }}><Icon name="box" /></div>
                  <div className="li-t">
                    <b>{g.name} {low && <span className="pill p-warn" style={{ marginLeft: 6 }}>Low</span>}</b>
                    <span>{g.category || "—"} · reorder at {g.reorder} {g.unit}{g.note ? ` · ${g.note}` : ""}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    {canEdit && <button className="mini-btn" disabled={busy} onClick={() => adjust(g, -1)}>−</button>}
                    <span className="tnum" style={{ minWidth: 54, textAlign: "center", fontWeight: 700 }}>{g.qty} <small style={{ color: "var(--faint)", fontWeight: 400 }}>{g.unit}</small></span>
                    {canEdit && <button className="mini-btn" disabled={busy} onClick={() => adjust(g, 1)}>+</button>}
                    {canEdit && <button className="mini-btn" disabled={busy} onClick={() => setEditDrug(g)} title="Edit"><Icon name="edit" /></button>}
                    {canEdit && <button className="mini-btn danger" disabled={busy} onClick={() => removeDrug(g)} title="Delete"><Icon name="x" /></button>}
                  </div>
                </div>
              );
            })}</div>}
          </div>
        </>
      )}
    </div>
  );
}

function AddRecord({ animals, busy, commit, toast, onDone }: {
  animals: Animal[]; busy: boolean; commit: Commit; toast: (m: string, k?: "good" | "warn" | "info") => void; onDone: () => void;
}) {
  const [kind, setKind] = useState<HealthKind>("vaccination");
  const [scopeMode, setScopeMode] = useState<"herd" | "animal">("herd");
  const [animalId, setAnimalId] = useState("");
  const [date, setDate] = useState(() => iso(todayD()));
  const [product, setProduct] = useState("");
  const [dose, setDose] = useState("");
  const [cost, setCost] = useState("");
  const [vet, setVet] = useState("");
  const [note, setNote] = useState("");
  const [schedule, setSchedule] = useState(HEALTH_INTERVAL[kind] > 0);
  const [interval, setInterval] = useState(String(HEALTH_INTERVAL[kind] || 90));

  function onKind(k: HealthKind) {
    setKind(k);
    setSchedule(HEALTH_INTERVAL[k] > 0);
    if (HEALTH_INTERVAL[k] > 0) setInterval(String(HEALTH_INTERVAL[k]));
  }

  async function submit() {
    if (scopeMode === "animal" && !animalId) { toast("Pick an animal", "warn"); return; }
    const nextDue = schedule && Number(interval) > 0
      ? iso(new Date(parseD(date).getTime() + Number(interval) * 86400000)) : undefined;
    await commit(() => act.addHealth({
      date, kind, animalId: scopeMode === "animal" ? animalId : undefined,
      scope: scopeMode === "herd" ? "Whole herd" : undefined,
      product: product || undefined, dose: dose || undefined, cost: parseFloat(cost) || 0,
      vet: vet || undefined, note: note || undefined, nextDue,
    }), "Health record saved");
    onDone();
  }

  return (
    <div className="card pad form rise">
      <div className="field"><label>Type</label>
        <div className="chip-row">
          {healthKinds.map((k) => (
            <button key={k} type="button" className={"chip" + (kind === k ? " on" : "")} onClick={() => onKind(k)}>
              <Icon name={HEALTH_KINDS[k].icon} /> {HEALTH_KINDS[k].short}
            </button>
          ))}
        </div>
      </div>
      <div className="field"><label>Applies to</label>
        <div className="chip-row">
          <button type="button" className={"chip" + (scopeMode === "herd" ? " on" : "")} onClick={() => setScopeMode("herd")}>Whole herd / group</button>
          <button type="button" className={"chip" + (scopeMode === "animal" ? " on" : "")} onClick={() => setScopeMode("animal")}>One animal</button>
        </div>
      </div>
      {scopeMode === "animal" && (
        <div className="field"><label>Animal</label>
          <select value={animalId} onChange={(e) => setAnimalId(e.target.value)}>
            <option value="">Select…</option>
            {animals.map((a) => <option key={a.id} value={a.id}>{a.tag}{a.name ? ` · ${a.name}` : ""}</option>)}
          </select>
        </div>
      )}
      <div className="row2">
        <div className="field"><label>Date</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div className="field"><label>Cost</label><input inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0" /></div>
      </div>
      <div className="row2">
        <div className="field"><label>Product / vaccine</label><input value={product} onChange={(e) => setProduct(e.target.value)} placeholder="e.g. Foot & Mouth" /></div>
        <div className="field"><label>Dose</label><input value={dose} onChange={(e) => setDose(e.target.value)} placeholder="e.g. 5 ml" /></div>
      </div>
      <div className="field"><label>Vet / officer</label><input value={vet} onChange={(e) => setVet(e.target.value)} placeholder="optional" /></div>
      <div className="field"><label>Note</label><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="optional" /></div>
      <label className="check-line">
        <input type="checkbox" checked={schedule} onChange={(e) => setSchedule(e.target.checked)} />
        <span>Schedule next</span>
        {schedule && <input className="inline-num" inputMode="numeric" value={interval} onChange={(e) => setInterval(e.target.value.replace(/[^0-9]/g, ""))} />}
        {schedule && <span style={{ color: "var(--muted)" }}>days — next due {parseD(date) && interval ? fmt(new Date(parseD(date).getTime() + Number(interval) * 86400000)) : "—"}</span>}
      </label>
      <button className="btn btn-pri" disabled={busy} onClick={submit}><Icon name="check" /> Save record</button>
    </div>
  );
}

function DrugForm({ item, busy, commit, onDone }: {
  item: DrugRec | null; busy: boolean; commit: Commit; onDone: () => void;
}) {
  const [name, setName] = useState(item?.name || "");
  const [category, setCategory] = useState(item?.category || "");
  const [unit, setUnit] = useState(item?.unit || "doses");
  const [qty, setQty] = useState(item ? String(item.qty) : "");
  const [reorder, setReorder] = useState(item ? String(item.reorder) : "");
  const [note, setNote] = useState(item?.note || "");

  async function submit() {
    await commit(() => act.saveDrug({
      id: item?.id, name, category: category || undefined, unit: unit || undefined,
      qty: parseFloat(qty) || 0, reorder: parseFloat(reorder) || 0, note: note || undefined,
    }), item ? "Item updated" : "Item added");
    onDone();
  }

  return (
    <div className="card pad form rise">
      <div className="field"><label>Name</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Oxytetracycline" /></div>
      <div className="row2">
        <div className="field"><label>Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">—</option>
            {["Antibiotic", "Vaccine", "Dewormer", "Dip / spray", "Mineral", "Other"].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="field"><label>Unit</label><input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="doses / ml / kg" /></div>
      </div>
      <div className="row2">
        <div className="field"><label>Quantity in stock</label><input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0" /></div>
        <div className="field"><label>Reorder at</label><input inputMode="decimal" value={reorder} onChange={(e) => setReorder(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0" /></div>
      </div>
      <div className="field"><label>Note</label><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="optional" /></div>
      <button className="btn btn-pri" disabled={busy || !name.trim()} onClick={submit}><Icon name="check" /> {item ? "Save changes" : "Add item"}</button>
    </div>
  );
}

function SpendBars({ values, labels }: { values: number[]; labels: string[] }) {
  const w = 320, h = 150, padX = 12, padTop = 18, padBottom = 22;
  const max = Math.max(1, ...values);
  const n = values.length;
  const bw = (w - padX * 2) / n;
  const baseY = h - padBottom;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="150" role="img" aria-label="Monthly health spend">
      <line x1={padX} y1={padTop} x2={w - padX} y2={padTop} stroke="var(--line)" strokeWidth="1" strokeDasharray="3 4" />
      <text x={padX} y={padTop - 5} fontSize="11" fill="var(--faint)">${Math.round(max)}</text>
      {values.map((v, i) => {
        const bh = (v / max) * (baseY - padTop);
        return (
          <g key={i}>
            <rect x={padX + i * bw + bw * 0.18} y={baseY - bh} width={bw * 0.64} height={bh} rx="3" fill="var(--primary)" opacity={v ? 1 : 0.25} />
            <text x={padX + i * bw + bw / 2} y={h - 6} fontSize="11" fill="var(--faint)" textAnchor="middle">{labels[i]}</text>
          </g>
        );
      })}
      <line x1={padX} y1={baseY} x2={w - padX} y2={baseY} stroke="var(--line)" strokeWidth="1" />
    </svg>
  );
}
