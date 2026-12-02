import "server-only";
import { prisma } from "@/lib/prisma";
import type { Animal, GroupKey } from "@/lib/livestock";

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

export async function getFarmData(farmId: string) {
  const [animals, census] = await Promise.all([
    prisma.animal.findMany({
      where: { farmId },
      include: { pd: true, events: { orderBy: { date: "asc" } } },
      orderBy: [{ tag: "asc" }],
    }),
    prisma.census.findMany({ where: { farmId }, orderBy: { confirmedAt: "desc" }, take: 1 }),
  ]);
  return {
    animals: (animals as unknown as DbAnimal[]).map(toDTO),
    census: census[0]?.period ?? null,
  };
}
