import { enterStoreAsSuperadmin } from "@/lib/auth";
import { HttpError, json, route } from "@/lib/http";

/** Superadmin abre o painel da loja (montar o cardápio, dar suporte). */
export const POST = route(async (_req, ctx: RouteContext<"/api/super/stores/[id]/enter">) => {
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "ID inválido.");
  await enterStoreAsSuperadmin(id);
  return json({ ok: true, redirect: "/admin" });
});
