/**
 * Teste da importação de cardápio por foto (com o simulador da API da Anthropic).
 * Suba o app com: ANTHROPIC_API_KEY=fake ANTHROPIC_BASE_URL=http://localhost:3998 ... npm start
 * e rode: BASE_URL=http://localhost:3000 node tests/menu-import-e2e.mjs
 */
import { chromium } from "playwright";
import { startFakeAnthropic } from "./fake-anthropic.mjs";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const SUPER_EMAIL = process.env.SUPERADMIN_EMAIL || "super@cardapio.local";
const SUPER_PASS = process.env.SUPERADMIN_PASSWORD || "super12345";
const fails = [];
const check = (ok, msg) => {
  console.log(`${ok ? "✔" : "✖"} ${msg}`);
  if (!ok) fails.push(msg);
};
const fake = startFakeAnthropic();
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const errors = [];
try {
  // cria uma loja vazia pelo superadmin
  const sctx = await b.newContext();
  const sp = await sctx.newPage();
  await sp.goto(BASE + "/admin/login");
  await sp.fill("#email", SUPER_EMAIL);
  await sp.fill("#password", SUPER_PASS);
  await sp.click("button:has-text('Entrar')");
  await sp.waitForURL("**/super");
  const n = Date.now().toString().slice(-6);
  const email = `foto${n}@teste.com`;
  const r = await sp.evaluate(
    async ([email, n]) =>
      (await fetch("/api/super/stores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: `Pizzaria Foto ${n}`, slug: `pizzaria-foto-${n}`, owner_name: "Dono Foto", owner_email: email, owner_password: "senha12345", template: "blank" }),
      })).status,
    [email, n],
  );
  check(r === 201 || r === 200, `loja vazia criada (${r})`);

  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(BASE + "/admin/login");
  await p.fill("#email", email);
  await p.fill("#password", "senha12345");
  await p.click("button:has-text('Entrar')");
  await p.waitForURL((u) => !u.pathname.includes("login"));
  await p.waitForLoadState("networkidle");
  await p.goto(BASE + "/admin/produtos", { waitUntil: "networkidle" });
  check((await p.getByText("Importar por foto").count()) > 0, "botão 'Importar por foto' aparece na loja vazia");
  await p.click("button:has-text('Importar por foto')");
  // foto de teste gerada pelo próprio navegador
  const png = await p.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 400; c.height = 600;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 400, 600); g.fillStyle = "#000"; g.font = "24px sans-serif"; g.fillText("Calabresa 42,90", 20, 50);
    return c.toDataURL("image/png").split(",")[1];
  });
  await p.setInputFiles("input[type=file]", { name: "cardapio.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await p.click("button:has-text('Ler cardápio')");
  await p.waitForSelector("text=Confira nomes e preços", { timeout: 30000 });
  check(fake.requests.length === 1, "uma chamada à API da Anthropic");
  const req = fake.requests[0];
  const images = req?.body.messages[0].content.filter((c) => c.type === "image") ?? [];
  check(images.length === 1, `foto enviada à API (${images.length})`);
  check(req?.body.model === "claude-opus-5-6" && req?.body.fallbacks === "default", "modelo e fallbacks corretos");
  check(!!req?.body.output_config?.format, "resposta estruturada (JSON schema) pedida");
  check((await p.getByText("Tamanhos: Média R$ 42,90 · Grande R$ 54,90").count()) > 0, "rascunho mostra os tamanhos");
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  // edita um preço e remove um item
  await p.locator("input[aria-label='Preço']").first().fill("41,00");
  await p.click("button[aria-label='Remover Guaraná 2L']");
  await p.click("button:has-text('Adicionar 2 produtos')");
  await p.waitForSelector("text=2 produtos adicionados", { timeout: 15000 });
  await p.waitForLoadState("load");
  await p.waitForTimeout(1500);
  const prods = await p.evaluate(async () => (await (await fetch("/api/admin/products")).json()).products);
  const calab = prods.find((x) => x.name === "Calabresa");
  const muss = prods.find((x) => x.name === "Mussarela");
  check(prods.length === 2, `2 produtos salvos (${prods.length})`);
  check(calab?.price_cents === 4290 && calab?.option_groups[0]?.items[1]?.price_cents === 1200, "Calabresa: R$ 42,90 + opção Grande (+R$ 12,00)");
  check(muss?.price_cents === 4100, "preço editado salvo (Mussarela R$ 41,00)");
  const cats = await p.evaluate(async () => (await (await fetch("/api/admin/categories")).json()).categories);
  check(cats.length === 1 && cats[0].name === "Pizzas", "categoria vazia (Bebidas removida) não foi criada");
  const noAuth = await (await fetch(BASE + "/api/admin/menu-import", { method: "POST" })).status;
  check(noAuth === 401 || noAuth === 403, `sem login a importação é recusada (${noAuth})`);
} catch (e) {
  fails.push(String(e));
  console.error(e);
} finally {
  await b.close();
  fake.close();
}
check(errors.length === 0, `sem erros no navegador ${errors.length ? JSON.stringify(errors) : ""}`);
console.log(fails.length ? `\n✖ ${fails.length} falha(s)` : "\n✔ Importação por foto aprovada");
process.exit(fails.length ? 1 : 0);
