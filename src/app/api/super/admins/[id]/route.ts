import { z } from "zod";
import { requireFullSuperadmin } from "@/lib/auth";
import { HttpError, json, readJson, route } from "@/lib/http";
import { listSuperadmins, removeSuperadmin, setSuperadminStoresOnly } from "@/lib/repo/platform";

function parseId(raw: string) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "ID inválido.");
  return id;
}

/** Muda o acesso: completo ou só lojas. */
export const PATCH = route(async (req, ctx: RouteContext<"/api/super/admins/[id]">) => {
  const me = await requireFullSuperadmin();
  const id = parseId((await ctx.params).id);
  const { stores_only } = z.object({ stores_only: z.boolean() }).parse(await readJson(req));
  setSuperadminStoresOnly(id, stores_only, me.id);
  return json({ admins: listSuperadmins() });
});

export const DELETE = route(async (_req, ctx: RouteContext<"/api/super/admins/[id]">) => {
  const me = await requireFullSuperadmin();
  const id = parseId((await ctx.params).id);
  removeSuperadmin(id, me.id);
  return json({ admins: listSuperadmins() });
});
