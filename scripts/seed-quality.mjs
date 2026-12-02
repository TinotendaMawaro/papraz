// One-off seeder for Milk Quality (SCC + composition) using raw SQL,
// so it works without regenerating the Prisma client (new models not yet in the
// local client due to a DLL lock). Safe: inserts only, scoped to the demo farm.
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";

const prisma = new PrismaClient();
const FARM_ID = "farm_greenvalley";
const now = new Date();
const year = now.getFullYear();
const upToMonth = now.getMonth() + 1; // 1-based
const pad = (n) => String(n).padStart(2, "0");

try {
  const cows = await prisma.$queryRawUnsafe(
    "SELECT id FROM `Animal` WHERE `farmId` = ? AND `group` IN ('milking','dry') ORDER BY `tag` ASC",
    FARM_ID
  );

  await prisma.$executeRawUnsafe("DELETE FROM `SccRecord` WHERE `farmId` = ?", FARM_ID);
  await prisma.$executeRawUnsafe("DELETE FROM `CompositionRecord` WHERE `farmId` = ?", FARM_ID);

  // SCC per cow, Jan -> current month
  const sccVals = [];
  cows.forEach((cow, idx) => {
    const chronic = idx % 7 === 0;
    for (let m = 1; m <= upToMonth; m++) {
      const bump = chronic ? 260 : 0;
      const spike = Math.random() < 0.12 ? 220 : 0;
      const scc = Math.max(40, Math.round(90 + bump + spike + (Math.random() * 120 - 60)));
      sccVals.push([randomUUID(), FARM_ID, cow.id, year, m, scc]);
    }
  });
  for (let i = 0; i < sccVals.length; i += 50) {
    const chunk = sccVals.slice(i, i + 50);
    const placeholders = chunk.map(() => "(?,?,?,?,?,?)").join(",");
    await prisma.$executeRawUnsafe(
      "INSERT INTO `SccRecord` (`id`,`farmId`,`animalId`,`year`,`month`,`scc`) VALUES " + placeholders,
      ...chunk.flat()
    );
  }

  // Weekly composition samples across the year to date
  const compVals = [];
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const base = new Date(Date.UTC(year, now.getMonth(), now.getDate()));
  for (let dt = new Date(yearStart); dt <= base; dt.setUTCDate(dt.getUTCDate() + 7)) {
    const d = `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
    const fat = Math.round((3.8 + Math.random() * 0.5) * 100) / 100;
    const protein = Math.round((3.2 + Math.random() * 0.35) * 100) / 100;
    const lactose = Math.round((4.6 + Math.random() * 0.25) * 100) / 100;
    const snf = Math.round((8.6 + Math.random() * 0.35) * 100) / 100;
    compVals.push([randomUUID(), FARM_ID, d, fat, protein, lactose, snf]);
  }
  for (let i = 0; i < compVals.length; i += 50) {
    const chunk = compVals.slice(i, i + 50);
    const placeholders = chunk.map(() => "(?,?,?,?,?,?,?,NOW())").join(",");
    await prisma.$executeRawUnsafe(
      "INSERT INTO `CompositionRecord` (`id`,`farmId`,`date`,`fat`,`protein`,`lactose`,`snf`,`createdAt`) VALUES " + placeholders,
      ...chunk.flat()
    );
  }

  console.log(`Seeded quality · ${cows.length} cows · ${sccVals.length} SCC rows · ${compVals.length} composition samples`);
} finally {
  await prisma.$disconnect();
}
