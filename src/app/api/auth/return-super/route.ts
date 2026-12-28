import { returnToSuperadmin } from "@/lib/auth";
import { HttpError, json, route } from "@/lib/http";

/** Sai do painel da loja e volta para a conta da plataforma. */
export const POST = route(async () => {
  if (!(await returnToSuperadmin())) throw new HttpError(401, "Sessão da plataforma expirada. Entre novamente.");
  return json({ ok: true, redirect: "/super" });
});
