import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { json, readJson, route } from "@/lib/http";
import { getPromo, setPromo } from "@/lib/repo/promo";

const schema = z.object({
  enabled: z.boolean(),
  title: z.string().trim().max(60),
  text: z.string().trim().max(120),
  button: z.string().trim().max(24),
});

export const GET = route(async () => {
  const { storeId } = await requireOwner();
  return json({ promo: getPromo(storeId) });
});

export const PUT = route(async (req) => {
  const { storeId } = await requireOwner();
  const promo = schema.parse(await readJson(req));
  if (promo.enabled && !promo.title) return json({ error: "Escreva o título da promoção para ativar." }, { status: 400 });
  return json({ promo: setPromo(storeId, promo) });
});
