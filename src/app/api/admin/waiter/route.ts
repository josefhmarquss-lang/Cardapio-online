import { z } from "zod";
import { requireStaff } from "@/lib/waiter-auth";
import { HttpError, json, readJson, route } from "@/lib/http";
import { closeTable, createOrder, tableStates } from "@/lib/repo/orders";
import { getStoreById } from "@/lib/repo/stores";
import { notifyStore } from "@/lib/push";
import { money } from "@/lib/format";

/** App do garçom: situação das mesas. */
export const GET = route(async () => {
  const { storeId } = await requireStaff();
  const store = getStoreById(storeId)!;
  return json({ enabled: store.tables_enabled, tables: tableStates(store) });
});

const table = z.string().regex(/^\d{1,3}$/);
const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("order"),
    table,
    customer_name: z.string().trim().max(80).default(""),
    notes: z.string().trim().max(300).default(""),
    items: z
      .array(
        z.object({
          product_id: z.number().int().positive(),
          quantity: z.number().int().min(1).max(50),
          option_ids: z.array(z.string().regex(/^[A-Za-z0-9_-]{1,40}:[A-Za-z0-9_-]{1,40}$/)).max(60).default([]),
          notes: z.string().trim().max(200).default(""),
        }),
      )
      .min(1, "nenhum item")
      .max(60),
  }),
  z.object({ action: z.literal("close"), table }),
]);

/** Lança um pedido na mesa ou fecha a conta dela. */
export const POST = route(async (req) => {
  const { storeId, by } = await requireStaff();
  const store = getStoreById(storeId)!;
  if (!store.tables_enabled) throw new HttpError(400, "Ative as mesas em Mesas e QR Code.");
  const input = schema.parse(await readJson(req));
  if (input.action === "close") return json({ closed: closeTable(storeId, String(Number(input.table))) });
  const payment = store.pay_cash ? "cash" : store.pay_card ? "card" : "pix";
  const order = createOrder(
    store,
    {
      customer_name: input.customer_name || `Mesa ${Number(input.table)}`,
      customer_phone: "",
      fulfillment: "pickup",
      address_street: "",
      address_number: "",
      address_complement: "",
      address_neighborhood: "",
      address_reference: "",
      payment_method: payment,
      notes: [by ? `Lançado por ${by}` : "Lançado pelo garçom", input.notes].filter(Boolean).join(" · "),
      table: input.table,
      items: input.items,
    },
    { staff: true },
  );
  void notifyStore(store.id, {
    title: `🔔 Mesa ${order.table_label}: pedido #${order.number}`,
    body: `${order.items.length} ${order.items.length === 1 ? "item" : "itens"} · ${money(order.total_cents)}`,
    url: "/admin",
    tag: `pedido-${order.id}`,
  });
  return json({ order }, { status: 201 });
});
