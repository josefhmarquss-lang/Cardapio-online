import bcrypt from "bcryptjs";
import { z } from "zod";
import { destroySession, getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { clientIp, HttpError, json, rateLimit, readJson, route } from "@/lib/http";
import { DEMO_SLUG } from "@/lib/setup";
import { deleteStorePermanently } from "@/lib/repo/billing";

const schema = z.object({ password: z.string().min(1).max(200), confirm: z.literal("EXCLUIR", "digite EXCLUIR para confirmar") });

/**
 * O dono exclui a própria conta (LGPD, direito de eliminação): cancela a assinatura
 * e apaga a loja com produtos, pedidos, imagens e o usuário.
 */
export const DELETE = route(async (req) => {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Sessão expirada. Entre novamente.");
  if (user.role !== "owner" || !user.store_id) throw new HttpError(403, "Acesso negado.");
  // a exclusão agora é feita pelo suporte, a pedido do dono
  if (process.env.ALLOW_SELF_DELETE !== "1") throw new HttpError(403, "Para excluir a conta, fale com o nosso suporte pelo WhatsApp.");
  rateLimit(`delete-account:${user.id}`, 5, 15 * 60_000);
  const { password } = schema.parse(await readJson(req));
  const d = db();
  const row = d.prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string } | undefined;
  if (!row || !(await bcrypt.compare(password, row.password_hash))) throw new HttpError(400, "Senha incorreta.");
  const store = d.prepare("SELECT slug FROM stores WHERE id = ?").get(user.store_id) as { slug: string } | undefined;
  if (store?.slug === DEMO_SLUG) throw new HttpError(403, "A loja de demonstração não pode ser excluída.");
  console.warn(`[seguranca] conta excluída pelo dono: loja ${user.store_id} (ip ${clientIp(req)})`);
  await destroySession();
  await deleteStorePermanently(user.store_id, { force: true });
  return json({ ok: true, redirect: "/" });
});
