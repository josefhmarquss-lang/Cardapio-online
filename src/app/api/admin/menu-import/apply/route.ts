import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { HttpError, json, readJson, route } from "@/lib/http";
import { PLANS } from "@/lib/plans";
import { planOf } from "@/lib/repo/billing";
import { createCategory, createProduct, listCategories, listProducts } from "@/lib/repo/catalog";
import { stockPhotoFor } from "@/lib/stock-photos";

const cents = z.number().int().min(0).max(100_000_00);
const text = (max: number) => z.string().trim().max(max);

const schema = z.object({
  categories: z
    .array(
      z.object({
        name: text(60).min(1),
        products: z
          .array(
            z.object({
              name: text(80).min(1),
              description: text(500).default(""),
              price_cents: cents,
              sizes: z.array(z.object({ name: text(60).min(1), price_cents: cents })).max(12).default([]),
              extras: z
                .array(
                  z.object({
                    name: text(60).min(1),
                    max: z.number().int().min(0).max(50).default(0),
                    free: z.number().int().min(0).max(50).default(0),
                    items: z.array(z.object({ name: text(60).min(1), price_cents: cents })).min(1).max(60),
                  }),
                )
                .max(6)
                .default([]),
            }),
          )
          .max(300),
      }),
    )
    .min(1)
    .max(60),
});

type Extra = { name: string; max: number; free: number; items: { name: string; price_cents: number }[] };

/**
 * Adicionais lidos do cardápio viram grupos opcionais. Quando alguns vêm inclusos
 * ("3 toppings da sua escolha"), fazem dois grupos: os inclusos, sem custo, e os extras, cobrados.
 */
function extrasToGroups(extras: Extra[]) {
  return extras.slice(0, 4).flatMap((g, gi) => {
    const list = g.items.slice(0, 40);
    const items = (free: boolean, pre: string) => list.map((it, i) => ({ id: `${pre}${i + 1}`, name: it.name, price_cents: free ? 0 : it.price_cents }));
    const maxAll = Math.min(20, g.max > 0 ? g.max : list.length);
    if (g.free > 0)
      return [
        { id: `inc${gi + 1}`, name: `${g.name} inclusos`, min: 0, max: Math.min(g.free, list.length, 20), items: items(true, `i${gi + 1}_`) },
        { id: `ext${gi + 1}`, name: `${g.name} extras`, min: 0, max: maxAll, items: items(false, `e${gi + 1}_`) },
      ];
    return [{ id: `adc${gi + 1}`, name: g.name, min: 0, max: maxAll, items: items(false, `a${gi + 1}_`) }];
  });
}

/** Grava o rascunho revisado pelo dono: categorias (reaproveita as de mesmo nome) e produtos. */
export const POST = route(async (req) => {
  const { storeId } = await requireOwner();
  const { categories } = schema.parse(await readJson(req));
  const plan = PLANS[planOf(storeId)];
  let room = plan.max_products === null ? Infinity : plan.max_products - listProducts(storeId).length;
  if (room <= 0)
    throw new HttpError(403, `Seu plano ${plan.name} permite até ${plan.max_products} produtos. ${plan.id === "essencial" ? "Mude para o Profissional em Assinatura para cadastrar mais." : "Fale com o suporte se precisar de mais."}`);

  let created = 0;
  let skipped = 0;
  db().transaction(() => {
    const existing = new Map(listCategories(storeId).map((c) => [c.name.trim().toLowerCase(), c.id]));
    for (const cat of categories) {
      if (!cat.products.length) continue;
      let categoryId = existing.get(cat.name.toLowerCase());
      for (const p of cat.products) {
        if (room <= 0) {
          skipped++;
          continue;
        }
        if (!categoryId) {
          categoryId = createCategory(storeId, { name: cat.name, description: "", is_active: true }).id;
          existing.set(cat.name.toLowerCase(), categoryId);
        }
        const sizes = p.sizes.filter((s) => s.price_cents > 0);
        const base = sizes.length ? Math.min(...sizes.map((s) => s.price_cents)) : p.price_cents;
        createProduct(storeId, {
          category_id: categoryId,
          name: p.name,
          description: p.description,
          price_cents: base,
          // foto ilustrativa do banco grátis (o dono troca depois pela real)
          image_url: stockPhotoFor(p.name, p.description, cat.name),
          is_available: true,
          is_featured: false,
          tag: "",
          option_groups: [
            ...(sizes.length > 1
              ? [
                  {
                    id: "tamanho",
                    // "1 unidade / 5 unidades / 10 unidades" vira "Quantidade"
                    name: sizes.every((s) => /^\s*\d+\s*(un|unid|unidade|unidades|pe[cç]as?|p[cç]s?|x)\b\.?/i.test(s.name)) ? "Quantidade" : "Tamanho",
                    min: 1,
                    max: 1,
                    items: sizes.map((s, i) => ({ id: `t${i + 1}`, name: s.name, price_cents: s.price_cents - base })),
                  },
                ]
              : []),
            ...extrasToGroups(p.extras),
          ],
        });
        created++;
        room--;
      }
    }
  })();
  return json({ created, skipped, limit: plan.max_products });
});
