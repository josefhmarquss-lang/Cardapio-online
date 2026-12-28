import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { json, route } from "@/lib/http";
import { listCategories, listProducts } from "@/lib/repo/catalog";
import { stockPhotoFor } from "@/lib/stock-photos";

/** Coloca fotos ilustrativas (banco grátis) nos produtos que ainda estão sem foto. */
export const POST = route(async () => {
  const { storeId } = await requireOwner();
  const cats = new Map(listCategories(storeId).map((c) => [c.id, c.name]));
  const upd = db().prepare("UPDATE products SET image_url = ? WHERE id = ? AND store_id = ? AND (image_url IS NULL OR image_url = '')");
  let filled = 0;
  let missing = 0;
  db().transaction(() => {
    for (const p of listProducts(storeId)) {
      if (p.image_url) continue;
      const img = stockPhotoFor(p.name, p.description, cats.get(p.category_id) ?? "");
      if (img) filled += upd.run(img, p.id, storeId).changes;
      else missing++;
    }
  })();
  return json({ filled, missing });
});
