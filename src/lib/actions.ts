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
