// Papraz livestock domain logic — pure, shared by server & client.
// All dates are "YYYY-MM-DD" strings so logic is identical everywhere.

export type GroupKey =
  | "calf_pen" | "weaners" | "pre_bulling" | "bulling"
  | "milking" | "dry" | "steam_up" | "bull";

export type PdRec = { day: number; result: "positive" | "negative"; date: string };
export type Evt = { date: string; type: string; note?: string | null };

export type Animal = {
  id: string;
  tag: string;
  name: string | null;
  group: GroupKey;
  sex: "F" | "M";
  dob: string | null;
  damTag: string | null;
  sire: string | null;
  aiDate: string | null;
  calvingDate: string | null;
  milkYield: number;
  flags: { dehorned: boolean; dehornMethod: string | null; registered: boolean; weaned: boolean };
  placeOfBirth: string | null;
  moveSnoozeUntil: string | null;
  pd: PdRec[];
  events: Evt[];
};

export type HealthKind = "vet_visit" | "vaccination" | "deworming" | "dipping" | "treatment";
export type HealthRec = {
  id: string;
  animalId: string | null;
  animalTag: string | null;
  date: string;
  kind: HealthKind;
  product: string | null;
  scope: string | null;
  dose: string | null;
  cost: number;
  nextDue: string | null;
  vet: string | null;
  note: string | null;
};
export type DrugRec = {
  id: string;
  name: string;
  category: string | null;
  unit: string;
  qty: number;
  reorder: number;
  note: string | null;
};
export type FeedItem = {
  id: string;
  name: string;
  category: string | null;
  unit: string;
  qty: number;
  reorder: number;
  note: string | null;
};
export const FEED_CATEGORIES = ["Concentrate", "Roughage", "Mineral / lick", "Other"];

// Somatic cell count thresholds (thousands cells/ml).
export const SCC_WARN = 200; // subclinical mastitis risk
export const SCC_HIGH = 400; // high — likely penalty / treat
export const sccLevel = (scc: number): "ok" | "warn" | "high" =>
  scc <= 0 ? "ok" : scc >= SCC_HIGH ? "high" : scc >= SCC_WARN ? "warn" : "ok";
// Target bands for milk composition (%), used to tint entries.
export const COMP_TARGET = {
  fat: { min: 3.5, label: "Butterfat" },
  protein: { min: 3.2, label: "Protein" },
  lactose: { min: 4.5, label: "Lactose" },
  snf: { min: 8.5, label: "SNF" },
};

export const HEALTH_KINDS: Record<HealthKind, { label: string; short: string; icon: string; color: string }> = {
  vet_visit:   { label: "Vet visit",      short: "Vet",      icon: "steth",   color: "var(--info)" },
  vaccination: { label: "Vaccination",    short: "Vaccine",  icon: "syringe", color: "var(--primary)" },
  deworming:   { label: "Deworming",      short: "Dewormer", icon: "pill",    color: "var(--accent)" },
  dipping:     { label: "Dipping / spray", short: "Dipping", icon: "drop",    color: "var(--g-dry)" },
  treatment:   { label: "Treatment",      short: "Treat",    icon: "cross",   color: "var(--warn)" },
};
export const healthKinds = Object.keys(HEALTH_KINDS) as HealthKind[];
// Default recurrence (days) used to pre-fill the next-due date when scheduling a protocol.
export const HEALTH_INTERVAL: Record<HealthKind, number> = {
  vaccination: 180, deworming: 90, dipping: 14, vet_visit: 0, treatment: 0,
};

export type Priority = "crit" | "warn" | "info" | "good";
export type Alert = {
  animalId: string | null;
  animalTag: string | null;
  type: string;
  icon: string;
  date: string;
  due: number;
  title: string;
  desc: string;
  priority: Priority;
  action?: string;
};

export const DAY = 86400000;
export const r1 = (n: number) => Math.round(n * 10) / 10;
const pad = (n: number) => String(n).padStart(2, "0");
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseD = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const todayD = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
export const daysUntil = (d: Date) => Math.round((d.getTime() - todayD().getTime()) / DAY);

