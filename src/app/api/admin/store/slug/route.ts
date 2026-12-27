import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { json, rateLimit, readJson, route } from "@/lib/http";
import { changeStoreSlug, getStoreById } from "@/lib/repo/stores";

const schema = z.object({ slug: z.string().trim().min(1).max(60) });

/** O dono troca o link do cardápio. O link antigo continua funcionando e leva para o novo. */
export const POST = route(async (req) => {
  const { storeId } = await requireOwner();
  rateLimit(`slug:${storeId}`, 10, 60 * 60_000);
  const { slug } = schema.parse(await readJson(req));
  changeStoreSlug(storeId, slug);
  return json({ store: getStoreById(storeId) });
});
