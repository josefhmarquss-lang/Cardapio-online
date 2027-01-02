import { z } from "zod";
import { clientIp, HttpError, json, rateLimit, readJson, route } from "@/lib/http";
import { getStoreBySlug } from "@/lib/repo/stores";
import { loginWaiter } from "@/lib/waiter-auth";

export const POST = route(async (req) => {
  const body = z
    .object({ slug: z.string().max(60), waiter_id: z.number().int().positive(), pin: z.string().regex(/^\d{4,6}$/, "PIN inválido.") })
    .parse(await readJson(req));
  rateLimit(`garcom:${clientIp(req)}`, 10, 10 * 60_000);
  const store = getStoreBySlug(body.slug);
  if (!store || !store.is_active) throw new HttpError(404, "Loja não encontrada.");
  if (!(await loginWaiter(store.id, body.waiter_id, body.pin))) throw new HttpError(401, "PIN incorreto.");
  return json({ ok: true });
});
