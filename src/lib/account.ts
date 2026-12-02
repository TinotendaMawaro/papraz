import "server-only";
import { prisma } from "@/lib/prisma";
import type { Account, Subscription, Role } from "@/lib/account-types";

const DAY = 86400000;

// Compute subscription state from the stored farm fields.
export function subscriptionOf(farm: {
  subStatus: string; trialEndsAt: Date | null; renewsAt: Date | null;
}): Subscription {
  const now = Date.now();
  let active = false;
  let daysLeft: number | null = null;
  if (farm.subStatus === "trial" && farm.trialEndsAt) {
    active = farm.trialEndsAt.getTime() > now;
    daysLeft = Math.ceil((farm.trialEndsAt.getTime() - now) / DAY);
  } else if (farm.subStatus === "active" && farm.renewsAt) {
    active = farm.renewsAt.getTime() > now;
    daysLeft = Math.ceil((farm.renewsAt.getTime() - now) / DAY);
  }
  const status = (farm.subStatus === "trial" && !active) || (farm.subStatus === "active" && !active)
    ? "expired"
    : (farm.subStatus as Subscription["status"]);
  return {
    status,
    trialEndsAt: farm.trialEndsAt ? farm.trialEndsAt.toISOString() : null,
    renewsAt: farm.renewsAt ? farm.renewsAt.toISOString() : null,
    active,
    daysLeft,
  };
}

export async function getAccount(farmId: string, userId: string): Promise<Account | null> {
  const [user, farm, team] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.farm.findUnique({ where: { id: farmId } }),
    prisma.user.findMany({ where: { farmId }, orderBy: { createdAt: "asc" } }),
  ]);
  if (!user || !farm) return null;
  return {
    user: {
      id: user.id, email: user.email, name: user.name, role: user.role as Role,
      phone: user.phone, jobTitle: user.jobTitle, avatar: user.avatar,
      acceptedTerms: !!user.acceptedTermsAt, tourDone: !!user.tourDoneAt,
    },
    company: {
      id: farm.id, name: farm.name, ownerName: farm.ownerName, email: farm.email, phone: farm.phone,
      address: farm.address, city: farm.city, country: farm.country, currency: farm.currency, logo: farm.logo,
    },
    subscription: subscriptionOf(farm),
    team: team.map((t) => ({ id: t.id, email: t.email, name: t.name, role: t.role as Role })),
  };
}

export async function isSubscriptionActive(farmId: string): Promise<boolean> {
  const farm = await prisma.farm.findUnique({ where: { id: farmId }, select: { subStatus: true, trialEndsAt: true, renewsAt: true } });
  if (!farm) return false;
  return subscriptionOf(farm).active;
}
