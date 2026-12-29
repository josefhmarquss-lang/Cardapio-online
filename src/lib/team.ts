import "server-only";
import { isStoresOnlyAdmin } from "./auth";
import { listStoresOverview } from "./repo/platform";

/** Lista de lojas do painel da plataforma; para quem tem acesso só às lojas, sem os dados de cobrança. */
export function storesFor(userId: number) {
  const rows = listStoresOverview();
  if (!isStoresOnlyAdmin(userId)) return rows;
  return rows.map((r) => ({ ...r, billing_mode: "manual" as const, trial_ends_at: null, paid_until: null, canceled_at: null }));
}
