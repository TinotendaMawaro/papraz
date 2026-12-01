import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getFarmData } from "@/lib/data";
import Papraz from "@/components/Papraz";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [data, farm] = await Promise.all([
    getFarmData(session.user.farmId),
    prisma.farm.findUnique({ where: { id: session.user.farmId } }),
  ]);

  return (
    <Papraz
      user={{ name: session.user.name || "", email: session.user.email || "", role: session.user.role }}
      farmName={farm?.name || "Your Farm"}
      initial={data}
    />
  );
}
