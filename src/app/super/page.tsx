import type { Metadata } from "next";
import { SuperDashboard } from "@/components/admin/SuperDashboard";
import { asaasLive, asaasStatus } from "@/lib/asaas";
import { requireSuperadminPage } from "@/lib/auth";
import { analyticsOverview } from "@/lib/repo/analytics";
import { financeOverview } from "@/lib/repo/finance";
import { listOpenResetRequests } from "@/lib/repo/password-reset";
import { listStoresOverview, listSuperadmins } from "@/lib/repo/platform";

export const metadata: Metadata = { title: "Plataforma — Estabelecimentos", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SuperPage() {
  const user = await requireSuperadminPage();
  const t = financeOverview().totals;
  const week = analyticsOverview(7).totals;
  const summary = {
    paying: t.by_status.pagando,
    trial: t.by_status.teste,
    late: t.by_status.atrasado,
    mrr_cents: t.mrr_cents,
    month_cents: t.received_month_cents,
    visitors7: week.visitors,
    signups7: week.signups,
  };
  return <SuperDashboard summary={summary} email={user.email} myId={user.id} initial={listStoresOverview()} admins={listSuperadmins()} payments={{ status: asaasStatus(), homeButtons: asaasLive() }} resets={listOpenResetRequests()} />;
}
