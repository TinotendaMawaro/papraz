import { PrismaClient, Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const DAY = 86400000;
const now = new Date();
const base = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
const ago = (n: number) => new Date(base.getTime() - n * DAY);

const FARM_ID = "farm_greenvalley";

type Spec = {
  tag: string; name?: string; group: string; sex: "F" | "M";
  dobAgo?: number; dam?: string; sire?: string; aiAgo?: number;
  pd?: { day: number; result: "positive" | "negative"; ago: number }[];
  calvingAgo?: number; yield?: number;
  dehorned?: boolean; dehornMethod?: string; registered?: boolean; weaned?: boolean;
};

const HERD: Spec[] = [
  // Milking cows
  { tag: "A114", name: "Daisy", group: "milking", sex: "F", dobAgo: 1680, sire: "Titan", dam: "A052", aiAgo: 21, yield: 24 },
  { tag: "A108", name: "Clover", group: "milking", sex: "F", dobAgo: 1890, sire: "Titan", dam: "A040", aiAgo: 45, yield: 28 },
  { tag: "A121", name: "Maple", group: "milking", sex: "F", dobAgo: 1510, sire: "Zeus", dam: "A061", aiAgo: 200, pd: [{ day: 45, result: "positive", ago: 155 }], yield: 21 },
  { tag: "A133", name: "Rosie", group: "milking", sex: "F", dobAgo: 1440, sire: "Titan", dam: "A070", aiAgo: 227, pd: [{ day: 45, result: "positive", ago: 182 }], yield: 18 },
  { tag: "A101", name: "Bluebell", group: "milking", sex: "F", dobAgo: 2010, sire: "Zeus", dam: "A033", aiAgo: 10, yield: 30 },
  { tag: "A077", name: "Willow", group: "milking", sex: "F", dobAgo: 2240, sire: "Titan", dam: "A021", aiAgo: 23, pd: [{ day: 45, result: "negative", ago: 2 }], yield: 26 },
  { tag: "A055", name: "Ivy", group: "milking", sex: "F", dobAgo: 2480, sire: "Zeus", dam: "A010", aiAgo: 293, pd: [{ day: 45, result: "positive", ago: 248 }], calvingAgo: 10, yield: 20 },
  // Dry cows
  { tag: "A090", name: "Fern", group: "dry", sex: "F", dobAgo: 2120, sire: "Titan", dam: "A028", aiAgo: 270, pd: [{ day: 45, result: "positive", ago: 225 }] },
  { tag: "A066", name: "Hazel", group: "dry", sex: "F", dobAgo: 2350, sire: "Zeus", dam: "A015", aiAgo: 281, pd: [{ day: 45, result: "positive", ago: 236 }] },
  // In-calf heifer
  { tag: "H288", group: "in_calf_heifer", sex: "F", dobAgo: 690, sire: "Titan", dam: "A108", aiAgo: 120, pd: [{ day: 45, result: "positive", ago: 75 }] },
  // Bulling heifer
  { tag: "H301", group: "bulling_heifer", sex: "F", dobAgo: 470, dam: "A121" },
  // Heifers under 1 / calves
  { tag: "C223", group: "heifer_u1", sex: "F", dobAgo: 10, dam: "A055", sire: "Zeus" },
  { tag: "C198", group: "heifer_u1", sex: "F", dobAgo: 84, dam: "A090", sire: "Titan", dehorned: true, dehornMethod: "paste", registered: true },
  { tag: "C185", group: "heifer_u1", sex: "F", dobAgo: 150, dam: "A066", sire: "Titan", dehorned: true, dehornMethod: "paste", registered: true, weaned: true },
  { tag: "H275", group: "heifer_u1", sex: "F", dobAgo: 220, dam: "A101", sire: "Zeus", dehorned: true, dehornMethod: "paste", registered: true, weaned: true },
  // Bull calf (dehorn missed → hot-iron window + registration due)
  { tag: "C210", group: "bull_calf", sex: "M", dobAgo: 30, dam: "A121", sire: "Zeus" },
  // Bulls
  { tag: "B01", name: "Titan", group: "bull", sex: "M", dobAgo: 1500 },
  { tag: "B02", name: "Zeus", group: "bull", sex: "M", dobAgo: 1320 },
];

async function main() {
  await prisma.farm.upsert({
    where: { id: FARM_ID },
    create: { id: FARM_ID, name: "Green Valley Dairy" },
    update: { name: "Green Valley Dairy" },
  });

  const hash = await bcrypt.hash("papraz123", 10);
  const users = [
    { email: "manager@papraz.farm", name: "Farm Manager", role: "MANAGER" as const },
    { email: "ceo@papraz.farm", name: "Owner / CEO", role: "CEO" as const },
    { email: "viewer@papraz.farm", name: "Team Viewer", role: "VIEWER" as const },
  ];
  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      create: { ...u, passwordHash: hash, farmId: FARM_ID },
      update: { name: u.name, role: u.role, farmId: FARM_ID },
    });
  }

  // Clean reseed of the herd
  await prisma.animal.deleteMany({ where: { farmId: FARM_ID } });

  for (const s of HERD) {
    const events: Prisma.EventCreateWithoutAnimalInput[] = [];
    if (s.dobAgo !== undefined && (s.group === "heifer_u1" || s.group === "bull_calf"))
      events.push({ date: ago(s.dobAgo), type: "Born", note: s.dam ? `Dam ${s.dam}` : null });
    if (s.aiAgo !== undefined)
      events.push({ date: ago(s.aiAgo), type: "Insemination", note: s.sire ? `Sire ${s.sire}` : null });
    for (const p of s.pd ?? [])
      events.push({ date: ago(p.ago), type: `${p.day}-day PD`, note: p.result === "positive" ? "Confirmed in-calf" : "Open — returned" });
    if (s.calvingAgo !== undefined)
      events.push({ date: ago(s.calvingAgo), type: "Calving", note: "Live heifer calf — tag C223" });

    await prisma.animal.create({
      data: {
        farmId: FARM_ID,
        tag: s.tag,
        name: s.name ?? null,
        group: s.group as any,
        sex: s.sex,
        dob: s.dobAgo !== undefined ? ago(s.dobAgo) : null,
        damTag: s.dam ?? null,
        sire: s.sire ?? null,
        aiDate: s.aiAgo !== undefined ? ago(s.aiAgo) : null,
        calvingDate: s.calvingAgo !== undefined ? ago(s.calvingAgo) : null,
        milkYield: s.yield ?? 0,
        dehorned: !!s.dehorned,
        dehornMethod: s.dehornMethod ?? null,
        registered: !!s.registered,
        weaned: !!s.weaned,
        pd: { create: (s.pd ?? []).map((p) => ({ day: p.day, result: p.result, date: ago(p.ago) })) },
        events: { create: events },
      },
    });
  }

  console.log(`Seeded Green Valley Dairy · ${HERD.length} animals · 3 users (password: papraz123)`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
