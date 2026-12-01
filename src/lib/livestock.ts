// Papraz livestock domain logic — pure, shared by server & client.
// All dates are "YYYY-MM-DD" strings so logic is identical everywhere.

export type GroupKey =
  | "milking" | "dry" | "in_calf_heifer" | "bulling_heifer"
  | "heifer_u1" | "bull_calf" | "bull";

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
  pd: PdRec[];
  events: Evt[];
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
  milking:        { label: "Milking cows",       short: "Milking",     icon: "milk",  color: "var(--g-milk)",   order: 1 },
  dry:            { label: "Dry cows",            short: "Dry",         icon: "drop",  color: "var(--g-dry)",    order: 2 },
  in_calf_heifer: { label: "In-calf heifers",     short: "In-calf",     icon: "seed",  color: "var(--g-incalf)", order: 3 },
  bulling_heifer: { label: "Bulling heifers",     short: "Bulling",     icon: "heart", color: "var(--g-bulling)",order: 4 },
  heifer_u1:      { label: "Heifers under 1 yr",  short: "<1 yr",       icon: "baby",  color: "var(--g-u1)",     order: 5 },
  bull_calf:      { label: "Bull calves",         short: "Bull calves", icon: "baby",  color: "var(--g-bcalf)",  order: 6 },
  bull:           { label: "Bulls",               short: "Bulls",       icon: "cow",   color: "var(--g-bull)",   order: 7 },
};
export const groupKeys = (Object.keys(GROUPS) as GroupKey[]).sort((a, b) => GROUPS[a].order - GROUPS[b].order);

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
  (a.group === "heifer_u1" || a.group === "bull_calf");

export function buildAlerts(animals: Animal[], censusKey: string | null): Alert[] {
  const out: Alert[] = [];
  const push = (a: Animal | null, o: Omit<Alert, "animalId" | "animalTag" | "due">) =>
    out.push({ ...o, animalId: a?.id ?? null, animalTag: a?.tag ?? null, due: daysUntil(parseD(o.date)) });

  for (const a of animals) {
    const d = derive(a);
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
      if (daysUntil(d.steamUp) <= 5 && daysUntil(d.steamUp) >= -20)
        push(a, { type: "steam", icon: "seed", date: iso(d.steamUp), title: `Steam up ${a.tag}`, desc: "14 days out · move to steam-up group", priority: daysUntil(d.steamUp) < 0 ? "warn" : "info", action: "steamup" });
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
