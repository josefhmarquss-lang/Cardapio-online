import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { json, readJson, route } from "@/lib/http";
import { countPushDevices, deletePushSubscription, notifyStore, pushPublicKey, savePushSubscription } from "@/lib/push";

const subSchema = z.object({
  endpoint: z.string().url().max(1000).startsWith("https://"),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
});

/** Chave pública para o navegador assinar as notificações. */
export const GET = route(async () => {
  const { storeId } = await requireOwner({ allowLocked: true });
  return json({ publicKey: pushPublicKey(), devices: countPushDevices(storeId) });
});

/** Liga as notificações neste aparelho (e manda uma de teste). */
export const POST = route(async (req) => {
  const { user, storeId } = await requireOwner({ allowLocked: true });
  const body = z.object({ subscription: subSchema, test: z.boolean().optional() }).parse(await readJson(req));
  const ua = req.headers.get("user-agent") || "";
  const device = /iphone|ipad/i.test(ua) ? "iPhone" : /android/i.test(ua) ? "Android" : "Computador";
  savePushSubscription(storeId, user.id, body.subscription, device);
  if (body.test) await notifyStore(storeId, { title: "Notificações ativadas ✅", body: "Você vai ser avisado aqui a cada pedido novo.", url: "/admin", tag: "teste" });
  return json({ ok: true, devices: countPushDevices(storeId) });
});

/** Desliga as notificações neste aparelho. */
export const DELETE = route(async (req) => {
  const { storeId } = await requireOwner({ allowLocked: true });
  const { endpoint } = z.object({ endpoint: z.string().max(1000) }).parse(await readJson(req));
  deletePushSubscription(storeId, endpoint);
  return json({ ok: true, devices: countPushDevices(storeId) });
});
