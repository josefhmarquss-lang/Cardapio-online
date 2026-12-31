import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { json, rateLimit, readJson, route } from "@/lib/http";
import { CYCLES, PLAN_IDS, type Cycle, type PlanId } from "@/lib/plans";
import { startCheckout } from "@/lib/repo/billing";

const schema = z.object({
  plan: z.enum(PLAN_IDS as [PlanId, ...PlanId[]]).optional(),
  cycle: z.enum(CYCLES as [Cycle, ...Cycle[]]).optional(),
});

/** Gera o link de pagamento do Asaas; o CPF/CNPJ é informado lá, não no painel. */
export const POST = route(async (req) => {
  const { storeId } = await requireOwner({ allowLocked: true });
  rateLimit(`checkout:${storeId}`, 15, 60 * 60_000);
  const choice = schema.parse(await readJson(req).catch(() => ({})));
  return json({ url: await startCheckout(storeId, choice) });
});
