"use server";

import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getAccount } from "@/lib/account";
import { createOrder, checkStatus, APP_URL } from "@/lib/payments";
import { PRICE_USD } from "@/lib/account-types";
import type { Account } from "@/lib/account-types";

async function ctx() {
  const session = await auth();
  if (!session?.user) throw new Error("Not signed in");
  return { farmId: session.user.farmId, userId: session.user.id, role: session.user.role };
}
async function ceo() {
  const c = await ctx();
  if (c.role !== "CEO") throw new Error("Only the account owner (CEO) can do that");
  return c;
}
const MAX_IMG = 2_200_000; // ~2MB base64 ceiling
function cleanImg(v?: string | null) {
  if (!v) return null;
  if (!v.startsWith("data:image/")) throw new Error("That doesn't look like an image");
  if (v.length > MAX_IMG) throw new Error("Image too large — please use one under ~1.5 MB");
  return v;
}
const account = async (farmId: string, userId: string) => (await getAccount(farmId, userId))!;

export async function updateProfile(input: { name?: string; phone?: string; jobTitle?: string; avatar?: string | null }): Promise<Account> {
  const { farmId, userId } = await ctx();
  await prisma.user.update({
    where: { id: userId },
    data: {
      name: input.name?.trim() || null,
      phone: input.phone?.trim() || null,
      jobTitle: input.jobTitle?.trim() || null,
      ...(input.avatar !== undefined ? { avatar: cleanImg(input.avatar) } : {}),
    },
  });
  return account(farmId, userId);
}

export async function updateCompany(input: {
  name: string; ownerName?: string; email?: string; phone?: string; address?: string; city?: string; country?: string; currency?: string; logo?: string | null;
}): Promise<Account> {
  const { farmId, userId } = await ceo();
  const name = input.name?.trim();
  if (!name) throw new Error("Company / farm name is required");
  await prisma.farm.update({
    where: { id: farmId },
    data: {
      name,
      ownerName: input.ownerName?.trim() || null,
      email: input.email?.trim() || null,
      phone: input.phone?.trim() || null,
      address: input.address?.trim() || null,
      city: input.city?.trim() || null,
      country: input.country?.trim() || null,
      currency: input.currency?.trim() || "USD",
      ...(input.logo !== undefined ? { logo: cleanImg(input.logo) } : {}),
    },
  });
  return account(farmId, userId);
}

export async function createTeamUser(input: { email: string; name?: string; role: "MANAGER" | "VIEWER"; password: string }): Promise<Account> {
  const { farmId, userId } = await ceo();
  const email = input.email.toLowerCase().trim();
  if (!email) throw new Error("Email is required");
  if (!input.password || input.password.length < 6) throw new Error("Password must be at least 6 characters");
  if (input.role !== "MANAGER" && input.role !== "VIEWER") throw new Error("Pick a valid role");
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new Error("A user with that email already exists");
  const passwordHash = await bcrypt.hash(input.password, 10);
  await prisma.user.create({ data: { email, name: input.name?.trim() || null, role: input.role, passwordHash, farmId } });
  return account(farmId, userId);
}

export async function removeTeamUser(id: string): Promise<Account> {
  const { farmId, userId } = await ceo();
  if (id === userId) throw new Error("You can't remove yourself");
  const u = await prisma.user.findFirst({ where: { id, farmId } });
  if (!u) throw new Error("User not found");
  if (u.role === "CEO") throw new Error("Transfer ownership before removing a CEO");
  await prisma.user.delete({ where: { id } });
  return account(farmId, userId);
}

export async function acceptTerms(): Promise<void> {
  const { userId } = await ctx();
  await prisma.user.update({ where: { id: userId }, data: { acceptedTermsAt: new Date() } });
}

export async function completeTour(): Promise<void> {
  const { userId } = await ctx();
  await prisma.user.update({ where: { id: userId }, data: { tourDoneAt: new Date() } });
}

// Start a ClicknPay order for the monthly subscription. Returns the PayMe URL to redirect to.
export async function startSubscription(phone?: string): Promise<{ paymeUrl: string | null; clientReference: string }> {
  const { farmId } = await ceo();
  const farm = await prisma.farm.findUnique({ where: { id: farmId } });
  if (!farm) throw new Error("Account not found");
  const clientReference = "PZ-" + randomUUID().replace(/-/g, "").slice(0, 18);
  const returnUrl = `${APP_URL}/billing/return?ref=${encodeURIComponent(clientReference)}`;
  const { paymeUrl } = await createOrder({
    clientReference,
    amount: PRICE_USD,
    description: "Papraz monthly subscription",
    email: farm.email,
    phone: phone || farm.phone,
    returnUrl,
  });
  await prisma.payment.create({ data: { farmId, clientReference, amount: PRICE_USD, currency: "USD", status: "PENDING", paymeUrl } });
  return { paymeUrl, clientReference };
}

// Verify an order after the customer returns, and activate the subscription on success.
export async function confirmPayment(clientReference: string): Promise<{ status: "SUCCESS" | "PENDING" | "FAILED" | "UNKNOWN" }> {
  const { farmId } = await ctx();
  const pay = await prisma.payment.findFirst({ where: { clientReference, farmId } });
  if (!pay) return { status: "UNKNOWN" };
  if (pay.status === "SUCCESS") return { status: "SUCCESS" };
  const { status } = await checkStatus(clientReference);
  if (status === "SUCCESS") {
    const renewsAt = new Date(Date.now() + 30 * 86400000);
    await prisma.$transaction([
      prisma.payment.update({ where: { id: pay.id }, data: { status: "SUCCESS", paidAt: new Date() } }),
      prisma.farm.update({ where: { id: farmId }, data: { subStatus: "active", renewsAt } }),
    ]);
  } else if (status === "FAILED") {
    await prisma.payment.update({ where: { id: pay.id }, data: { status: "FAILED" } });
  }
  return { status };
}
