import { z } from "zod";
import { clientIp, json, rateLimit, readJson, route } from "@/lib/http";
import { requestPasswordReset } from "@/lib/repo/password-reset";

/**
 * "Esqueci minha senha": registra o pedido para o suporte. A resposta é sempre
 * a mesma, exista ou não a conta, para não revelar quais e-mails estão cadastrados.
 */
export const POST = route(async (req) => {
  const { email } = z.object({ email: z.string().trim().email("e-mail inválido").max(160) }).parse(await readJson(req));
  rateLimit(`reset:ip:${clientIp(req)}`, 5, 60 * 60_000);
  requestPasswordReset(email);
  return json({ ok: true });
});
