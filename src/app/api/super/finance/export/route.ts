import { requireFullSuperadmin } from "@/lib/auth";
import { route } from "@/lib/http";
import { clientsCsv, financeOverview, paymentsCsv } from "@/lib/repo/finance";
import { todayYmd } from "@/lib/billing-state";

export const GET = route(async (req) => {
  await requireFullSuperadmin();
  const type = req.nextUrl.searchParams.get("tipo") === "pagamentos" ? "pagamentos" : "clientes";
  const o = financeOverview();
  const body = type === "pagamentos" ? paymentsCsv(o) : clientsCsv(o);
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${type}-${todayYmd()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
