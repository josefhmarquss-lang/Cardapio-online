import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { HttpError, json, rateLimit, route } from "@/lib/http";
import { MAX_IMAGE_BYTES, saveImage } from "@/lib/repo/images";

/** Envio de fotos em lote: uma foto por chamada, já ligada ao produto escolhido. */
export const POST = route(async (req) => {
  const { storeId } = await requireOwner();
  rateLimit(`bulk-photo:${storeId}`, 600, 60 * 60_000);
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_IMAGE_BYTES + 64 * 1024) throw new HttpError(413, "Imagem muito grande (máx. 4 MB).");
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const productId = Number(form?.get("product_id"));
  if (!file || typeof file === "string") throw new HttpError(400, "Nenhum arquivo enviado.");
  if (!Number.isInteger(productId) || productId <= 0) throw new HttpError(400, "Produto inválido.");
  const exists = db().prepare("SELECT 1 FROM products WHERE id = ? AND store_id = ?").get(productId, storeId);
  if (!exists) throw new HttpError(404, "Produto não encontrado.");
  const url = saveImage(storeId, Buffer.from(await file.arrayBuffer()));
  db().prepare("UPDATE products SET image_url = ? WHERE id = ? AND store_id = ?").run(url, productId, storeId);
  return json({ id: productId, image_url: url }, { status: 201 });
});
