"use server";

import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signIn } from "@/auth";
import { AuthError } from "next-auth";
import { TRIAL_DAYS } from "@/lib/account-types";

export async function createAccount(_prev: string | undefined, formData: FormData): Promise<string | undefined> {
  const company = String(formData.get("company") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").toLowerCase().trim();
  const password = String(formData.get("password") || "");
  const terms = formData.get("terms");
  if (!company || !name || !email || !password) return "Please fill in every field";
  if (password.length < 6) return "Password must be at least 6 characters";
  if (!terms) return "Please accept the Terms & Conditions to continue";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return "An account with that email already exists — try signing in";

  const passwordHash = await bcrypt.hash(password, 10);
  const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 86400000);
  const farm = await prisma.farm.create({ data: { name: company, ownerName: name, email, subStatus: "trial", trialEndsAt } });
  await prisma.user.create({ data: { email, name, role: "CEO", passwordHash, farmId: farm.id, acceptedTermsAt: new Date() } });

  try {
    await signIn("credentials", { email, password, redirectTo: "/?welcome=1" });
  } catch (e) {
    if (e instanceof AuthError) return "Account created — please sign in";
    throw e; // let NEXT_REDIRECT propagate
  }
}
