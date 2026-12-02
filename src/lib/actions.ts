"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getFarmData, dbDate, toISO } from "@/lib/data";
import { censusKeyNow } from "@/lib/livestock";

type Ctx = { farmId: string; role: "MANAGER" | "CEO" | "VIEWER" };

async function ctx(): Promise<Ctx> {
  const session = await auth();
  if (!session?.user) throw new Error("Not signed in");
  return { farmId: session.user.farmId, role: session.user.role };
}
async function manager(): Promise<Ctx> {
  const c = await ctx();
  if (c.role !== "MANAGER") throw new Error("Read-only — only the Farm Manager can make changes");
  return c;
}
// Confirm an animal belongs to this farm, then return it.
async function owned(farmId: string, id: string) {
  const a = await prisma.animal.findFirst({ where: { id, farmId } });
  if (!a) throw new Error("Animal not found");
  return a;
}
const todayISO = () => toISO(new Date())!;

async function result(farmId: string) {
  return getFarmData(farmId);
}

export async function addAnimal(input: {
  tag: string; name?: string; group: string; sex: "F" | "M";
  dob?: string; damTag?: string; sire?: string; milkYield?: number;
}) {
  const { farmId } = await manager();
  const tag = input.tag.trim();
  if (!tag) throw new Error("Tag is required");
  const dupe = await prisma.animal.findFirst({ where: { farmId, tag } });
  if (dupe) throw new Error("That tag already exists");
  await prisma.animal.create({
    data: {
      farmId, tag, name: input.name?.trim() || null, group: input.group as any, sex: input.sex,
      dob: dbDate(input.dob), damTag: input.damTag?.trim() || null, sire: input.sire?.trim() || null,
      milkYield: input.milkYield || 0,
    },
  });
  return result(farmId);
}

export async function updateAnimal(id: string, input: {
  tag: string; name?: string; group: string; sex: "F" | "M";
  dob?: string; damTag?: string; sire?: string; milkYield?: number;
}) {
  const { farmId } = await manager();
  await owned(farmId, id);
  const tag = input.tag.trim();
  const dupe = await prisma.animal.findFirst({ where: { farmId, tag, NOT: { id } } });
  if (dupe) throw new Error("That tag already exists");
  await prisma.animal.update({
    where: { id },
    data: {
      tag, name: input.name?.trim() || null, group: input.group as any, sex: input.sex,
      dob: dbDate(input.dob), damTag: input.damTag?.trim() || null, sire: input.sire?.trim() || null,
      milkYield: input.milkYield ?? 0,
    },
  });
  return result(farmId);
}

export async function recordAI(id: string, input: { aiDate: string; sire?: string }) {
  const { farmId } = await manager();
  const a = await owned(farmId, id);
  await prisma.pdRecord.deleteMany({ where: { animalId: id } });
  await prisma.animal.update({
    where: { id },
    data: { aiDate: dbDate(input.aiDate), sire: input.sire?.trim() || a.sire, calvingDate: null },
  });
  await prisma.event.create({
    data: { animalId: id, date: dbDate(input.aiDate)!, type: "Insemination", note: input.sire ? `Sire ${input.sire}` : null },
  });
  return result(farmId);
}

export async function recordPD(id: string, input: { day: number; result: "positive" | "negative"; date: string }) {
  const { farmId } = await manager();
  const a = await owned(farmId, id);
  await prisma.pdRecord.deleteMany({ where: { animalId: id, day: input.day } });
  await prisma.pdRecord.create({ data: { animalId: id, day: input.day, result: input.result, date: dbDate(input.date)! } });
  await prisma.event.create({
    data: { animalId: id, date: dbDate(input.date)!, type: `${input.day}-day PD`,
      note: input.result === "positive" ? "Confirmed in-calf" : "Open — returned" },
  });
  // In-calf and bulling heifers stay together in the "bulling" group — no move on PD.
  return result(farmId);
}

