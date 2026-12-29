import { requireFullSuperadmin } from "@/lib/auth";
import { json, rateLimit, route } from "@/lib/http";
import { syncBilling } from "@/lib/repo/billing";
import { financeOverview } from "@/lib/repo/finance";
import { db } from "@/lib/db";

export const GET = route(async () => {
  await requireFullSuperadmin();
  return json(financeOverview());
});

/** Atualiza a situação de todas as assinaturas consultando o Asaas. */
export const POST = route(async () => {
  const user = await requireFullSuperadmin();
  rateLimit(`finance-sync:${user.id}`, 4, 10 * 60_000);
  const ids = (db().prepare("SELECT store_id FROM store_billing WHERE mode = 'asaas' AND asaas_subscription_id IS NOT NULL").all() as { store_id: number }[]).map((r) => r.store_id);
  let failed = 0;
  for (const id of ids) {
    try {
      await syncBilling(id);
    } catch (e) {
      failed++;
      console.error("[financeiro] falha ao sincronizar loja", id, e);
    }
  }
  return json({ synced: ids.length - failed, failed, ...financeOverview() });
});
