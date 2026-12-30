import crypto from "node:crypto";
import { compactOldSlugs } from "./repo/stores";
import { db } from "./db";
import { createStoreWithOwner, createSuperadmin, refreshDemoStore } from "./repo/platform";

export const DEMO_SLUG = "brasaemassa";

/**
 * Garante que existam a pizzaria de demonstração e o superadministrador.
 * Não altera lojas existentes. Se SUPERADMIN_PASSWORD estiver definida,
 * a senha do superadmin passa a ser a da variável.
 */
export function ensureSetup(opts: { log?: (msg: string) => void } = {}) {
  const log = opts.log ?? ((m: string) => console.log(m));
  const d = db();

  // endereços antigos com tracinhos ("brasa-e-massa") passam para o formato curto ("brasaemassa");
  // os antigos continuam funcionando e levam para o novo
  const compacted = compactOldSlugs();
  if (compacted) log(`✔ ${compacted} endereço(s) de cardápio encurtado(s); os links antigos continuam funcionando`);

  const demoEmail = process.env.DEMO_OWNER_EMAIL || "admin@brasaemassa.demo";
  const demoExists = d.prepare("SELECT 1 FROM stores WHERE slug = ?").get(DEMO_SLUG) || d.prepare("SELECT 1 FROM users WHERE email = ?").get(demoEmail);
  if (!demoExists) {
    const email = demoEmail;
    const password = process.env.DEMO_OWNER_PASSWORD || "pizza1234";
    createStoreWithOwner({
      name: "Brasa & Massa",
      slug: DEMO_SLUG,
      owner_name: "Dono da Brasa & Massa",
      owner_email: email,
      owner_password: password,
      template: "pizzaria",
    });
    log(`✔ Pizzaria de demonstração criada: /${DEMO_SLUG} (painel: ${email})`);
  } else {
    const n = refreshDemoStore(DEMO_SLUG);
    if (n) log(`✔ Pizzaria de demonstração atualizada com fotos reais (${n} alteração(ões))`);
  }

  const hasSuper = d.prepare("SELECT 1 FROM users WHERE role = 'superadmin'").get();
  const envPassword = process.env.SUPERADMIN_PASSWORD;
  if (!hasSuper || envPassword) {
    const email = process.env.SUPERADMIN_EMAIL || "super@cardapio.local";
    const password = envPassword || crypto.randomBytes(9).toString("base64url");
    createSuperadmin(email, "Administrador da plataforma", password);
    if (envPassword) log(`✔ Superadministrador: ${email} (senha definida em SUPERADMIN_PASSWORD)`);
    else log(`✔ Superadministrador criado: ${email} / ${password} — defina SUPERADMIN_PASSWORD para escolher a senha`);
  }
}
