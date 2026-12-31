import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { billingState } from "@/lib/billing-state";
import { isValidCpfCnpj } from "@/lib/cpf";
import { onlyDigits } from "@/lib/format";
import { json, rateLimit, readJson, route } from "@/lib/http";
import { activateSubscription } from "@/lib/repo/billing";

const schema = z.object({ cpf_cnpj: z.string().trim().refine(isValidCpfCnpj, "CPF ou CNPJ inválido") });

/** Loja cadastrada sem CPF/CNPJ: informa o documento e ativa a cobrança. */
export const POST = route(async (req) => {
  const { storeId } = await requireOwner({ allowLocked: true });
  rateLimit(`activate:${storeId}`, 8, 60 * 60_000);
  const { cpf_cnpj } = schema.parse(await readJson(req));
  const b = await activateSubscription(storeId, onlyDigits(cpf_cnpj));
  return json({ billing: b, state: billingState(b) });
});
