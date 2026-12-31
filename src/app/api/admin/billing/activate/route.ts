import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { billingState } from "@/lib/billing-state";
import { isValidCpfCnpj } from "@/lib/cpf";
import { onlyDigits } from "@/lib/format";
import { json, rateLimit, readJson, route } from "@/lib/http";
import { CYCLES, PLAN_IDS, type Cycle, type PlanId } from "@/lib/plans";
import { activateSubscription, getBilling, subscribeFromManual } from "@/lib/repo/billing";

const schema = z.object({
  cpf_cnpj: z.string().trim().refine(isValidCpfCnpj, "CPF ou CNPJ inválido"),
  plan: z.enum(PLAN_IDS as [PlanId, ...PlanId[]]).optional(),
  cycle: z.enum(CYCLES as [Cycle, ...Cycle[]]).optional(),
});

/** O dono informa o CPF/CNPJ e ativa a cobrança (loja sem assinatura ou em cobrança manual). */
export const POST = route(async (req) => {
  const { storeId } = await requireOwner({ allowLocked: true });
  rateLimit(`activate:${storeId}`, 8, 60 * 60_000);
  const { cpf_cnpj, plan, cycle } = schema.parse(await readJson(req));
  const doc = onlyDigits(cpf_cnpj);
  const b = getBilling(storeId).mode === "manual" ? await subscribeFromManual(storeId, doc, plan ?? "essencial", cycle ?? "monthly") : await activateSubscription(storeId, doc);
  return json({ billing: b, state: billingState(b) });
});