export async function dryOff(id: string) {
  const { farmId } = await manager();
  await owned(farmId, id);
  await prisma.animal.update({ where: { id }, data: { group: "dry", milkYield: 0 } });
  await prisma.event.create({ data: { animalId: id, date: dbDate(todayISO())!, type: "Dried off", note: "Moved to dry group" } });
  return result(farmId);
}

export async function recordCalving(id: string, input: { date: string; calfTag?: string; calfSex: "F" | "M"; place?: string }) {
  const { farmId } = await manager();
  const a = await owned(farmId, id);
  await prisma.animal.update({
    where: { id },
    data: { calvingDate: dbDate(input.date), group: "milking", milkYield: a.milkYield || 18 },
  });
  const calfTag = input.calfTag?.trim();
  await prisma.event.create({
    data: { animalId: id, date: dbDate(input.date)!, type: "Calving",
      note: calfTag ? `Live ${input.calfSex === "F" ? "heifer" : "bull"} calf — tag ${calfTag}` : "Calved" },
  });
  if (calfTag) {
    const exists = await prisma.animal.findFirst({ where: { farmId, tag: calfTag } });
    if (!exists) {
      const calf = await prisma.animal.create({
        data: {
          farmId, tag: calfTag, group: "calf_pen", sex: input.calfSex,
          dob: dbDate(input.date), damTag: a.tag, sire: a.sire, placeOfBirth: input.place?.trim() || null,
        },
      });
      await prisma.event.create({ data: { animalId: calf.id, date: dbDate(input.date)!, type: "Born", note: `Dam ${a.tag}` } });
    }
  }
  return result(farmId);
}

export async function recordDehorn(id: string, method: "paste" | "iron") {
  const { farmId } = await manager();
  await owned(farmId, id);
  await prisma.animal.update({ where: { id }, data: { dehorned: true, dehornMethod: method } });
  await prisma.event.create({
    data: { animalId: id, date: dbDate(todayISO())!, type: "Dehorned", note: method === "paste" ? "Dehorning paste" : "Hot iron" },
  });
  return result(farmId);
}

export async function markFlag(id: string, flag: "registered" | "weaned", place?: string) {
  const { farmId } = await manager();
  await owned(farmId, id);
  await prisma.animal.update({
    where: { id },
    data: flag === "registered" ? { registered: true, placeOfBirth: place?.trim() || undefined } : { weaned: true },
  });
  await prisma.event.create({
    data: { animalId: id, date: dbDate(todayISO())!, type: flag === "registered" ? "Registered" : "Weaned",
      note: flag === "registered" && place ? `Place of birth: ${place}` : null },
  });
  return result(farmId);
}

export async function addNote(id: string, text: string) {
  const { farmId } = await manager();
  await owned(farmId, id);
  const t = text.trim();
  if (!t) throw new Error("Write something first");
  await prisma.event.create({ data: { animalId: id, date: dbDate(todayISO())!, type: "Note", note: t } });
  return result(farmId);
}

export async function moveGroup(id: string, toGroup: string) {
  const { farmId } = await manager();
  const a = await owned(farmId, id);
  await prisma.animal.update({ where: { id }, data: { group: toGroup as any, moveSnoozeUntil: null } });
  await prisma.event.create({
    data: { animalId: id, date: dbDate(todayISO())!, type: "Group move", note: `${a.group} → ${toGroup}` },
  });
  return result(farmId);
}

export async function snoozeMove(id: string, days: number) {
  const { farmId } = await manager();
  await owned(farmId, id);
  const until = new Date(Date.now() + days * 86400000);
  await prisma.animal.update({ where: { id }, data: { moveSnoozeUntil: dbDate(toISO(until)!) } });
  return result(farmId);
}

export type MilkRow = { animalId: string; date: string; am: number; pm: number };

export async function loadMilk(month: string): Promise<MilkRow[]> {
  const { farmId } = await ctx();
  const start = new Date(month + "-01T00:00:00.000Z");
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const recs = await prisma.milkRecord.findMany({ where: { farmId, date: { gte: start, lt: end } } });
  return recs.map((r) => ({ animalId: r.animalId, date: toISO(r.date)!, am: r.am, pm: r.pm }));
}

