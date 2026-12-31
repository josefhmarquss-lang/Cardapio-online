import { z } from "zod";
import { requireFullSuperadmin, requireSuperadmin, isStoresOnlyAdmin } from "@/lib/auth";
import { HttpError, json, readJson, route } from "@/lib/http";
import { changePlan, deleteStorePermanently, setAutomaticBilling, setAutomaticBillingFromTrial, setManualBilling } from "@/lib/repo/billing";
import { resolveResetRequests } from "@/lib/repo/password-reset";
import { resetOwnerPassword, setOwnerAccess, setStoreActive } from "@/lib/repo/platform";
import { passwordSchema } from "@/lib/validation";

const schema = z.object({
  is_active: z.boolean().optional(),
  new_password: passwordSchema.optional(),
  plan: z.enum(["essencial", "profissional"]).optional(),
  billing_mode: z.enum(["manual", "automatic"]).optional(),
  /** Com billing_mode "automatic": data do primeiro pagamento (AAAA-MM-DD); o vencimento segue esse dia. */
  first_payment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  /** Ou, se ainda não pagou: data da primeira cobrança; até lá a loja fica em teste grátis. */
  first_due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  /** Fecha os pedidos de nova senha sem trocar a senha. */
  resolve_reset: z.literal(true).optional(),
  owner: z
    .object({ name: z.string().trim().max(80).default(""), email: z.string().trim().email("e-mail inválido").max(160), password: passwordSchema })
    .optional(),
});

export const PATCH = route(async (req, ctx: RouteContext<"/api/super/stores/[id]">) => {
  const user = await requireSuperadmin();
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "ID inválido.");
  const body = schema.parse(await readJson(req));
  // acesso só às lojas: pode definir o acesso do dono e redefinir senha, mas não mexe em plano, cobrança nem ativação
  if (isStoresOnlyAdmin(user.id) && (body.is_active !== undefined || body.plan || body.billing_mode)) throw new HttpError(403, "Acesso negado.");
  if (body.is_active !== undefined) setStoreActive(id, body.is_active);
  if (body.new_password) resetOwnerPassword(id, body.new_password);
  if (body.owner) setOwnerAccess(id, body.owner);
  if (body.new_password || body.owner || body.resolve_reset) resolveResetRequests(id);
  if (body.plan) await changePlan(id, body.plan);
  if (body.billing_mode === "manual") await setManualBilling(id);
  if (body.billing_mode === "automatic") {
    if (body.first_due_date) return json({ ok: true, billing: setAutomaticBillingFromTrial(id, body.first_due_date) });
    if (!body.first_payment_date) throw new HttpError(400, "Informe a data do primeiro pagamento.");
    return json({ ok: true, billing: setAutomaticBilling(id, body.first_payment_date) });
  }
  return json({ ok: true });
});

/** Exclusão definitiva (só para lojas desativadas). */
export const DELETE = route(async (_req, ctx: RouteContext<"/api/super/stores/[id]">) => {
  await requireFullSuperadmin();
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "ID inválido.");
  await deleteStorePermanently(id);
  return json({ ok: true });
});
