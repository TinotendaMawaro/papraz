"use server";

import { signIn } from "@/auth";
import { AuthError } from "next-auth";

export async function login(_prev: string | undefined, formData: FormData): Promise<string | undefined> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/?welcome=1",
    });
  } catch (e) {
    if (e instanceof AuthError) return "Invalid email or password";
    throw e; // allow the NEXT_REDIRECT to propagate
  }
}
