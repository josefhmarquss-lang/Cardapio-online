import { clientIp, HttpError, json, rateLimit, readJson, route } from "@/lib/http";
import { storeIsOperational } from "@/lib/repo/billing";
import { createOrder } from "@/lib/repo/orders";
import { getStoreBySlug, slugAliasTarget } from "@/lib/repo/stores";
import { orderSchema } from "@/lib/validation";
import { money } from "@/lib/format";
import { notifyStore } from "@/lib/push";

export const POST = route(async (req, ctx: RouteContext<"/api/public/stores/[slug]/orders">) => {
  const slug = (await ctx.params).slug;
  // aceita o endereço antigo (página aberta antes de a loja trocar de link)
  const store = getStoreBySlug(slug) ?? getStoreBySlug(slugAliasTarget(slug) ?? "");
  if (!store || !store.is_active) throw new HttpError(404, "Estabelecimento não encontrado.");
  if (!(await storeIsOperational(store.id))) throw new HttpError(409, "Este cardápio está temporariamente indisponível.");
  rateLimit(`order:${clientIp(req)}`, 12, 10 * 60_000);
  const input = orderSchema.parse(await readJson(req));
  const order = createOrder(store, input);
  // avisa o celular do lojista (sem esperar: não atrasa o pedido do cliente)
  void notifyStore(store.id, {
    title: `🔔 Novo pedido #${order.number}`,
    body: `${order.customer_name} · ${money(order.total_cents)} · ${order.table_label ? `Mesa ${order.table_label}` : order.fulfillment === "delivery" ? "Entrega" : "Retirada"}`,
    url: "/admin",
    tag: `pedido-${order.id}`,
  });
  return json(
    {
      order: {
        number: order.number,
        token: order.public_token,
        status: order.status,
        total_cents: order.total_cents,
      },
      full: order,
    },
    { status: 201 },
  );
});
