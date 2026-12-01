import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const p = new PrismaClient();
try {
  const u = await p.user.findUnique({ where: { email: "manager@papraz.farm" } });
  console.log("user:", u?.email, "role:", u?.role);
  console.log("password 'papraz123' ok:", await bcrypt.compare("papraz123", u.passwordHash));
  const n = await p.animal.count({ where: { farmId: u.farmId } });
  console.log("animals on farm:", n);
  const milking = await p.animal.count({ where: { farmId: u.farmId, group: "milking" } });
  console.log("milking cows:", milking);
} finally {
  await p.$disconnect();
}
