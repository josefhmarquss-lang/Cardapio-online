import { requireOwner } from "@/lib/auth";
import { HttpError, json, rateLimit, route } from "@/lib/http";
import { extractMenuFromImages, extractMenuFromText } from "@/lib/menu-import";
import { sniffImage } from "@/lib/repo/images";

const MAX_FILES = 10;
const MAX_TEXT = 20_000;
const MAX_BYTES = 5 * 1024 * 1024;

/** Lê as fotos (ou o texto colado) do cardápio e devolve um rascunho (nada é salvo aqui). */
export const POST = route(async (req) => {
  const { storeId } = await requireOwner();
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_FILES * MAX_BYTES + 256 * 1024) throw new HttpError(413, "Fotos grandes demais.");
  rateLimit(`menu-import:h:${storeId}`, 8, 60 * 60_000);
  rateLimit(`menu-import:d:${storeId}`, 20, 24 * 60 * 60_000);

  if ((req.headers.get("content-type") || "").includes("application/json")) {
    const body = (await req.json().catch(() => null)) as { text?: unknown } | null;
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (text.length < 10) throw new HttpError(400, "Cole o texto do cardápio.");
    if (text.length > MAX_TEXT) throw new HttpError(413, "Texto grande demais. Cole uma parte por vez.");
    return json(checked(await extractMenuFromText(text)));
  }

  const form = await req.formData().catch(() => null);
  const files = (form?.getAll("files") ?? []).filter((f): f is File => typeof f !== "string");
  if (!files.length) throw new HttpError(400, "Envie pelo menos uma foto do cardápio.");
  if (files.length > MAX_FILES) throw new HttpError(400, `Envie no máximo ${MAX_FILES} fotos por vez.`);
  const images = [];
  for (const f of files) {
    const data = Buffer.from(await f.arrayBuffer());
    if (data.length > MAX_BYTES) throw new HttpError(413, "Cada foto pode ter no máximo 5 MB.");
    const mime = sniffImage(data);
    if (!mime) throw new HttpError(415, "Envie fotos em JPG, PNG ou WEBP.");
    images.push({ mime, data });
  }
  return json(checked(await extractMenuFromImages(images)));
});

function checked<T extends { categories: { products: unknown[] }[] }>(menu: T): T {
  const total = menu.categories.reduce((s, c) => s + c.products.length, 0);
  if (!total) throw new HttpError(422, "Não encontramos produtos. Confira se as fotos estão nítidas ou se o texto tem nomes e preços.");
  return menu;
}
