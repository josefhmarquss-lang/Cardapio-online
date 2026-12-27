import type { Metadata } from "next";
import { FinanceDashboard } from "@/components/admin/FinanceDashboard";
import { requireSuperadminPage } from "@/lib/auth";
import { financeOverview } from "@/lib/repo/finance";

export const metadata: Metadata = { title: "Plataforma — Financeiro", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function FinancePage() {
  const user = await requireSuperadminPage();
  return <FinanceDashboard email={user.email} initial={financeOverview()} />;
}
