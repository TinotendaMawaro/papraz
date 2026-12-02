import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();
const DAY = 86400000;
try {
  const animals = await p.animal.findMany({ select: { tag: true, group: true, dob: true, sex: true } });
  const counts = {};
  animals.forEach((a) => (counts[a.group] = (counts[a.group] || 0) + 1));
  console.log("group counts:", counts);

  const AGE = [["calf_pen", "weaners", 90], ["weaners", "pre_bulling", 180], ["pre_bulling", "bulling", 365]];
  const now = new Date();
  const t = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const due = [];
  for (const a of animals) {
    if (!a.dob) continue;
    const rule = AGE.find((r) => r[0] === a.group);
    if (!rule) continue;
    if (rule[1] === "bulling" && a.sex !== "F") continue;
    const dueDate = Date.UTC(a.dob.getUTCFullYear(), a.dob.getUTCMonth(), a.dob.getUTCDate()) + rule[2] * DAY;
    const days = Math.round((dueDate - t) / DAY);
    if (days <= 3) due.push(`${a.tag}: ${a.group} -> ${rule[1]} (due ${days}d)`);
  }
  console.log("due to move:", due);
} finally {
  await p.$disconnect();
}
