import type { Metadata } from "next";
import { FinanceDashboard } from "@/components/admin/FinanceDashboard";
import { requireFullSuperadminPage } from "@/lib/auth";
import { financeOverview } from "@/lib/repo/finance";

export const metadata: Metadata = { title: "Plataforma — Financeiro", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function FinancePage() {
  const user = await requireFullSuperadminPage();
  return <FinanceDashboard email={user.email} initial={financeOverview()} />;
}