export async function saveMilkDay(dateISO: string, entries: { animalId: string; am: number; pm: number }[]): Promise<MilkRow[]> {
  const { farmId } = await manager();
  const d = dbDate(dateISO)!;
  const owned = new Set(
    (await prisma.animal.findMany({ where: { farmId, id: { in: entries.map((e) => e.animalId) } }, select: { id: true } })).map((a) => a.id)
  );
  for (const e of entries) {
    if (!owned.has(e.animalId)) continue;
    const am = Number.isFinite(e.am) ? Math.max(0, e.am) : 0;
    const pm = Number.isFinite(e.pm) ? Math.max(0, e.pm) : 0;
    await prisma.milkRecord.upsert({
      where: { animalId_date: { animalId: e.animalId, date: d } },
      create: { animalId: e.animalId, farmId, date: d, am, pm },
      update: { am, pm },
    });
  }
  return loadMilk(dateISO.slice(0, 7));
}

// ---------- Health & Vet ----------

export async function addHealth(input: {
  date: string; kind: "vet_visit" | "vaccination" | "deworming" | "dipping" | "treatment";
  animalId?: string; scope?: string; product?: string; dose?: string;
  cost?: number; vet?: string; note?: string; nextDue?: string;
}) {
  const { farmId } = await manager();
  let animalTag: string | null = null;
  if (input.animalId) {
    const a = await owned(farmId, input.animalId);
    animalTag = a.tag;
  }
  await prisma.healthRecord.create({
    data: {
      farmId,
      animalId: input.animalId || null,
      date: dbDate(input.date)!,
      kind: input.kind as any,
      product: input.product?.trim() || null,
      scope: input.animalId ? animalTag : input.scope?.trim() || "Whole herd",
      dose: input.dose?.trim() || null,
      cost: Number.isFinite(input.cost) ? Math.max(0, input.cost!) : 0,
      vet: input.vet?.trim() || null,
      note: input.note?.trim() || null,
      nextDue: dbDate(input.nextDue),
    },
  });
  if (input.animalId) {
    await prisma.event.create({
      data: { animalId: input.animalId, date: dbDate(input.date)!, type: "Health",
        note: `${input.kind.replace("_", " ")}${input.product ? ` · ${input.product}` : ""}` },
    });
  }
  return result(farmId);
}

export async function deleteHealth(id: string) {
  const { farmId } = await manager();
  const rec = await prisma.healthRecord.findFirst({ where: { id, farmId } });
  if (!rec) throw new Error("Record not found");
  await prisma.healthRecord.delete({ where: { id } });
  return result(farmId);
}

// Mark a scheduled protocol done today and roll its next-due forward by `intervalDays`.
export async function completeHealth(id: string, intervalDays: number) {
  const { farmId } = await manager();
  const rec = await prisma.healthRecord.findFirst({ where: { id, farmId } });
  if (!rec) throw new Error("Record not found");
  const next = intervalDays > 0 ? dbDate(toISO(new Date(Date.now() + intervalDays * 86400000))!) : null;
  await prisma.healthRecord.update({ where: { id }, data: { date: dbDate(todayISO())!, nextDue: next } });
  return result(farmId);
}

export async function saveDrug(input: {
  id?: string; name: string; category?: string; unit?: string; qty: number; reorder?: number; note?: string;
}) {
  const { farmId } = await manager();
  const name = input.name.trim();
  if (!name) throw new Error("Drug name is required");
  const data = {
    name, category: input.category?.trim() || null, unit: input.unit?.trim() || "units",
    qty: Math.max(0, input.qty || 0), reorder: Math.max(0, input.reorder || 0), note: input.note?.trim() || null,
  };
  if (input.id) {
    const ex = await prisma.drugStock.findFirst({ where: { id: input.id, farmId } });
    if (!ex) throw new Error("Item not found");
    await prisma.drugStock.update({ where: { id: input.id }, data });
  } else {
    await prisma.drugStock.create({ data: { farmId, ...data } });
  }
  return result(farmId);
}

