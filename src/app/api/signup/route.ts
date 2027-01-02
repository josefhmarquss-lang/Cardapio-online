import { z } from "zod";
import { createSession } from "@/lib/auth";
import { isValidCpfCnpj } from "@/lib/cpf";
import { onlyDigits } from "@/lib/format";
import { clientIp, json, rateLimit, readJson, route } from "@/lib/http";
import { CYCLES, PLAN_IDS, PLANS, type Cycle, type PlanId } from "@/lib/plans";
import { notifySuper } from "@/lib/push";
import { signupStore } from "@/lib/repo/billing";
import { passwordSchema } from "@/lib/validation";
import { db } from "@/lib/db";
import { LEGAL_VERSION } from "@/lib/legal";

const schema = z.object({
  plan: z.enum(PLAN_IDS as [PlanId, ...PlanId[]]),
  cycle: z.enum(CYCLES as [Cycle, ...Cycle[]]).default("monthly"),
  store_name: z.string().trim().min(2, "informe o nome da loja").max(80),
  slug: z.string().trim().max(48).default(""),
  whatsapp: z
    .string()
    .trim()
    .refine((v) => onlyDigits(v).length >= 10 && onlyDigits(v).length <= 13, "WhatsApp com DDD"),
  owner_name: z.string().trim().min(3, "informe seu nome completo").max(80),
  cpf_cnpj: z.string().trim().default("").refine((v) => !v || isValidCpfCnpj(v), "CPF ou CNPJ inválido"),
  email: z.string().trim().email("e-mail inválido").max(160),
  password: passwordSchema,
  accept_terms: z.literal(true, "é preciso aceitar os Termos de Uso e a Política de Privacidade"),
});

/** Cadastro automático: cria a assinatura no Asaas, a loja e já entra no painel. */
export const POST = route(async (req) => {
  rateLimit(`signup:${clientIp(req)}`, 5, 60 * 60_000);
  const { accept_terms: _accepted, ...input } = schema.parse(await readJson(req));
  const { storeId } = await signupStore({
    ...input,
    cpf_cnpj: onlyDigits(input.cpf_cnpj) || undefined,
    // o Asaas espera DDD + número, sem o 55 do país
    whatsapp: onlyDigits(input.whatsapp).replace(/^55(?=\d{10,11}$)/, ""),
  });
  const owner = db().prepare("SELECT id FROM users WHERE store_id = ? AND role = 'owner'").get(storeId) as { id: number };
  db()
    .prepare("INSERT INTO consents (user_id, document, version, ip) VALUES (?, 'termos+privacidade', ?, ?)")
    .run(owner.id, LEGAL_VERSION, clientIp(req));
  await createSession(owner.id);
  void notifySuper({
    title: "🎉 Nova conta criada",
    body: `${input.store_name} · plano ${PLANS[input.plan].name}${input.cycle === "yearly" ? " anual" : ""} · começou o teste grátis`,
    url: "/super",
    tag: `conta-${storeId}`,
  });
  return json({ ok: true, redirect: "/admin/configurar" }, { status: 201 });
});
