import { redirect } from "next/navigation";
import { auth } from "@/auth";
import ReturnClient from "./ReturnClient";

export const dynamic = "force-dynamic";

export default async function BillingReturn({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { ref } = await searchParams;
  if (!ref) redirect("/");
  return <ReturnClient clientReference={ref} />;
}
