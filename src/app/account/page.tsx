import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getAccount } from "@/lib/account";
import AccountClient from "./AccountClient";

export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const account = await getAccount(session.user.farmId, session.user.id);
  if (!account) redirect("/login");
  const { tab } = await searchParams;
  return <AccountClient account={account} initialTab={tab || "profile"} />;
}
