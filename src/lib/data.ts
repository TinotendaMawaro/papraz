import "server-only";
import { prisma } from "@/lib/prisma";
import type { Animal, GroupKey, HealthRec, DrugRec, HealthKind, FeedItem } from "@/lib/livestock";

export type FarmData = { animals: Animal[]; census: string | null; health: HealthRec[]; drugs: DrugRec[]; feeds: FeedItem[] };

const pad = (n: number) => String(n).padStart(2, "0");
// @db.Date comes back as a UTC-midnight Date — format with UTC getters so it never drifts a day.
export const toISO = (d: Date | null): string | null =>
  d ? `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}` : null;
// Store a "YYYY-MM-DD" string as a stable UTC-midnight Date.
export const dbDate = (s: string | null | undefined): Date | null =>
  s ? new Date(s + "T00:00:00.000Z") : null;

type DbAnimal = Awaited<ReturnType<typeof prisma.animal.findFirst>> & {
  pd: { day: number; result: "positive" | "negative"; date: Date }[];
  events: { date: Date; type: string; note: string | null }[];
};

export function toDTO(a: DbAnimal): Animal {
  return {
    id: a!.id,
    tag: a!.tag,
    name: a!.name,
    group: a!.group as GroupKey,
    sex: a!.sex,
    dob: toISO(a!.dob),
    damTag: a!.damTag,
    sire: a!.sire,
    aiDate: toISO(a!.aiDate),
    calvingDate: toISO(a!.calvingDate),
    milkYield: a!.milkYield,
    flags: { dehorned: a!.dehorned, dehornMethod: a!.dehornMethod, registered: a!.registered, weaned: a!.weaned },
    placeOfBirth: a!.placeOfBirth,
    moveSnoozeUntil: toISO(a!.moveSnoozeUntil),
    pd: a.pd.map((p) => ({ day: p.day, result: p.result, date: toISO(p.date)! })),
    events: a.events.map((e) => ({ date: toISO(e.date)!, type: e.type, note: e.note })),
  };
}

export async function getFarmData(farmId: string): Promise<FarmData> {
  const [animals, census, health, drugs, feeds] = await Promise.all([
    prisma.animal.findMany({
      where: { farmId },
      include: { pd: true, events: { orderBy: { date: "asc" } } },
      orderBy: [{ tag: "asc" }],
    }),
    prisma.census.findMany({ where: { farmId }, orderBy: { confirmedAt: "desc" }, take: 1 }),
    prisma.healthRecord.findMany({
      where: { farmId },
      include: { animal: { select: { tag: true } } },
      orderBy: { date: "desc" },
    }),
    prisma.drugStock.findMany({ where: { farmId }, orderBy: { name: "asc" } }),
    prisma.feedItem.findMany({ where: { farmId }, orderBy: { name: "asc" } }),
  ]);
  return {
    animals: (animals as unknown as DbAnimal[]).map(toDTO),
    census: census[0]?.period ?? null,
    health: health.map((h): HealthRec => ({
      id: h.id,
      animalId: h.animalId,
      animalTag: (h as any).animal?.tag ?? null,
      date: toISO(h.date)!,
      kind: h.kind as HealthKind,
      product: h.product,
      scope: h.scope,
      dose: h.dose,
      cost: h.cost,
      nextDue: toISO(h.nextDue),
      vet: h.vet,
      note: h.note,
    })),
    drugs: drugs.map((g): DrugRec => ({
      id: g.id, name: g.name, category: g.category, unit: g.unit, qty: g.qty, reorder: g.reorder, note: g.note,
    })),
    feeds: feeds.map((f): FeedItem => ({
      id: f.id, name: f.name, category: f.category, unit: f.unit, qty: f.qty, reorder: f.reorder, note: f.note,
    })),
  };
}
