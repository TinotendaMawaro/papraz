import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();
try {
  // Clear animals (cascades pd + events) and census so the Grp enum can change cleanly.
  await p.event.deleteMany({});
  await p.pdRecord.deleteMany({});
  const a = await p.animal.deleteMany({});
  const c = await p.census.deleteMany({});
  console.log(`cleared ${a.count} animals, ${c.count} census rows (users & farm kept)`);
} finally {
  await p.$disconnect();
}
