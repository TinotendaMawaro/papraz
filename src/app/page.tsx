import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getFarmData } from "@/lib/data";
import { getAccount } from "@/lib/account";
import Papraz from "@/components/Papraz";
import Landing from "@/components/Landing";
import Paywall from "@/components/Paywall";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const session = await auth();
  if (!session?.user) return <Landing />;

  const account = await getAccount(session.user.farmId, session.user.id);
  if (!account) redirect("/login");

  if (!account.subscription.active) return <Paywall account={account} />;

  const data = await getFarmData(session.user.farmId);
  const { welcome } = await searchParams;

  return (
    <Papraz
      user={{ name: account.user.name || "", email: account.user.email, role: account.user.role }}
      farmName={account.company.name}
      initial={data}
      avatar={account.user.avatar}
      welcome={welcome === "1"}
      showTour={!account.user.tourDone}
      subDaysLeft={account.subscription.daysLeft}
      subStatus={account.subscription.status}
    />
  );
}
