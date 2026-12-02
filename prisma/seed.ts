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
  // Dry cow + steam-up (close to calving)
  { tag: "A090", name: "Fern", group: "dry", sex: "F", dobAgo: 2120, sire: "Titan", dam: "A028", aiAgo: 270, pd: [{ day: 45, result: "positive", ago: 225 }] },
  { tag: "A066", name: "Hazel", group: "steam_up", sex: "F", dobAgo: 2350, sire: "Zeus", dam: "A015", aiAgo: 281, pd: [{ day: 45, result: "positive", ago: 236 }] },
  // Bulling & in-calf heifers (12 mo+, together)
  { tag: "H288", group: "bulling", sex: "F", dobAgo: 690, sire: "Titan", dam: "A108", aiAgo: 120, pd: [{ day: 45, result: "positive", ago: 75 }] },
  { tag: "H301", group: "bulling", sex: "F", dobAgo: 470, dam: "A121" },
  // Pre-bulling (6-12 mo) — P044 is due to move up to bulling
  { tag: "H275", group: "pre_bulling", sex: "F", dobAgo: 220, dam: "A101", sire: "Zeus", dehorned: true, dehornMethod: "paste", registered: true, weaned: true },
  { tag: "P044", group: "pre_bulling", sex: "F", dobAgo: 364, dam: "A121", sire: "Titan", dehorned: true, dehornMethod: "paste", registered: true, weaned: true },
  // Weaners (3-6 mo) — W101 is due to move up to pre-bulling
  { tag: "C198", group: "weaners", sex: "F", dobAgo: 95, dam: "A090", sire: "Titan", dehorned: true, dehornMethod: "paste", registered: true, weaned: true },
  { tag: "W101", group: "weaners", sex: "F", dobAgo: 178, dam: "A066", sire: "Zeus", dehorned: true, dehornMethod: "paste", registered: true, weaned: true },
  // Calf pen (0-3 mo) — C230 is due to move up to weaners
  { tag: "C223", group: "calf_pen", sex: "F", dobAgo: 10, dam: "A055", sire: "Zeus" },
  { tag: "C210", group: "calf_pen", sex: "M", dobAgo: 30, dam: "A121", sire: "Zeus" },
  { tag: "C230", group: "calf_pen", sex: "F", dobAgo: 88, dam: "A077", sire: "Titan", dehorned: true, dehornMethod: "paste", registered: true },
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

  // Clean reseed of the herd (also clears herd-wide health records, drug store & feed)
  await prisma.healthRecord.deleteMany({ where: { farmId: FARM_ID } });
  await prisma.drugStock.deleteMany({ where: { farmId: FARM_ID } });
  await prisma.feedLog.deleteMany({ where: { farmId: FARM_ID } });
  await prisma.feedItem.deleteMany({ where: { farmId: FARM_ID } });
  await prisma.sccRecord.deleteMany({ where: { farmId: FARM_ID } });
  await prisma.compositionRecord.deleteMany({ where: { farmId: FARM_ID } });
  await prisma.animal.deleteMany({ where: { farmId: FARM_ID } });

  for (const s of HERD) {
    const events: Prisma.EventCreateWithoutAnimalInput[] = [];
    if (s.dobAgo !== undefined && (s.group === "calf_pen" || s.group === "weaners"))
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

  // Daily milk records for milking cows: previous month in full + current month to date.
  const milkers = await prisma.animal.findMany({ where: { farmId: FARM_ID, group: "milking" } });
  const start = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - 1, 1));
  const milkData: Prisma.MilkRecordCreateManyInput[] = [];
  for (const cow of milkers) {
    const yld = cow.milkYield || 22;
    for (let dt = new Date(start); dt <= base; dt.setUTCDate(dt.getUTCDate() + 1)) {
      const v = yld * (0.9 + Math.random() * 0.2);
      const am = Math.round(v * 0.55 * 10) / 10;
      const pm = Math.round((v - am) * 10) / 10;
      milkData.push({ animalId: cow.id, farmId: FARM_ID, date: new Date(dt), am, pm });
    }
  }
  await prisma.milkRecord.createMany({ data: milkData });

  // Drug & vaccine store
  const drugs: Prisma.DrugStockCreateManyInput[] = [
    { farmId: FARM_ID, name: "Foot & Mouth vaccine", category: "Vaccine", unit: "doses", qty: 40, reorder: 15 },
    { farmId: FARM_ID, name: "Lumpy Skin vaccine", category: "Vaccine", unit: "doses", qty: 8, reorder: 10 }, // low
    { farmId: FARM_ID, name: "Albendazole (dewormer)", category: "Dewormer", unit: "ml", qty: 1200, reorder: 300 },
    { farmId: FARM_ID, name: "Amitraz dip concentrate", category: "Dip / spray", unit: "L", qty: 2, reorder: 3 }, // low
    { farmId: FARM_ID, name: "Oxytetracycline LA", category: "Antibiotic", unit: "ml", qty: 500, reorder: 150 },
    { farmId: FARM_ID, name: "Calcium borogluconate", category: "Mineral", unit: "bottles", qty: 6, reorder: 4 },
  ];
  await prisma.drugStock.createMany({ data: drugs });

  // Health & vet records — some overdue, some upcoming, some logged
  const byTag = Object.fromEntries((await prisma.animal.findMany({ where: { farmId: FARM_ID } })).map((a) => [a.tag, a.id]));
  const health = ([
    // Whole-herd dipping every 14 days — next due in 2 days
    { farmId: FARM_ID, date: ago(12), kind: "dipping", product: "Amitraz", scope: "Whole herd", dose: "1:500", cost: 18, nextDue: ago(-2) },
    // Deworming every 90 days — overdue by 5 days
    { farmId: FARM_ID, date: ago(95), kind: "deworming", product: "Albendazole", scope: "Whole herd", dose: "10 ml/head", cost: 60, nextDue: ago(5) },
    // FMD vaccination — upcoming in 12 days
    { farmId: FARM_ID, date: ago(168), kind: "vaccination", product: "Foot & Mouth", scope: "Whole herd", cost: 120, vet: "Dr. Moyo", nextDue: ago(-12) },
    // A vet visit logged (no schedule)
    { farmId: FARM_ID, date: ago(7), kind: "vet_visit", product: null, scope: "Whole herd", cost: 90, vet: "Dr. Moyo", note: "Routine herd health check" },
    // Individual treatment on A077 (mastitis)
    { farmId: FARM_ID, animalId: byTag["A077"], date: ago(3), kind: "treatment", product: "Oxytetracycline LA", dose: "20 ml", cost: 25, vet: "Dr. Moyo", note: "Mild mastitis — LH quarter" },
    // A121 lumpy skin vaccination due soon
    { farmId: FARM_ID, animalId: byTag["A121"], date: ago(170), kind: "vaccination", product: "Lumpy Skin", dose: "2 ml", cost: 8, nextDue: ago(-5) },
  ] as Prisma.HealthRecordCreateManyInput[]).filter((h) => h.animalId !== undefined || h.scope);

  await prisma.healthRecord.createMany({ data: health });

  // Feed store + daily ledger (last 14 days). Opening carries; final stock = last balance.
  const feedSpec = [
    { name: "Dairy meal", category: "Concentrate", unit: "kg", start: 900, draw: 55, reorder: 300, deliverOn: 7, deliverQty: 500 },
    { name: "Maize germ", category: "Concentrate", unit: "kg", start: 400, draw: 28, reorder: 150 },
    { name: "Napier / silage", category: "Roughage", unit: "kg", start: 1500, draw: 120, reorder: 500, deliverOn: 9, deliverQty: 800 },
    { name: "Lucerne hay", category: "Roughage", unit: "bales", start: 60, draw: 4, reorder: 20 },
    { name: "Mineral lick", category: "Mineral / lick", unit: "kg", start: 18, draw: 1.2, reorder: 25 }, // low
  ];
  let feedCount = 0, logCount = 0;
  for (const f of feedSpec) {
    const item = await prisma.feedItem.create({
      data: { farmId: FARM_ID, name: f.name, category: f.category, unit: f.unit, qty: 0, reorder: f.reorder },
    });
    feedCount++;
    const logs: Prisma.FeedLogCreateManyInput[] = [];
    let opening = f.start;
    for (let d = 13; d >= 0; d--) {
      const received = f.deliverOn === d ? f.deliverQty! : 0;
      const am = Math.round(f.draw * 0.5 * (0.9 + Math.random() * 0.2) * 10) / 10;
      const pm = Math.round((f.draw - am) * (0.9 + Math.random() * 0.2) * 10) / 10;
      logs.push({ feedItemId: item.id, farmId: FARM_ID, date: ago(d), opening: Math.round(opening * 10) / 10, am, pm, received });
      opening = Math.max(0, opening + received - am - pm);
    }
    await prisma.feedLog.createMany({ data: logs });
    logCount += logs.length;
    await prisma.feedItem.update({ where: { id: item.id }, data: { qty: Math.round(opening * 10) / 10 } });
  }

  // Milk quality — SCC per cow (Jan → current month) + weekly composition samples
  const year = base.getUTCFullYear();
  const upToMonth = base.getUTCMonth() + 1; // 1-based
  const lactating = await prisma.animal.findMany({ where: { farmId: FARM_ID, group: { in: ["milking", "dry"] } } });
  const sccData: Prisma.SccRecordCreateManyInput[] = [];
  lactating.forEach((cow, idx) => {
    // Give a couple of cows a persistently higher cell count.
    const chronic = idx % 7 === 0;
    for (let m = 1; m <= upToMonth; m++) {
      const bump = chronic ? 260 : 0;
      const spike = Math.random() < 0.12 ? 220 : 0;
      const scc = Math.max(40, Math.round(90 + bump + spike + (Math.random() * 120 - 60)));
      sccData.push({ animalId: cow.id, farmId: FARM_ID, year, month: m, scc });
    }
  });
  await prisma.sccRecord.createMany({ data: sccData });

  const compData: Prisma.CompositionRecordCreateManyInput[] = [];
  const yearStart = new Date(Date.UTC(year, 0, 1));
  for (let dt = new Date(yearStart); dt <= base; dt.setUTCDate(dt.getUTCDate() + 7)) {
    const fat = Math.round((3.8 + Math.random() * 0.5) * 100) / 100;
    const protein = Math.round((3.2 + Math.random() * 0.35) * 100) / 100;
    const lactose = Math.round((4.6 + Math.random() * 0.25) * 100) / 100;
    const snf = Math.round((8.6 + Math.random() * 0.35) * 100) / 100;
    compData.push({ farmId: FARM_ID, date: new Date(dt), fat, protein, lactose, snf });
  }
  await prisma.compositionRecord.createMany({ data: compData });

  console.log(`Seeded Green Valley Dairy · ${HERD.length} animals · ${milkData.length} milk records · ${drugs.length} drugs · ${health.length} health records · ${feedCount} feeds · ${logCount} feed logs · ${sccData.length} SCC · ${compData.length} composition · 3 users (password: papraz123)`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
