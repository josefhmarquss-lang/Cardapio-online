import { z } from "zod";
import { requireFullSuperadmin } from "@/lib/auth";
import { json, readJson, route } from "@/lib/http";
import { countSuperPush, deleteSuperPush, notifySuper, pushPublicKey, saveSuperPush } from "@/lib/push";

const subSchema = z.object({
  endpoint: z.string().url().max(1000).startsWith("https://"),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
});

export const GET = route(async () => {
  await requireFullSuperadmin();
  return json({ publicKey: pushPublicKey(), devices: countSuperPush() });
});

export const POST = route(async (req) => {
  const user = await requireFullSuperadmin();
  const body = z.object({ subscription: subSchema, test: z.boolean().optional() }).parse(await readJson(req));
  const ua = req.headers.get("user-agent") || "";
  const device = /iphone|ipad/i.test(ua) ? "iPhone" : /android/i.test(ua) ? "Android" : "Computador";
  saveSuperPush(user.id, body.subscription, device);
  if (body.test)
    await notifySuper({ title: "Avisos da plataforma ligados ✅", body: "Você vai ser avisado a cada conta nova e a cada pagamento.", url: "/super", tag: "super-teste" });
  return json({ ok: true, devices: countSuperPush() });
});

export const DELETE = route(async (req) => {
  await requireFullSuperadmin();
  const { endpoint } = z.object({ endpoint: z.string().max(1000) }).parse(await readJson(req));
  deleteSuperPush(endpoint);
  return json({ ok: true, devices: countSuperPush() });
});