export async function adjustDrug(id: string, delta: number) {
  const { farmId } = await manager();
  const ex = await prisma.drugStock.findFirst({ where: { id, farmId } });
  if (!ex) throw new Error("Item not found");
  await prisma.drugStock.update({ where: { id }, data: { qty: Math.max(0, ex.qty + delta) } });
  return result(farmId);
}

export async function deleteDrug(id: string) {
  const { farmId } = await manager();
  const ex = await prisma.drugStock.findFirst({ where: { id, farmId } });
  if (!ex) throw new Error("Item not found");
  await prisma.drugStock.delete({ where: { id } });
  return result(farmId);
}

// ---------- Nutrition & feed ----------

export async function saveFeedItem(input: {
  id?: string; name: string; category?: string; unit?: string; qty: number; reorder?: number; note?: string;
}) {
  const { farmId } = await manager();
  const name = input.name.trim();
  if (!name) throw new Error("Feed name is required");
  const data = {
    name, category: input.category?.trim() || null, unit: input.unit?.trim() || "kg",
    qty: Math.max(0, input.qty || 0), reorder: Math.max(0, input.reorder || 0), note: input.note?.trim() || null,
  };
  if (input.id) {
    const ex = await prisma.feedItem.findFirst({ where: { id: input.id, farmId } });
    if (!ex) throw new Error("Feed not found");
    await prisma.feedItem.update({ where: { id: input.id }, data });
  } else {
    await prisma.feedItem.create({ data: { farmId, ...data } });
  }
  return result(farmId);
}

export async function receiveFeed(id: string, amount: number) {
  const { farmId } = await manager();
  const ex = await prisma.feedItem.findFirst({ where: { id, farmId } });
  if (!ex) throw new Error("Feed not found");
  await prisma.feedItem.update({ where: { id }, data: { qty: Math.max(0, ex.qty + amount) } });
  return result(farmId);
}

export async function deleteFeedItem(id: string) {
  const { farmId } = await manager();
  const ex = await prisma.feedItem.findFirst({ where: { id, farmId } });
  if (!ex) throw new Error("Feed not found");
  await prisma.feedItem.delete({ where: { id } });
  return result(farmId);
}

export type FeedLogRow = { feedItemId: string; date: string; opening: number; am: number; pm: number; received: number };

export async function loadFeed(month: string): Promise<FeedLogRow[]> {
  const { farmId } = await ctx();
  const start = new Date(month + "-01T00:00:00.000Z");
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const recs = await prisma.feedLog.findMany({ where: { farmId, date: { gte: start, lt: end } } });
  return recs.map((r) => ({ feedItemId: r.feedItemId, date: toISO(r.date)!, opening: r.opening, am: r.am, pm: r.pm, received: r.received }));
}

// Save a day's rations. Opening carries from the prior day's balance; the item's
// running stock (qty) is set to that day's closing balance automatically.
export async function saveFeedDay(
  dateISO: string,
  entries: { feedItemId: string; am: number; pm: number; received: number }[]
): Promise<{ feeds: Awaited<ReturnType<typeof result>>["feeds"]; logs: FeedLogRow[] }> {
  const { farmId } = await manager();
  const d = dbDate(dateISO)!;
  const items = await prisma.feedItem.findMany({ where: { farmId } });
  const byId = new Map(items.map((i) => [i.id, i]));
  const num = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0);

  for (const e of entries) {
    const item = byId.get(e.feedItemId);
    if (!item) continue;
    const am = num(e.am), pm = num(e.pm), received = num(e.received);
    // Opening = closing of the most recent earlier day, else current stock.
    const prev = await prisma.feedLog.findFirst({
      where: { feedItemId: e.feedItemId, date: { lt: d } }, orderBy: { date: "desc" },
    });
    const opening = prev ? prev.opening + prev.received - prev.am - prev.pm : item.qty;
    const closing = Math.max(0, opening + received - am - pm);
    await prisma.feedLog.upsert({
      where: { feedItemId_date: { feedItemId: e.feedItemId, date: d } },
      create: { feedItemId: e.feedItemId, farmId, date: d, opening, am, pm, received },
      update: { opening, am, pm, received },
    });
    // Keep the running stock in step with the latest recorded day.
    const latest = await prisma.feedLog.findFirst({ where: { feedItemId: e.feedItemId }, orderBy: { date: "desc" } });
    if (!latest || latest.date.getTime() <= d.getTime()) {
      await prisma.feedItem.update({ where: { id: e.feedItemId }, data: { qty: closing } });
    }
  }
  const [feeds, logs] = await Promise.all([result(farmId).then((r) => r.feeds), loadFeed(dateISO.slice(0, 7))]);
  return { feeds, logs };
}

