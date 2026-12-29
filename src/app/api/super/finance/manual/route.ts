import { z } from "zod";
import { requireFullSuperadmin } from "@/lib/auth";
import { json, readJson, route } from "@/lib/http";
import { addManualPayment, deleteManualPayment, financeOverview } from "@/lib/repo/finance";

const schema = z.object({
  store_id: z.number().int().positive(),
  value_cents: z.number().int().min(1, "Informe o valor.").max(10_000_000),
  paid_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  note: z.string().trim().max(200).default(""),
});

export const POST = route(async (req) => {
  await requireFullSuperadmin();
  addManualPayment(schema.parse(await readJson(req)));
  return json(financeOverview(), { status: 201 });
});

export const DELETE = route(async (req) => {
  await requireFullSuperadmin();
  const { id } = z.object({ id: z.number().int().positive() }).parse(await readJson(req));
  deleteManualPayment(id);
  return json(financeOverview());
});
