import { z } from "zod";
import { requireSuperadmin } from "@/lib/auth";
import { storesFor } from "@/lib/team";
import { HttpError, json, readJson, route } from "@/lib/http";
import { createStoreWithOwner } from "@/lib/repo/platform";
import { passwordSchema } from "@/lib/validation";

export const GET = route(async () => {
  const user = await requireSuperadmin();
  return json({ stores: storesFor(user.id) });
});

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().max(48).optional(),
  owner_name: z.string().trim().max(80).default(""),
  // e-mail e senha podem ficar para depois (a loja mostra o lembrete)
  owner_email: z.union([z.literal(""), z.string().trim().email("e-mail inválido").max(160)]).default(""),
  owner_password: z.union([z.literal(""), passwordSchema]).default(""),
  whatsapp: z.string().trim().regex(/^[\d\s()+-]{0,20}$/).optional(),
  template: z.enum(["blank", "pizzaria"]).default("blank"),
  plan: z.enum(["essencial", "profissional"]).default("profissional"),
});

export const POST = route(async (req) => {
  await requireSuperadmin();
  const { plan, ...input } = schema.parse(await readJson(req));
  if (input.owner_email && !input.owner_password) throw new HttpError(400, "Defina a senha inicial (ou deixe o e-mail em branco para preencher depois).");
  return json(createStoreWithOwner({ ...input, billing: { mode: "manual", plan } }), { status: 201 });
});