export const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
export const DOW = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
export const fmt = (d: Date | null) => (d ? `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}` : "—");
export const fmtShort = (d: Date) => `${d.getDate()} ${MON[d.getMonth()]}`;

export function rel(n: number): string {
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  if (n < 0) return `${-n}d overdue`;
  if (n <= 14) return `in ${n} days`;
  if (n <= 60) return `in ${Math.round(n / 7)} wks`;
  return `in ${Math.round(n / 30)} mo`;
}

export const GROUPS: Record<GroupKey, { label: string; short: string; icon: string; color: string; order: number }> = {
  calf_pen:     { label: "Calf pen (0–3 mo)",         short: "Calf pen",    icon: "baby",  color: "var(--g-bcalf)",  order: 1 },
  weaners:      { label: "Weaners (3–6 mo)",          short: "Weaners",     icon: "baby",  color: "var(--g-u1)",     order: 2 },
  pre_bulling:  { label: "Pre-bulling (6–12 mo)",     short: "Pre-bulling", icon: "seed",  color: "var(--g-bulling)",order: 3 },
  bulling:      { label: "Bulling & in-calf (12 mo+)", short: "Bulling",    icon: "heart", color: "var(--g-incalf)", order: 4 },
  milking:      { label: "Milking cows",              short: "Milking",     icon: "milk",  color: "var(--g-milk)",   order: 5 },
  dry:          { label: "Dry cows",                  short: "Dry",         icon: "drop",  color: "var(--g-dry)",    order: 6 },
  steam_up:     { label: "Steam-up group",            short: "Steam-up",    icon: "seed",  color: "var(--accent)",   order: 7 },
  bull:         { label: "Bulls",                     short: "Bulls",       icon: "cow",   color: "var(--g-bull)",   order: 8 },
};
export const groupKeys = (Object.keys(GROUPS) as GroupKey[]).sort((a, b) => GROUPS[a].order - GROUPS[b].order);

// Age-based group progression for youngstock (days since birth).
export const AGE_MOVE: { from: GroupKey; to: GroupKey; atDays: number }[] = [
  { from: "calf_pen", to: "weaners", atDays: 90 },
  { from: "weaners", to: "pre_bulling", atDays: 180 },
  { from: "pre_bulling", to: "bulling", atDays: 365 },
];
// The group move an animal is due (or nearly due) for, by age. Null if none.
export function dueMove(a: Animal): { to: GroupKey; dueDate: Date } | null {
  if (!a.dob) return null;
  const rule = AGE_MOVE.find((r) => r.from === a.group);
  if (!rule) return null;
  if (rule.to === "bulling" && a.sex !== "F") return null; // males don't enter the bulling group
  const dueDate = addDays(parseD(a.dob), rule.atDays);
  if (daysUntil(dueDate) > 3) return null; // surface only within 3 days of, or past, the threshold
  return { to: rule.to, dueDate };
}
export const moveSnoozed = (a: Animal) => !!a.moveSnoozeUntil && daysUntil(parseD(a.moveSnoozeUntil)) > 0;

export function derive(a: Animal) {
  const d: Record<string, any> = {};
  if (a.aiDate) {
    const ai = parseD(a.aiDate);
    d.ai = ai; d.heat = addDays(ai, 21); d.pd1 = addDays(ai, 45); d.pd2 = addDays(ai, 180);
    d.expCalving = addDays(ai, 283); d.dryOff = addDays(ai, 223); d.steamUp = addDays(ai, 269);
  }
  d.pd1r = a.pd?.find((p) => p.day === 45)?.result || null;
  d.pd2r = a.pd?.find((p) => p.day === 180)?.result || null;
  d.pregnant = d.pd1r === "positive";
  d.open = d.pd1r === "negative";
  if (a.calvingDate) d.calving = parseD(a.calvingDate);
  if (a.dob) {
    d.dob = parseD(a.dob);
    d.dehornPaste = addDays(d.dob, 10); d.dehornIron = addDays(d.dob, 28);
    d.reg = addDays(d.dob, 30); d.wean = addDays(d.dob, 84);
    d.ageDays = -daysUntil(d.dob);
  }
  return d;
}

