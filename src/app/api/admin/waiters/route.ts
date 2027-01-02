import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { json, readJson, route } from "@/lib/http";
import { addWaiter, listWaiters, removeWaiter } from "@/lib/waiter-auth";

/** Garçons da loja (cada um entra no app do garçom com o próprio PIN). */
export const GET = route(async () => {
  const { storeId } = await requireOwner();
  return json({ waiters: listWaiters(storeId) });
});

export const POST = route(async (req) => {
  const { storeId } = await requireOwner();
  const body = z
    .object({
      name: z.string().trim().min(2, "Informe o nome do garçom.").max(40),
      pin: z.string().regex(/^\d{4,6}$/, "O PIN precisa ter de 4 a 6 números."),
    })
    .parse(await readJson(req));
  return json({ waiter: await addWaiter(storeId, body.name, body.pin) }, { status: 201 });
});

export const DELETE = route(async (req) => {
  const { storeId } = await requireOwner();
  const { id } = z.object({ id: z.number().int().positive() }).parse(await readJson(req));
  removeWaiter(storeId, id);
  return json({ ok: true });
});
