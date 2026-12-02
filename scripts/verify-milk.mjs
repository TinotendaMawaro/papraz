import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();
try {
  const count = await p.milkRecord.count();
  const all = await p.milkRecord.findMany();
  const byDay = {};
  for (const r of all) {
    const k = r.date.toISOString().slice(0, 10);
    byDay[k] = (byDay[k] || 0) + r.am + r.pm;
  }
  const days = Object.keys(byDay).sort().slice(-4);
  console.log("milk records:", count);
  console.log("recent day totals:", days.map((d) => `${d} = ${Math.round(byDay[d])} L`));
} finally {
  await p.$disconnect();
}
