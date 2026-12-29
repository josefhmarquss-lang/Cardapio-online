import type { Metadata } from "next";
import { AnalyticsDashboard } from "@/components/admin/AnalyticsDashboard";
import { requireFullSuperadminPage } from "@/lib/auth";
import { analyticsOverview } from "@/lib/repo/analytics";

export const metadata: Metadata = { title: "Plataforma — Acessos", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AccessPage(props: PageProps<"/super/acessos">) {
  const user = await requireFullSuperadminPage();
  const sp = await props.searchParams;
  const days = [7, 30, 90].includes(Number(sp.dias)) ? Number(sp.dias) : sp.dias === "1" ? 1 : 7;
  return <AnalyticsDashboard email={user.email} data={analyticsOverview(days)} />;
}
