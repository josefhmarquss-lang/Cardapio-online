import { z } from "zod";
import { requireFullSuperadmin } from "@/lib/auth";
import { json, readJson, route } from "@/lib/http";
import { addSuperadmin, listSuperadmins } from "@/lib/repo/platform";
import { passwordSchema } from "@/lib/validation";

export const GET = route(async () => {
  await requireFullSuperadmin();
  return json({ admins: listSuperadmins() });
});

const schema = z.object({
  name: z.string().trim().max(80).default(""),
  email: z.string().trim().email("e-mail inválido").max(160),
  password: passwordSchema,
  stores_only: z.boolean().default(false),
});

export const POST = route(async (req) => {
  await requireFullSuperadmin();
  const { name, email, password, stores_only } = schema.parse(await readJson(req));
  addSuperadmin(email, name, password, stores_only);
  return json({ admins: listSuperadmins() }, { status: 201 });
});
