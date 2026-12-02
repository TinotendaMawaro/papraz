// Post-schema migration (raw SQL, no client regen needed):
//  - keep the demo farm (Green Valley) on an active subscription so it never paywalls
//  - add a test CEO account for the owner
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const FARM_ID = "farm_greenvalley";

try {
  // Demo farm: active for a year, with some company details filled in.
  await prisma.$executeRawUnsafe(
    "UPDATE `Farm` SET `subStatus`='active', `renewsAt`=DATE_ADD(NOW(), INTERVAL 365 DAY), " +
    "`ownerName`=COALESCE(`ownerName`,'Green Valley Owner'), `country`=COALESCE(`country`,'Zimbabwe'), " +
    "`city`=COALESCE(`city`,'Harare'), `currency`=COALESCE(`currency`,'USD') WHERE `id`=?",
    FARM_ID
  );

  // Existing demo users: mark terms accepted so they aren't nagged (leave tour on for the demo).
  await prisma.$executeRawUnsafe(
    "UPDATE `User` SET `acceptedTermsAt`=COALESCE(`acceptedTermsAt`, NOW()) WHERE `farmId`=?",
    FARM_ID
  );

  // Owner test account as CEO. Supply via env so no credentials live in the repo:
  //   OWNER_EMAIL=you@example.com OWNER_PASSWORD=secret node scripts/migrate-saas.mjs
  const email = (process.env.OWNER_EMAIL || "").toLowerCase().trim();
  const pw = process.env.OWNER_PASSWORD || "";
  if (!email || !pw) {
    console.log("Skipped owner account (set OWNER_EMAIL and OWNER_PASSWORD to create one).");
    const c = await prisma.$queryRawUnsafe("SELECT `subStatus` s FROM `Farm` WHERE `id`=?", FARM_ID);
    console.log("Demo farm subStatus:", c[0]?.s);
    process.exit(0);
  }
  const hash = await bcrypt.hash(pw, 10);
  const existing = await prisma.$queryRawUnsafe("SELECT `id` FROM `User` WHERE `email`=?", email);
  if (existing.length) {
    await prisma.$executeRawUnsafe(
      "UPDATE `User` SET `passwordHash`=?, `role`='CEO', `farmId`=?, `acceptedTermsAt`=NOW() WHERE `email`=?",
      hash, FARM_ID, email
    );
  } else {
    await prisma.$executeRawUnsafe(
      "INSERT INTO `User` (`id`,`email`,`name`,`passwordHash`,`role`,`farmId`,`acceptedTermsAt`,`createdAt`) VALUES (?,?,?,?,?,?,NOW(),NOW())",
      randomUUID(), email, "Tino · Owner", hash, "CEO", FARM_ID
    );
  }

  const counts = await prisma.$queryRawUnsafe(
    "SELECT (SELECT COUNT(*) FROM `User` WHERE `farmId`=?) u, (SELECT `subStatus` FROM `Farm` WHERE `id`=?) s",
    FARM_ID, FARM_ID
  );
  console.log("Migration done. Users on demo farm:", Number(counts[0].u), "· subStatus:", counts[0].s);
} finally {
  await prisma.$disconnect();
}