// ---------- Milk quality (SCC + composition) ----------

export type SccRow = { animalId: string; year: number; month: number; scc: number };
export type CompRow = { id: string; date: string; fat: number; protein: number; lactose: number; snf: number; note: string | null };

export async function loadQuality(year: number): Promise<{ scc: SccRow[]; comp: CompRow[] }> {
  const { farmId } = await ctx();
  const start = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year + 1, 0, 1));
  const [scc, comp] = await Promise.all([
    prisma.sccRecord.findMany({ where: { farmId, year } }),
    prisma.compositionRecord.findMany({ where: { farmId, date: { gte: start, lt: end } }, orderBy: { date: "asc" } }),
  ]);
  return {
    scc: scc.map((r) => ({ animalId: r.animalId, year: r.year, month: r.month, scc: r.scc })),
    comp: comp.map((c) => ({ id: c.id, date: toISO(c.date)!, fat: c.fat, protein: c.protein, lactose: c.lactose, snf: c.snf, note: c.note })),
  };
}

export async function saveScc(year: number, month: number, entries: { animalId: string; scc: number }[]) {
  const { farmId } = await manager();
  const owned = new Set(
    (await prisma.animal.findMany({ where: { farmId, id: { in: entries.map((e) => e.animalId) } }, select: { id: true } })).map((a) => a.id)
  );
  for (const e of entries) {
    if (!owned.has(e.animalId)) continue;
    const scc = Number.isFinite(e.scc) ? Math.max(0, Math.round(e.scc)) : 0;
    await prisma.sccRecord.upsert({
      where: { animalId_year_month: { animalId: e.animalId, year, month } },
      create: { animalId: e.animalId, farmId, year, month, scc },
      update: { scc },
    });
  }
  return loadQuality(year);
}

export async function addComposition(input: { date: string; fat: number; protein: number; lactose: number; snf?: number; note?: string }) {
  const { farmId } = await manager();
  const d = dbDate(input.date);
  if (!d) throw new Error("Sample date is required");
  const n = (v: number | undefined) => (Number.isFinite(v) ? Math.max(0, v!) : 0);
  await prisma.compositionRecord.create({
    data: { farmId, date: d, fat: n(input.fat), protein: n(input.protein), lactose: n(input.lactose), snf: n(input.snf), note: input.note?.trim() || null },
  });
  return loadQuality(d.getUTCFullYear());
}

export async function deleteComposition(id: string) {
  const { farmId } = await manager();
  const rec = await prisma.compositionRecord.findFirst({ where: { id, farmId } });
  if (!rec) throw new Error("Record not found");
  await prisma.compositionRecord.delete({ where: { id } });
  return loadQuality(rec.date.getUTCFullYear());
}

export async function confirmCensus() {
  const { farmId } = await manager();
  const period = censusKeyNow();
  await prisma.census.upsert({
    where: { farmId_period: { farmId, period } },
    create: { farmId, period },
    update: { confirmedAt: new Date() },
  });
  return result(farmId);
}
