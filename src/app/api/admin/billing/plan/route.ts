import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { billingState } from "@/lib/billing-state";
import { HttpError, json, rateLimit, readJson, route } from "@/lib/http";
import { CYCLES, PLAN_IDS, type Cycle, type PlanId } from "@/lib/plans";
import { changePlan, getBilling } from "@/lib/repo/billing";

export const POST = route(async (req) => {
  const { storeId } = await requireOwner({ allowLocked: true });
  rateLimit(`plan:${storeId}`, 10, 60 * 60_000);
  // Cobrança manual (combinada com o suporte): o dono não muda de plano sozinho,
  // senão passaria ao plano mais caro sem pagar a diferença.
  if (getBilling(storeId).mode !== "asaas") throw new HttpError(403, "Para mudar de plano, fale com o suporte.");
  const { plan, cycle } = z
    .object({ plan: z.enum(PLAN_IDS as [PlanId, ...PlanId[]]), cycle: z.enum(CYCLES as [Cycle, ...Cycle[]]).optional() })
    .parse(await readJson(req));
  const b = await changePlan(storeId, plan, cycle);
  return json({ billing: b, state: billingState(b) });
});