export const isCalf = (a: Animal) =>
  !!a.dob && (todayD().getTime() - parseD(a.dob).getTime()) / DAY < 120 &&
  (a.group === "calf_pen" || a.group === "weaners");

export function buildAlerts(animals: Animal[], censusKey: string | null, health: HealthRec[] = [], drugs: DrugRec[] = [], feeds: FeedItem[] = []): Alert[] {
  const out: Alert[] = [];
  const push = (a: Animal | null, o: Omit<Alert, "animalId" | "animalTag" | "due">) =>
    out.push({ ...o, animalId: a?.id ?? null, animalTag: a?.tag ?? null, due: daysUntil(parseD(o.date)) });

  for (const a of animals) {
    const d = derive(a);
    // Age-based group movement (snoozable)
    const mv = dueMove(a);
    if (mv && !moveSnoozed(a)) {
      const n = daysUntil(mv.dueDate);
      push(a, { type: "move", icon: "refresh", date: iso(mv.dueDate),
        title: `Move ${a.tag} to ${GROUPS[mv.to].short}`,
        desc: `${Math.floor((d.ageDays ?? 0) / 30)} mo old · ${GROUPS[a.group].short} → ${GROUPS[mv.to].short}`,
        priority: n < 0 ? "warn" : "info", action: "move" });
    }
    if (d.open) {
      push(a, { type: "repro", icon: "syringe", date: iso(addDays(parseD(a.aiDate!), 46)),
        title: `Re-inseminate ${a.tag}`, desc: `Returned open at 45-day check · ${a.name || "heifer"}`, priority: "crit", action: "reinseminate" });
      continue;
    }
    if (a.aiDate && !d.pregnant && !d.open) {
      if (d.heat && daysUntil(d.heat) >= -6 && daysUntil(d.heat) <= 18)
        push(a, { type: "heat", icon: "heart", date: iso(d.heat), title: `Watch ${a.tag} for return to heat`, desc: `21 days post-AI · ${a.name || "cow"}`, priority: "info" });
      if (d.pd1 && daysUntil(d.pd1) <= 10)
        push(a, { type: "pd", icon: "syringe", date: iso(d.pd1), title: `Pregnancy check due · ${a.tag}`, desc: "45-day PD · confirm positive or open", priority: daysUntil(d.pd1) <= 0 ? "warn" : "info", action: "pd45" });
    }
    if (d.pregnant && !d.calving) {
      if (!d.pd2r && daysUntil(d.pd2) <= 14)
        push(a, { type: "pd", icon: "syringe", date: iso(d.pd2), title: `180-day re-check · ${a.tag}`, desc: "Confirm pregnancy holds", priority: daysUntil(d.pd2) <= 0 ? "warn" : "info", action: "pd180" });
      if (a.group === "milking" && daysUntil(d.dryOff) <= 7)
        push(a, { type: "dryoff", icon: "drop", date: iso(d.dryOff), title: `Dry off ${a.tag}`, desc: "60 days to calving · stop milking", priority: daysUntil(d.dryOff) < 0 ? "crit" : "warn", action: "dryoff" });
      if (a.group !== "steam_up" && daysUntil(d.steamUp) <= 5 && daysUntil(d.steamUp) >= -20)
        push(a, { type: "steam", icon: "seed", date: iso(d.steamUp), title: `Steam up ${a.tag}`, desc: "14 days out · move to steam-up group", priority: daysUntil(d.steamUp) < 0 ? "warn" : "info", action: "move" });
      if (daysUntil(d.expCalving) <= 12)
        push(a, { type: "calving", icon: "baby", date: iso(d.expCalving), title: `Calving due · ${a.tag}`, desc: "Monitor closely · record calf on delivery", priority: daysUntil(d.expCalving) < 0 ? "crit" : "warn", action: "calving" });
    }
    if (isCalf(a)) {
      if (!a.flags.dehorned) {
        if (daysUntil(d.dehornPaste) <= 4 && daysUntil(d.dehornPaste) >= -4)
          push(a, { type: "dehorn", icon: "scissors", date: iso(d.dehornPaste), title: `Dehorn calf ${a.tag}`, desc: "Day 10 · dehorning paste", priority: "warn", action: "dehorn" });
        else if (daysUntil(d.dehornPaste) < -4 && daysUntil(d.dehornIron) <= 6)
          push(a, { type: "dehorn", icon: "flame", date: iso(d.dehornIron), title: `Hot-iron dehorn ${a.tag}`, desc: "Paste window missed · 4-week hot iron", priority: "crit", action: "dehorn" });
      }
      if (!a.flags.registered && daysUntil(d.reg) <= 7)
        push(a, { type: "reg", icon: "cert", date: iso(d.reg), title: `Register ${a.tag} · birth cert`, desc: "Record place of birth · 1 month", priority: daysUntil(d.reg) < 0 ? "warn" : "info", action: "register" });
      if (!a.flags.weaned && daysUntil(d.wean) <= 7)
        push(a, { type: "wean", icon: "milk", date: iso(d.wean), title: `Wean calf ${a.tag}`, desc: "12 weeks old", priority: daysUntil(d.wean) < 0 ? "warn" : "info", action: "wean" });
    }
  }

  // Health & vet schedule — surface next-due vaccinations, dewormings, dippings, re-checks.
  for (const h of health) {
    if (!h.nextDue) continue;
    const n = daysUntil(parseD(h.nextDue));
    if (n > 21) continue; // only surface within 3 weeks of, or past, due
    const k = HEALTH_KINDS[h.kind];
    const who = h.animalTag ? h.animalTag : h.scope || "Whole herd";
    push(h.animalId ? ({ id: h.animalId, tag: h.animalTag } as any) : null, {
      type: "health", icon: k.icon, date: h.nextDue,
      title: `${k.label} due · ${who}`,
      desc: h.product ? `${h.product}${h.dose ? ` · ${h.dose}` : ""}` : k.label,
      priority: n < 0 ? "crit" : n <= 7 ? "warn" : "info", action: "health",
    });
  }
  // Drug store — flag items at or below their reorder level.
  for (const g of drugs) {
    if (g.reorder <= 0 || g.qty > g.reorder) continue;
    out.push({
      animalId: null, animalTag: null, type: "stock", icon: "box", date: iso(todayD()), due: 0,
      title: `Reorder ${g.name}`,
      desc: `${g.qty} ${g.unit} left · reorder at ${g.reorder}`,
      priority: g.qty <= 0 ? "crit" : "warn", action: "health",
    });
  }
  // Feed store — flag feed running low.
  for (const f of feeds) {
    if (f.reorder <= 0 || f.qty > f.reorder) continue;
    out.push({
      animalId: null, animalTag: null, type: "feed", icon: "wheat", date: iso(todayD()), due: 0,
      title: `Restock ${f.name}`,
      desc: `${r1(f.qty)} ${f.unit} left · reorder at ${f.reorder}`,
      priority: f.qty <= 0 ? "crit" : "warn", action: "feed",
    });
  }

  const T = todayD();
  const censusDate = new Date(T.getFullYear(), T.getMonth(), 1);
  const doneThisMonth = censusKey === `${T.getFullYear()}-${T.getMonth()}`;
  if (!doneThisMonth)
    out.push({ animalId: null, animalTag: null, type: "census", icon: "cow", date: iso(censusDate), due: daysUntil(censusDate),
      title: "Monthly herd census due", desc: "Confirm group counts · animals move between groups", priority: daysUntil(censusDate) < 0 ? "warn" : "info", action: "census" });

  const rank: Record<Priority, number> = { crit: 0, warn: 1, info: 2, good: 3 };
  out.sort((x, y) => x.due - y.due || rank[x.priority] - rank[y.priority]);
  return out;
}

export const censusKeyNow = () => { const T = todayD(); return `${T.getFullYear()}-${T.getMonth()}`; };
export function bucketOf(n: number) {
  if (n < 0) return "Overdue";
  if (n === 0) return "Today";
  if (n <= 7) return "This week";
  if (n <= 30) return "Next 30 days";
  return "Later";
}
export function ageStr(days: number) {
  if (days < 60) return `${days} days`;
  if (days < 730) return `${Math.floor(days / 30)} months`;
  return `${(days / 365).toFixed(1)} years`;
}
